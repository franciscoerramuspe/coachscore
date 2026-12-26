import { NextResponse } from 'next/server';
import { connect } from '@/lib/db';
import Coach from '@/models/Coach';
import School from '@/models/School';
import Sport from '@/models/Sport';
import Review from '@/models/Review';
import { getClientIp, parsePagination } from '@/lib/security';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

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

  try {
    await connect();
    const { searchParams } = new URL(req.url);
    const { limit, offset } = parsePagination(searchParams, {
      defaultLimit: 24,
      maxLimit: 50,
    });

    const coaches = await Coach.find()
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
      >();

    const schoolIds = Array.from(new Set(coaches.map((c) => c.schoolId)));
    const sportIds = Array.from(new Set(coaches.map((c) => c.sportId)));
    const coachIds = coaches.map((c) => c.coachId);

    const [schools, sports, reviews] = await Promise.all([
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

    return NextResponse.json({ coaches: coachesWithNames });
  } catch (error) {
    console.error('Error fetching all coaches:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
