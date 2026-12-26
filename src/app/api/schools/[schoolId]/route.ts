import { NextResponse } from 'next/server';
import { getSchoolById } from '@/lib/catalog-cache';
import { idParamSchema } from '@/lib/validation';
import { getClientIp } from '@/lib/security';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

const PUBLIC_CATALOG_CACHE = 'public, s-maxage=300, stale-while-revalidate=3600';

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
    const school = await getSchoolById(parsedId.data);
    if (!school) {
      return NextResponse.json({ error: 'School not found' }, { status: 404 });
    }

    return NextResponse.json(school, {
      headers: { 'Cache-Control': PUBLIC_CATALOG_CACHE },
    });
  } catch (error) {
    console.error('Error fetching school:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
