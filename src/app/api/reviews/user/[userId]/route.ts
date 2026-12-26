import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { connect } from '@/lib/db';
import Review from '@/models/Review';
import Coach from '@/models/Coach';
import School from '@/models/School';
import Sport from '@/models/Sport';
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

    const reviews = await Review.find({ reviewerId: authUserId })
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
      >();

    if (reviews.length === 0) {
      return NextResponse.json([]);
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

    const schoolIds = Array.from(new Set(coaches.map((c) => c.schoolId)));
    const sportIds = Array.from(new Set(coaches.map((c) => c.sportId)));

    const [schools, sports] = await Promise.all([
      School.find({ schoolId: { $in: schoolIds } })
        .select('-_id schoolId name')
        .lean<Array<{ schoolId: string; name: string }>>(),
      Sport.find({ sportId: { $in: sportIds } })
        .select('-_id sportId name')
        .lean<Array<{ sportId: string; name: string }>>(),
    ]);

    const coachMap = new Map(coaches.map((c) => [c.coachId, c]));
    const schoolMap = new Map(schools.map((s) => [s.schoolId, s.name]));
    const sportMap = new Map(sports.map((s) => [s.sportId, s.name]));

    const reviewsWithCoachNames = reviews.map((review) => {
      const coach = coachMap.get(review.coachId);
      return {
        ...review,
        coachName: coach
          ? `${coach.coachFirstName} ${coach.coachLastName}`
          : 'Unknown Coach',
        schoolName: coach ? schoolMap.get(coach.schoolId) || 'Unknown School' : undefined,
        sportName: coach ? sportMap.get(coach.sportId) || 'Unknown Sport' : undefined,
      };
    });

    return NextResponse.json(reviewsWithCoachNames);
  } catch (error) {
    console.error('Error fetching user reviews:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
