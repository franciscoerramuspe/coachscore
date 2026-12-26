import { NextResponse } from 'next/server';
import { connect } from '@/lib/db';
import Sport from '@/models/Sport';
import { idParamSchema } from '@/lib/validation';
import { getClientIp } from '@/lib/security';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ sportId: string }> }
) {
  const rl = checkRateLimit({
    namespace: 'sports:detail',
    identifier: getClientIp(req),
    limit: 120,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  const { sportId } = await params;
  const parsedId = idParamSchema.safeParse(sportId);
  if (!parsedId.success) {
    return NextResponse.json({ error: 'Invalid sport ID' }, { status: 400 });
  }

  try {
    await connect();
    const sport = await Sport.findOne({ sportId: parsedId.data })
      .select('-_id sportId name')
      .lean();

    if (!sport) {
      return NextResponse.json({ error: 'Sport not found' }, { status: 404 });
    }

    return NextResponse.json(sport);
  } catch (error) {
    console.error('Error fetching sport:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
