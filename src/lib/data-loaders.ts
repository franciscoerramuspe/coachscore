import 'server-only';
import { cache } from 'react';
import { connect } from '@/lib/db';
import Coach from '@/models/Coach';
import Review from '@/models/Review';
import Vote from '@/models/Vote';
import {
  getSchoolById,
  getSchoolsMap,
  getSportsMap,
  type CachedSchool,
} from '@/lib/catalog-cache';

export interface DirectoryCoach {
  coachId: string;
  coachFirstName: string;
  coachLastName: string;
  sportId: string;
  sportName: string;
  averageRating: number;
  reviewCount: number;
}

export interface SchoolDirectoryData {
  school: CachedSchool;
  coaches: DirectoryCoach[];
}

export interface PublicCoachReview {
  reviewId: string;
  sportKnowledgeRating: number;
  managementSkillsRating: number;
  likabilityRating: number;
  overallRating: number;
  comment: string;
  createdAt: string;
  likes: number;
  dislikes: number;
  userVote: 'like' | 'dislike' | null;
}

export interface CoachDetailData {
  coachId: string;
  coachFirstName: string;
  coachLastName: string;
  schoolId: string;
  schoolName: string;
  schoolLogo?: string;
  sportId: string;
  sportName: string;
  hasReviewed: boolean;
  ratings: PublicCoachReview[];
}

export const loadSchoolDirectory = cache(async function loadSchoolDirectory(
  schoolId: string
): Promise<SchoolDirectoryData | null> {
  await connect();

  const [school, coaches, sportMap] = await Promise.all([
    getSchoolById(schoolId),
    Coach.find({ schoolId })
      .sort({ coachLastName: 1, coachFirstName: 1 })
      .limit(500)
      .select('-_id coachId coachFirstName coachLastName sportId')
      .lean<
        Array<{
          coachId: string;
          coachFirstName: string;
          coachLastName: string;
          sportId: string;
        }>
      >(),
    getSportsMap(),
  ]);

  if (!school) {
    return null;
  }

  if (coaches.length === 0) {
    return { school, coaches: [] };
  }

  const coachIds = coaches.map((c) => c.coachId);
  const reviewStats = await Review.aggregate<{
    _id: string;
    averageRating: number;
    reviewCount: number;
  }>([
    { $match: { coachId: { $in: coachIds } } },
    {
      $group: {
        _id: '$coachId',
        averageRating: { $avg: '$overallRating' },
        reviewCount: { $sum: 1 },
      },
    },
  ]);

  const statsMap = new Map(reviewStats.map((r) => [r._id, r]));

  const coachesWithSportNames: DirectoryCoach[] = coaches.map((coach) => {
    const stats = statsMap.get(coach.coachId);
    return {
      ...coach,
      sportName: sportMap.get(coach.sportId) || 'Unknown Sport',
      averageRating: stats ? Math.round(stats.averageRating * 10) / 10 : 0,
      reviewCount: stats?.reviewCount ?? 0,
    };
  });

  return { school, coaches: coachesWithSportNames };
});

export const loadCoachDetail = cache(async function loadCoachDetail(
  coachId: string,
  userId?: string | null
): Promise<CoachDetailData | null> {
  await connect();

  // Execute all independent lookups in a single parallel roundtrip
  const [coach, reviews, schoolMap, sportMap] = await Promise.all([
    Coach.findOne({ coachId })
      .select('-_id coachId coachFirstName coachLastName schoolId sportId')
      .lean<{
        coachId: string;
        coachFirstName: string;
        coachLastName: string;
        schoolId: string;
        sportId: string;
      } | null>(),
    Review.find({ coachId })
      .sort({ createdAt: -1 })
      .select(
        '-_id reviewId sportKnowledgeRating managementSkillsRating likabilityRating overallRating comment reviewerId createdAt likes dislikes'
      )
      .lean<
        Array<{
          reviewId: string;
          sportKnowledgeRating: number;
          managementSkillsRating: number;
          likabilityRating: number;
          overallRating: number;
          comment: string;
          reviewerId: string;
          createdAt: Date | string;
          likes?: number;
          dislikes?: number;
        }>
      >(),
    getSchoolsMap(),
    getSportsMap(),
  ]);

  if (!coach) {
    return null;
  }

  let userVotes: Record<string, 'like' | 'dislike'> = {};
  let hasReviewed = false;

  if (userId) {
    hasReviewed = reviews.some((r) => r.reviewerId === userId);
    if (reviews.length > 0) {
      const votes = await Vote.find({
        userId,
        reviewId: { $in: reviews.map((r) => r.reviewId) },
      })
        .select('-_id reviewId vote')
        .lean<Array<{ reviewId: string; vote: 'like' | 'dislike' }>>();

      userVotes = votes.reduce<Record<string, 'like' | 'dislike'>>(
        (acc, vote) => {
          acc[vote.reviewId] = vote.vote;
          return acc;
        },
        {}
      );
    }
  }

  const school = schoolMap.get(coach.schoolId);

  return {
    coachId: coach.coachId,
    coachFirstName: coach.coachFirstName,
    coachLastName: coach.coachLastName,
    schoolId: coach.schoolId,
    schoolName: school?.name || 'Unknown School',
    schoolLogo: school?.logo,
    sportId: coach.sportId,
    sportName: sportMap.get(coach.sportId) || 'Unknown Sport',
    hasReviewed,
    ratings: reviews.map((review) => ({
      reviewId: review.reviewId,
      sportKnowledgeRating: review.sportKnowledgeRating,
      managementSkillsRating: review.managementSkillsRating,
      likabilityRating: review.likabilityRating,
      overallRating: review.overallRating,
      comment: review.comment,
      createdAt:
        review.createdAt instanceof Date
          ? review.createdAt.toISOString()
          : String(review.createdAt),
      likes: Math.max(0, review.likes || 0),
      dislikes: Math.max(0, review.dislikes || 0),
      userVote: userVotes[review.reviewId] || null,
    })),
  };
});
