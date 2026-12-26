import { NextResponse } from 'next/server';
import { connect } from '@/lib/db';
import Sport from '@/models/Sport';
import {
  getIndexedSports,
  SPORT_CATALOG_LIMIT,
} from '@/lib/catalog-cache';
import { rankByName } from '@/lib/search-rank';
import { searchQuerySchema } from '@/lib/validation';
import { escapeRegex, getClientIp, parsePagination } from '@/lib/security';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

const SEARCH_CACHE =
  'public, max-age=60, s-maxage=300, stale-while-revalidate=3600';
const CDN_CACHE = 'public, s-maxage=300, stale-while-revalidate=3600';

export async function GET(req: Request) {
  const rl = checkRateLimit({
    namespace: 'sports:search',
    identifier: getClientIp(req),
    limit: 120,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  const { searchParams } = new URL(req.url);
  const parsedQuery = searchQuerySchema.safeParse(searchParams.get('q') ?? '');

  if (!parsedQuery.success) {
    return NextResponse.json(
      {
        error:
          parsedQuery.error.issues[0]?.message ?? 'Query parameter is required',
      },
      { status: 400 }
    );
  }

  const { limit, offset } = parsePagination(searchParams, {
    defaultLimit: 10,
    maxLimit: 50,
  });

  try {
    const allSports = await getIndexedSports();

    if (allSports.length < SPORT_CATALOG_LIMIT) {
      const matched = rankByName(allSports, parsedQuery.data);
      const page = matched.slice(offset, offset + limit).map((s) => ({
        sportId: s.sportId,
        name: s.name,
      }));
      return NextResponse.json(
        { sports: page, total: matched.length },
        {
          headers: {
            'Cache-Control': SEARCH_CACHE,
            'CDN-Cache-Control': CDN_CACHE,
          },
        }
      );
    }

    await connect();
    const filter = {
      name: { $regex: escapeRegex(parsedQuery.data), $options: 'i' },
    };

    const sports = await Sport.find(filter)
      .sort({ name: 1 })
      .skip(offset)
      .limit(limit)
      .select('-_id sportId name')
      .lean();

    const total =
      offset === 0 && sports.length < limit
        ? sports.length
        : await Sport.countDocuments(filter);

    return NextResponse.json(
      { sports, total },
      {
        headers: {
          'Cache-Control': SEARCH_CACHE,
          'CDN-Cache-Control': CDN_CACHE,
        },
      }
    );
  } catch (error) {
    console.error('Error searching sports:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
