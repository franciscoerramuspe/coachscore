import { NextResponse } from 'next/server';
import { connect } from '@/lib/db';
import Coach from '@/models/Coach';
import School from '@/models/School';
import Sport from '@/models/Sport';
import Review from '@/models/Review';
import { searchQuerySchema } from '@/lib/validation';
import { escapeRegex, getClientIp, parsePagination } from '@/lib/security';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

export async function GET(req: Request) {
  const rl = checkRateLimit({
    namespace: 'coaches:search',
    identifier: getClientIp(req),
    limit: 60,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  try {
    await connect();
    const { searchParams } = new URL(req.url);
    const parsedQuery = searchQuerySchema.safeParse(searchParams.get('q') ?? '');

    if (!parsedQuery.success) {
      return NextResponse.json(
        { error: parsedQuery.error.issues[0]?.message ?? 'Query parameter is required' },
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

    const [coaches, total] = await Promise.all([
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
      Coach.countDocuments(filter),
    ]);

    const schoolIds = Array.from(new Set(coaches.map((c) => c.schoolId)));
    const sportIds = Array.from(new Set(coaches.map((c) => c.sportId)));
    const coachIds = coaches.map((c) => c.coachId);

    const [schools, sports, reviewStats] = await Promise.all([
      School.find({ schoolId: { $in: schoolIds } })
        .select('-_id schoolId name logo')
        .lean<Array<{ schoolId: string; name: string; logo?: string }>>(),
      Sport.find({ sportId: { $in: sportIds } })
        .select('-_id sportId name')
        .lean<Array<{ sportId: string; name: string }>>(),
      Review.aggregate<
        { _id: string; averageRating: number; reviewCount: number }
      >([
        { $match: { coachId: { $in: coachIds } } },
        {
          $group: {
            _id: '$coachId',
            averageRating: { $avg: '$overallRating' },
            reviewCount: { $sum: 1 },
          },
        },
      ]),
    ]);

    const schoolMap = new Map(schools.map((s) => [s.schoolId, s]));
    const sportMap = new Map(sports.map((s) => [s.sportId, s.name]));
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

    return NextResponse.json({ coachesWithNames, total });
  } catch (error) {
    console.error('Error searching coaches:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
