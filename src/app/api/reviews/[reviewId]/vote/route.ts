import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { connect } from '@/lib/db';
import Review from '@/models/Review';
import Vote from '@/models/Vote';
import { idParamSchema, voteSchema } from '@/lib/validation';
import { parseJsonBody } from '@/lib/security';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ reviewId: string }> }
) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json(
      { error: 'You must be signed in to vote' },
      { status: 401 }
    );
  }

  const rl = checkRateLimit({
    namespace: 'reviews:vote',
    identifier: userId,
    limit: 40,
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

  const parsedBody = voteSchema.safeParse(bodyResult.data);
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: parsedBody.error.issues[0]?.message ?? 'Invalid vote action' },
      { status: 400 }
    );
  }

  const reviewId = parsedId.data;
  const { action } = parsedBody.data;

  try {
    await connect();

    // Ensure the target review exists before recording any vote
    const reviewExists = await Review.exists({ reviewId });
    if (!reviewExists) {
      return NextResponse.json({ error: 'Review not found' }, { status: 404 });
    }

    const existingVote = await Vote.findOne({ userId, reviewId });
    let nextVote: 'like' | 'dislike' | null = action;

    if (existingVote) {
      if (existingVote.vote === action) {
        await Vote.deleteOne({ _id: existingVote._id });
        nextVote = null;
      } else {
        await Vote.updateOne({ _id: existingVote._id }, { $set: { vote: action } });
      }
    } else {
      try {
        await Vote.create({ userId, reviewId, vote: action });
      } catch (err: unknown) {
        // Handle concurrent vote race on unique (userId, reviewId) index
        if (
          typeof err === 'object' &&
          err !== null &&
          'code' in err &&
          (err as { code?: number }).code === 11000
        ) {
          await Vote.updateOne(
            { userId, reviewId },
            { $set: { vote: action } }
          );
        } else {
          throw err;
        }
      }
    }

    // Derive authoritative counts from Vote collection so counters cannot drift negative
    const [likes, dislikes] = await Promise.all([
      Vote.countDocuments({ reviewId, vote: 'like' }),
      Vote.countDocuments({ reviewId, vote: 'dislike' }),
    ]);

    await Review.updateOne({ reviewId }, { $set: { likes, dislikes } });

    return NextResponse.json({ likes, dislikes, userVote: nextVote });
  } catch (error) {
    console.error('Error updating vote:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}