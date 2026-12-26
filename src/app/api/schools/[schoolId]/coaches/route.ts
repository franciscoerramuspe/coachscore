import { NextResponse } from 'next/server';
import { loadSchoolDirectory } from '@/lib/data-loaders';
import { idParamSchema } from '@/lib/validation';
import { getClientIp } from '@/lib/security';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

const DIRECTORY_CACHE = 'public, s-maxage=30, stale-while-revalidate=300';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ schoolId: string }> }
) {
  const rl = checkRateLimit({
    namespace: 'schools:coaches',
    identifier: getClientIp(req),
    limit: 120,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  const { schoolId: rawSchoolId } = await params;
  const parsedId = idParamSchema.safeParse(rawSchoolId);
  if (!parsedId.success) {
    return NextResponse.json({ error: 'Invalid school ID' }, { status: 400 });
  }

  try {
    const directory = await loadSchoolDirectory(parsedId.data);
    if (!directory) {
      return NextResponse.json({ error: 'School not found' }, { status: 404 });
    }

    return NextResponse.json(
      { school: directory.school, coaches: directory.coaches },
      { headers: { 'Cache-Control': DIRECTORY_CACHE } }
    );
  } catch (error) {
    console.error('Error fetching school coaches:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
