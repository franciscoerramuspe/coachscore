import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { connect } from '@/lib/db';
import Review from '@/models/Review';
import Coach from '@/models/Coach';
import { getSchoolsMap, getSportsMap } from '@/lib/catalog-cache';
import { idParamSchema } from '@/lib/validation';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  const { userId: authUserId } = await auth();
  if (!authUserId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { userId: rawUserId } = await params;
  const parsedUserId = idParamSchema.safeParse(rawUserId);
  if (!parsedUserId.success) {
    return NextResponse.json({ error: 'Invalid user ID' }, { status: 400 });
  }

  // Strictly prevent reading another user's anonymous review history (IDOR)
  if (authUserId !== parsedUserId.data) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const rl = checkRateLimit({
    namespace: 'reviews:user',
    identifier: authUserId,
    limit: 60,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  try {
    await connect();

    const [reviews, schoolMap, sportMap] = await Promise.all([
      Review.find({ reviewerId: authUserId })
        .sort({ createdAt: -1 })
        .select(
          '-_id reviewId coachId schoolId sportKnowledgeRating managementSkillsRating likabilityRating overallRating comment likes dislikes createdAt updatedAt'
        )
        .lean<
          Array<{
            reviewId: string;
            coachId: string;
            schoolId: string;
            sportKnowledgeRating: number;
            managementSkillsRating: number;
            likabilityRating: number;
            overallRating: number;
            comment: string;
            likes: number;
            dislikes: number;
            createdAt: Date;
            updatedAt: Date;
          }>
        >(),
      getSchoolsMap(),
      getSportsMap(),
    ]);

    if (reviews.length === 0) {
      return NextResponse.json([], {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }

    const coachIds = Array.from(new Set(reviews.map((r) => r.coachId)));
    const coaches = await Coach.find({ coachId: { $in: coachIds } })
      .select('-_id coachId coachFirstName coachLastName schoolId sportId')
      .lean<
        Array<{
          coachId: string;
          coachFirstName: string;
          coachLastName: string;
          schoolId: string;
          sportId: string;
        }>
      >();

    const coachMap = new Map(coaches.map((c) => [c.coachId, c]));

    const reviewsWithCoachNames = reviews.map((review) => {
      const coach = coachMap.get(review.coachId);
      return {
        ...review,
        coachName: coach
          ? `${coach.coachFirstName} ${coach.coachLastName}`
          : 'Unknown Coach',
        schoolName: coach
          ? schoolMap.get(coach.schoolId)?.name || 'Unknown School'
          : undefined,
        sportName: coach
          ? sportMap.get(coach.sportId) || 'Unknown Sport'
          : undefined,
      };
    });

    return NextResponse.json(reviewsWithCoachNames, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    console.error('Error fetching user reviews:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
