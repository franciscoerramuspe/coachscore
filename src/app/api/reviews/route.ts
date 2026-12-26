import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { connect } from '@/lib/db';
import Review from '@/models/Review';
import Coach from '@/models/Coach';
import { invalidateCoachesCache } from '@/lib/catalog-cache';
import { createReviewSchema, idParamSchema } from '@/lib/validation';
import { parseJsonBody } from '@/lib/security';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

export async function GET(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rl = checkRateLimit({
    namespace: 'reviews:check',
    identifier: userId,
    limit: 60,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  const { searchParams } = new URL(req.url);
  const parsedCoachId = idParamSchema.safeParse(searchParams.get('coachId'));

  if (!parsedCoachId.success) {
    return NextResponse.json(
      { error: 'Valid coachId is required' },
      { status: 400 }
    );
  }

  try {
    await connect();

    // Always scope check strictly to the authenticated user
    const existingReview = await Review.findOne({
      coachId: parsedCoachId.data,
      reviewerId: userId,
    })
      .select('reviewId')
      .lean();

    return NextResponse.json({ hasReviewed: Boolean(existingReview) });
  } catch (error) {
    console.error('Error checking review:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rl = checkRateLimit({
    namespace: 'reviews:create',
    identifier: userId,
    limit: 10,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  const bodyResult = await parseJsonBody(req);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const parsed = createReviewSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    const firstMessage =
      parsed.error.issues[0]?.message ?? 'Invalid review submission';
    return NextResponse.json({ error: firstMessage }, { status: 400 });
  }

  const {
    coachId,
    sportKnowledgeRating,
    managementSkillsRating,
    likabilityRating,
    comment,
  } = parsed.data;

  try {
    await connect();

    const [coach, existingReview] = await Promise.all([
      Coach.findOne({ coachId })
        .select('coachId schoolId')
        .lean<{ coachId: string; schoolId: string } | null>(),
      Review.findOne({
        coachId,
        reviewerId: userId,
      })
        .select('reviewId')
        .lean(),
    ]);

    if (!coach) {
      return NextResponse.json({ error: 'Coach not found' }, { status: 404 });
    }

    if (existingReview) {
      return NextResponse.json(
        { error: 'You have already reviewed this coach' },
        { status: 409 }
      );
    }

    const overallRating =
      Math.round(
        ((sportKnowledgeRating + managementSkillsRating + likabilityRating) /
          3) *
          100
      ) / 100;

    const newReview = new Review({
      reviewId: randomUUID(),
      schoolId: coach.schoolId,
      coachId: coach.coachId,
      sportKnowledgeRating,
      managementSkillsRating,
      likabilityRating,
      overallRating,
      comment,
      reviewerId: userId,
    });

    await newReview.save();

    await Coach.updateOne(
      { coachId: coach.coachId },
      { $push: { ratings: newReview._id } }
    );
    invalidateCoachesCache();

    return NextResponse.json(
      {
        reviewId: newReview.reviewId,
        overallRating: newReview.overallRating,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: number }).code === 11000
    ) {
      return NextResponse.json(
        { error: 'You have already reviewed this coach' },
        { status: 409 }
      );
    }

    console.error('Error adding review:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
