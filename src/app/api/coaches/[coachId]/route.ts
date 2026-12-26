import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { connect } from '@/lib/db';
import Coach from '@/models/Coach';
import Review from '@/models/Review';
import School from '@/models/School';
import Sport from '@/models/Sport';
import Vote from '@/models/Vote';
import { idParamSchema } from '@/lib/validation';
import { getClientIp } from '@/lib/security';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ coachId: string }> }
) {
  const rl = checkRateLimit({
    namespace: 'coaches:detail',
    identifier: getClientIp(req),
    limit: 120,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  const { coachId: rawCoachId } = await params;
  const parsedId = idParamSchema.safeParse(rawCoachId);
  if (!parsedId.success) {
    return NextResponse.json({ error: 'Invalid coach ID' }, { status: 400 });
  }

  try {
    await connect();
    const coachId = parsedId.data;

    // Derive userId strictly from Clerk session — never trust query parameters
    const { userId } = await auth();

    const coach = await Coach.findOne({ coachId })
      .select('-_id coachId coachFirstName coachLastName schoolId sportId')
      .lean<{
        coachId: string;
        coachFirstName: string;
        coachLastName: string;
        schoolId: string;
        sportId: string;
      } | null>();

    if (!coach) {
      return NextResponse.json({ error: 'Coach not found' }, { status: 404 });
    }

    const [reviews, school, sport] = await Promise.all([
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
            createdAt: Date;
            likes?: number;
            dislikes?: number;
          }>
        >(),
      School.findOne({ schoolId: coach.schoolId })
        .select('-_id schoolId name logo')
        .lean<{ schoolId: string; name: string; logo?: string } | null>(),
      Sport.findOne({ sportId: coach.sportId })
        .select('-_id sportId name')
        .lean<{ sportId: string; name: string } | null>(),
    ]);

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

    // Never expose reviewerId in public responses
    const coachWithReviews = {
      coachId: coach.coachId,
      coachFirstName: coach.coachFirstName,
      coachLastName: coach.coachLastName,
      schoolId: coach.schoolId,
      schoolName: school?.name || 'Unknown School',
      schoolLogo: school?.logo,
      sportId: coach.sportId,
      sportName: sport?.name || 'Unknown Sport',
      hasReviewed,
      ratings: reviews.map((review) => ({
        reviewId: review.reviewId,
        sportKnowledgeRating: review.sportKnowledgeRating,
        managementSkillsRating: review.managementSkillsRating,
        likabilityRating: review.likabilityRating,
        overallRating: review.overallRating,
        comment: review.comment,
        createdAt: review.createdAt,
        likes: Math.max(0, review.likes || 0),
        dislikes: Math.max(0, review.dislikes || 0),
        userVote: userVotes[review.reviewId] || null,
      })),
    };

    return NextResponse.json(coachWithReviews);
  } catch (error) {
    console.error('Error fetching coach details:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}