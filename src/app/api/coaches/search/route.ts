import { NextResponse } from 'next/server';
import { connect } from '@/lib/db';
import Coach from '@/models/Coach';
import Review from '@/models/Review';
import {
  COACH_CATALOG_LIMIT,
  getIndexedCoaches,
  getSchoolsMap,
  getSportsMap,
} from '@/lib/catalog-cache';
import { rankCoaches } from '@/lib/search-rank';
import { searchQuerySchema } from '@/lib/validation';
import { escapeRegex, getClientIp, parsePagination } from '@/lib/security';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

const SEARCH_CACHE =
  'public, max-age=15, s-maxage=60, stale-while-revalidate=300';
const CDN_CACHE = 'public, s-maxage=60, stale-while-revalidate=300';

export async function GET(req: Request) {
  const rl = checkRateLimit({
    namespace: 'coaches:search',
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
    // Fast path: sub-millisecond O(N) relevance-ranked search over warm coach index
    const allCoaches = await getIndexedCoaches();
    if (allCoaches.length < COACH_CATALOG_LIMIT) {
      const matched = rankCoaches(allCoaches, parsedQuery.data);
      const coachesWithNames = matched.slice(offset, offset + limit).map((c) => ({
        coachId: c.coachId,
        coachFirstName: c.coachFirstName,
        coachLastName: c.coachLastName,
        schoolId: c.schoolId,
        schoolName: c.schoolName,
        schoolLogo: c.schoolLogo,
        sportId: c.sportId,
        sportName: c.sportName,
        averageRating: c.averageRating,
        reviewCount: c.reviewCount,
      }));
      return NextResponse.json(
        { coachesWithNames, total: matched.length },
        {
          headers: {
            'Cache-Control': SEARCH_CACHE,
            'CDN-Cache-Control': CDN_CACHE,
          },
        }
      );
    }

    // Large-catalog fallback (>5,000 coaches): single $facet scan + review stats
    await connect();

    const tokens = parsedQuery.data.split(/\s+/).filter(Boolean).slice(0, 4);
    const escapedFull = escapeRegex(parsedQuery.data);

    const filter =
      tokens.length >= 2
        ? {
            $or: [
              {
                $and: [
                  {
                    coachFirstName: {
                      $regex: escapeRegex(tokens[0]),
                      $options: 'i',
                    },
                  },
                  {
                    coachLastName: {
                      $regex: escapeRegex(tokens.slice(1).join(' ')),
                      $options: 'i',
                    },
                  },
                ],
              },
              { coachFirstName: { $regex: escapedFull, $options: 'i' } },
              { coachLastName: { $regex: escapedFull, $options: 'i' } },
            ],
          }
        : {
            $or: [
              { coachFirstName: { $regex: escapedFull, $options: 'i' } },
              { coachLastName: { $regex: escapedFull, $options: 'i' } },
            ],
          };

    const [facetRes, schoolMap, sportMap] = await Promise.all([
      Coach.aggregate<{
        items: Array<{
          coachId: string;
          coachFirstName: string;
          coachLastName: string;
          schoolId: string;
          sportId: string;
        }>;
        meta: Array<{ total: number }>;
      }>([
        { $match: filter },
        {
          $facet: {
            items: [
              { $skip: offset },
              { $limit: limit },
              {
                $project: {
                  _id: 0,
                  coachId: 1,
                  coachFirstName: 1,
                  coachLastName: 1,
                  schoolId: 1,
                  sportId: 1,
                },
              },
            ],
            meta: [{ $count: 'total' }],
          },
        },
      ]),
      getSchoolsMap(),
      getSportsMap(),
    ]);

    const coaches = facetRes[0]?.items ?? [];
    const total = facetRes[0]?.meta[0]?.total ?? 0;

    if (coaches.length === 0) {
      return NextResponse.json(
        { coachesWithNames: [], total: 0 },
        {
          headers: {
            'Cache-Control': SEARCH_CACHE,
            'CDN-Cache-Control': CDN_CACHE,
          },
        }
      );
    }

    const coachIds = coaches.map((c) => c.coachId);
    const reviewStats = await Review.aggregate<{
      _id: string;
      averageRating: number;
      reviewCount: number;
    }>([
      { $match: { coachId: { $in: coachIds } } },
      {
        $group: {
          _id: '$coachId',
          averageRating: { $avg: '$overallRating' },
          reviewCount: { $sum: 1 },
        },
      },
    ]);

    const statsMap = new Map(reviewStats.map((r) => [r._id, r]));

    const coachesWithNames = coaches.map((coach) => {
      const school = schoolMap.get(coach.schoolId);
      const stats = statsMap.get(coach.coachId);
      return {
        ...coach,
        schoolName: school?.name || 'Unknown School',
        schoolLogo: school?.logo,
        sportName: sportMap.get(coach.sportId) || 'Unknown Sport',
        averageRating: stats ? Math.round(stats.averageRating * 10) / 10 : 0,
        reviewCount: stats?.reviewCount ?? 0,
      };
    });

    return NextResponse.json(
      { coachesWithNames, total },
      {
        headers: {
          'Cache-Control': SEARCH_CACHE,
          'CDN-Cache-Control': CDN_CACHE,
        },
      }
    );
  } catch (error) {
    console.error('Error searching coaches:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
