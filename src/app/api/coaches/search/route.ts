import { NextResponse } from 'next/server';
import { connect } from '@/lib/db';
import Coach from '@/models/Coach';
import Review from '@/models/Review';
import { getSchoolsMap, getSportsMap } from '@/lib/catalog-cache';
import { searchQuerySchema } from '@/lib/validation';
import { escapeRegex, getClientIp, parsePagination } from '@/lib/security';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

const SEARCH_CACHE = 'public, s-maxage=30, stale-while-revalidate=300';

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

  const tokens = parsedQuery.data.split(/\s+/).filter(Boolean).slice(0, 4);
  const escapedFull = escapeRegex(parsedQuery.data);

  // Support both single-term and "First Last" queries safely with escaped regex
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

  try {
    await connect();

    const [coaches, schoolMap, sportMap] = await Promise.all([
      Coach.find(filter)
        .skip(offset)
        .limit(limit)
        .select('-_id coachId coachFirstName coachLastName schoolId sportId')
        .lean<
          Array<{
            coachId: string;
            coachFirstName: string;
            coachLastName: string;
            schoolId: string;
            sportId: string;
          }>
        >(),
      getSchoolsMap(),
      getSportsMap(),
    ]);

    if (coaches.length === 0) {
      return NextResponse.json(
        { coachesWithNames: [], total: 0 },
        { headers: { 'Cache-Control': SEARCH_CACHE } }
      );
    }

    const coachIds = coaches.map((c) => c.coachId);
    const needsCount = offset > 0 || coaches.length === limit;

    const [reviewStats, total] = await Promise.all([
      Review.aggregate<{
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
      ]),
      needsCount ? Coach.countDocuments(filter) : Promise.resolve(coaches.length),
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
      { headers: { 'Cache-Control': SEARCH_CACHE } }
    );
  } catch (error) {
    console.error('Error searching coaches:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
