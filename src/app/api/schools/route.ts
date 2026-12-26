import { NextResponse } from 'next/server';
import { getAllSchools } from '@/lib/catalog-cache';
import { getClientIp } from '@/lib/security';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

const PUBLIC_CATALOG_CACHE = 'public, s-maxage=300, stale-while-revalidate=3600';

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
    const schools = await getAllSchools();
    return NextResponse.json(schools.slice(0, 500), {
      headers: { 'Cache-Control': PUBLIC_CATALOG_CACHE },
    });
  } catch (error) {
    console.error('Error fetching schools:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
