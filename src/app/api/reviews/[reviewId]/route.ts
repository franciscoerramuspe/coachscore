import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { connect } from '@/lib/db';
import Review from '@/models/Review';
import Coach from '@/models/Coach';
import Vote from '@/models/Vote';
import { invalidateCoachesCache } from '@/lib/catalog-cache';
import { idParamSchema, updateReviewSchema } from '@/lib/validation';
import { parseJsonBody } from '@/lib/security';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ reviewId: string }> }
) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rl = checkRateLimit({
    namespace: 'reviews:delete',
    identifier: userId,
    limit: 20,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  const { reviewId: rawReviewId } = await params;
  const parsedId = idParamSchema.safeParse(rawReviewId);
  if (!parsedId.success) {
    return NextResponse.json({ error: 'Invalid review ID' }, { status: 400 });
  }

  try {
    await connect();
    const reviewId = parsedId.data;

    const existing = await Review.findOne({ reviewId })
      .select('_id reviewId coachId reviewerId')
      .lean<{
        _id: unknown;
        reviewId: string;
        coachId: string;
        reviewerId: string;
      } | null>();

    if (!existing) {
      return NextResponse.json({ error: 'Review not found' }, { status: 404 });
    }

    if (existing.reviewerId !== userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const deletedReview = await Review.findOneAndDelete({
      reviewId,
      reviewerId: userId,
    });

    if (!deletedReview) {
      return NextResponse.json({ error: 'Review not found' }, { status: 404 });
    }

    // Clean up Coach reference and associated votes
    await Promise.all([
      Coach.updateOne(
        { coachId: existing.coachId },
        { $pull: { ratings: deletedReview._id } }
      ),
      Vote.deleteMany({ reviewId }),
    ]);
    invalidateCoachesCache();

    return NextResponse.json({ message: 'Review deleted successfully' });
  } catch (error) {
    console.error('Error deleting review:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ reviewId: string }> }
) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rl = checkRateLimit({
    namespace: 'reviews:update',
    identifier: userId,
    limit: 20,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  const { reviewId: rawReviewId } = await params;
  const parsedId = idParamSchema.safeParse(rawReviewId);
  if (!parsedId.success) {
    return NextResponse.json({ error: 'Invalid review ID' }, { status: 400 });
  }

  const bodyResult = await parseJsonBody(req);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const parsedBody = updateReviewSchema.safeParse(bodyResult.data);
  if (!parsedBody.success) {
    const firstMessage =
      parsedBody.error.issues[0]?.message ?? 'Invalid review update payload';
    return NextResponse.json({ error: firstMessage }, { status: 400 });
  }

  const {
    sportKnowledgeRating,
    managementSkillsRating,
    likabilityRating,
    comment,
  } = parsedBody.data;

  try {
    await connect();
    const reviewId = parsedId.data;

    const existing = await Review.findOne({ reviewId })
      .select('reviewerId')
      .lean<{ reviewerId: string } | null>();

    if (!existing) {
      return NextResponse.json({ error: 'Review not found' }, { status: 404 });
    }

    if (existing.reviewerId !== userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const overallRating =
      Math.round(
        ((sportKnowledgeRating + managementSkillsRating + likabilityRating) /
          3) *
          100
      ) / 100;

    const updatedReview = await Review.findOneAndUpdate(
      { reviewId, reviewerId: userId },
      {
        $set: {
          comment,
          sportKnowledgeRating,
          managementSkillsRating,
          likabilityRating,
          overallRating,
        },
      },
      { new: true, runValidators: true }
    )
      .select(
        '-_id reviewId coachId schoolId sportKnowledgeRating managementSkillsRating likabilityRating overallRating comment likes dislikes createdAt updatedAt'
      )
      .lean();

    if (!updatedReview) {
      return NextResponse.json({ error: 'Review not found' }, { status: 404 });
    }

    invalidateCoachesCache();
    return NextResponse.json(updatedReview);
  } catch (error) {
    console.error('Error updating review:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
