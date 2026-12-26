import { NextResponse } from 'next/server';
import { connect } from '@/lib/db';
import School from '@/models/School';
import { idParamSchema } from '@/lib/validation';
import { getClientIp } from '@/lib/security';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ schoolId: string }> }
) {
  const rl = checkRateLimit({
    namespace: 'schools:detail',
    identifier: getClientIp(req),
    limit: 120,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  const { schoolId } = await params;
  const parsedId = idParamSchema.safeParse(schoolId);
  if (!parsedId.success) {
    return NextResponse.json({ error: 'Invalid school ID' }, { status: 400 });
  }

  try {
    await connect();
    const school = await School.findOne({ schoolId: parsedId.data })
      .select('-_id schoolId name logo')
      .lean();

    if (!school) {
      return NextResponse.json({ error: 'School not found' }, { status: 404 });
    }

    return NextResponse.json(school);
  } catch (error) {
    console.error('Error fetching school:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
