import { NextResponse } from 'next/server';
import { connect } from '@/lib/db';
import School from '@/models/School';
import { getClientIp } from '@/lib/security';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

export async function GET(req: Request) {
  const rl = checkRateLimit({
    namespace: 'schools:list',
    identifier: getClientIp(req),
    limit: 60,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  try {
    await connect();
    const schools = await School.find()
      .sort({ name: 1 })
      .limit(500)
      .select('-_id schoolId name logo')
      .lean();
    return NextResponse.json(schools);
  } catch (error) {
    console.error('Error fetching schools:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
