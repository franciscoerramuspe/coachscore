import { NextResponse } from 'next/server';
import { connect } from '@/lib/db';
import Coach from '@/models/Coach';
import Sport from '@/models/Sport';
import Review from '@/models/Review';
import { idParamSchema } from '@/lib/validation';
import { getClientIp } from '@/lib/security';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ schoolId: string }> }
) {
  const rl = checkRateLimit({
    namespace: 'schools:coaches',
    identifier: getClientIp(req),
    limit: 120,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  const { schoolId: rawSchoolId } = await params;
  const parsedId = idParamSchema.safeParse(rawSchoolId);
  if (!parsedId.success) {
    return NextResponse.json({ error: 'Invalid school ID' }, { status: 400 });
  }

  try {
    await connect();
    const schoolId = parsedId.data;

    const coaches = await Coach.find({ schoolId })
      .sort({ coachLastName: 1, coachFirstName: 1 })
      .limit(500)
      .select('-_id coachId coachFirstName coachLastName sportId')
      .lean<
        Array<{
          coachId: string;
          coachFirstName: string;
          coachLastName: string;
          sportId: string;
        }>
      >();

    if (coaches.length === 0) {
      return NextResponse.json({ coaches: [] });
    }

    const sportIds = Array.from(new Set(coaches.map((c) => c.sportId)));
    const coachIds = coaches.map((c) => c.coachId);

    const [sports, reviewStats] = await Promise.all([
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

    const sportMap = new Map(sports.map((s) => [s.sportId, s.name]));
    const statsMap = new Map(reviewStats.map((r) => [r._id, r]));

    const coachesWithSportNames = coaches.map((coach) => {
      const stats = statsMap.get(coach.coachId);
      return {
        ...coach,
        sportName: sportMap.get(coach.sportId) || 'Unknown Sport',
        averageRating: stats ? Math.round(stats.averageRating * 10) / 10 : 0,
        reviewCount: stats?.reviewCount ?? 0,
      };
    });

    return NextResponse.json({ coaches: coachesWithSportNames });
  } catch (error) {
    console.error('Error fetching school coaches:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
