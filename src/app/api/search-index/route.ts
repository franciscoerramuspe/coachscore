import { NextResponse } from 'next/server';
import {
  getCompactCoachesPayload,
  getCompactSchoolsPayload,
  getCompactSportsPayload,
} from '@/lib/catalog-cache';
import { getClientIp } from '@/lib/security';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

const STATIC_INDEX_CACHE =
  'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400';
const STATIC_CDN_CACHE = 'public, s-maxage=3600, stale-while-revalidate=86400';

const COACH_INDEX_CACHE =
  'public, max-age=30, s-maxage=60, stale-while-revalidate=300';
const COACH_CDN_CACHE = 'public, s-maxage=60, stale-while-revalidate=300';

export async function GET(req: Request) {
  const rl = checkRateLimit({
    namespace: 'search-index',
    identifier: getClientIp(req),
    limit: 120,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type');

  try {
    if (type === 'schools') {
      const payload = await getCompactSchoolsPayload();
      return NextResponse.json(payload, {
        headers: {
          'Cache-Control': STATIC_INDEX_CACHE,
          'CDN-Cache-Control': STATIC_CDN_CACHE,
        },
      });
    }

    if (type === 'sports') {
      const payload = await getCompactSportsPayload();
      return NextResponse.json(payload, {
        headers: {
          'Cache-Control': STATIC_INDEX_CACHE,
          'CDN-Cache-Control': STATIC_CDN_CACHE,
        },
      });
    }

    if (type === 'coaches') {
      const payload = await getCompactCoachesPayload();
      return NextResponse.json(payload, {
        headers: {
          'Cache-Control': COACH_INDEX_CACHE,
          'CDN-Cache-Control': COACH_CDN_CACHE,
        },
      });
    }

    return NextResponse.json(
      { error: 'Invalid index type. Expected schools, coaches, or sports.' },
      { status: 400 }
    );
  } catch (error) {
    console.error(`Error serving search index (${type}):`, error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
