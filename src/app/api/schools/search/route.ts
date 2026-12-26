import { NextResponse } from 'next/server';
import { connect } from '@/lib/db';
import School from '@/models/School';
import {
  getIndexedSchools,
  SCHOOL_CATALOG_LIMIT,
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
    namespace: 'schools:search',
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
    const allSchools = await getIndexedSchools();

    // Sub-millisecond O(N) in-memory filter + relevance ranking using pre-lowercased names
    if (allSchools.length < SCHOOL_CATALOG_LIMIT) {
      const matched = rankByName(allSchools, parsedQuery.data);
      const page = matched.slice(offset, offset + limit).map((s) => ({
        schoolId: s.schoolId,
        name: s.name,
        logo: s.logo,
      }));
      return NextResponse.json(
        { schools: page, total: matched.length },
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

    const schools = await School.find(filter)
      .sort({ name: 1 })
      .skip(offset)
      .limit(limit)
      .select('-_id schoolId name logo')
      .lean();

    const total =
      offset === 0 && schools.length < limit
        ? schools.length
        : await School.countDocuments(filter);

    return NextResponse.json(
      { schools, total },
      {
        headers: {
          'Cache-Control': SEARCH_CACHE,
          'CDN-Cache-Control': CDN_CACHE,
        },
      }
    );
  } catch (error) {
    console.error('Error searching schools:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
