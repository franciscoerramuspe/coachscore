import { NextResponse } from 'next/server';
import { connect } from '@/lib/db';
import Coach from '@/models/Coach';
import Review from '@/models/Review';
import {
  COACH_CATALOG_LIMIT,
  getAllCoaches,
  getSchoolsMap,
  getSportsMap,
} from '@/lib/catalog-cache';
import { getClientIp, parsePagination } from '@/lib/security';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

const DIRECTORY_CACHE =
  'public, max-age=15, s-maxage=60, stale-while-revalidate=300';
const CDN_CACHE = 'public, s-maxage=60, stale-while-revalidate=300';

export async function GET(req: Request) {
  const rl = checkRateLimit({
    namespace: 'coaches:all',
    identifier: getClientIp(req),
    limit: 60,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  const { searchParams } = new URL(req.url);
  const { limit, offset } = parsePagination(searchParams, {
    defaultLimit: 24,
    maxLimit: 50,
  });

  try {
    const allCoaches = await getAllCoaches();
    if (allCoaches.length < COACH_CATALOG_LIMIT) {
      return NextResponse.json(
        { coaches: allCoaches.slice(offset, offset + limit) },
        {
          headers: {
            'Cache-Control': DIRECTORY_CACHE,
            'CDN-Cache-Control': CDN_CACHE,
          },
        }
      );
    }

    await connect();

    const [coaches, schoolMap, sportMap] = await Promise.all([
      Coach.find()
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
        { coaches: [] },
        {
          headers: {
            'Cache-Control': DIRECTORY_CACHE,
            'CDN-Cache-Control': CDN_CACHE,
          },
        }
      );
    }

    const coachIds = coaches.map((c) => c.coachId);
    const reviews = await Review.aggregate<{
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

    const ratingMap = new Map(reviews.map((r) => [r._id, r]));

    const coachesWithNames = coaches.map((coach) => {
      const school = schoolMap.get(coach.schoolId);
      const stats = ratingMap.get(coach.coachId);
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
      { coaches: coachesWithNames },
      {
        headers: {
          'Cache-Control': DIRECTORY_CACHE,
          'CDN-Cache-Control': CDN_CACHE,
        },
      }
    );
  } catch (error) {
    console.error('Error fetching all coaches:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
