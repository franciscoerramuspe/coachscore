import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { loadCoachDetail } from '@/lib/data-loaders';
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
    // Derive userId strictly from Clerk session — never trust query parameters
    const { userId } = await auth();
    const coachWithReviews = await loadCoachDetail(parsedId.data, userId);

    if (!coachWithReviews) {
      return NextResponse.json({ error: 'Coach not found' }, { status: 404 });
    }

    return NextResponse.json(coachWithReviews, {
      headers: { 'Cache-Control': 'private, no-cache' },
    });
  } catch (error) {
    console.error('Error fetching coach details:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}