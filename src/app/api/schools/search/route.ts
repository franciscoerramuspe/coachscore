import { NextResponse } from 'next/server';
import { connect } from '@/lib/db';
import School from '@/models/School';
import { searchQuerySchema } from '@/lib/validation';
import { escapeRegex, getClientIp, parsePagination } from '@/lib/security';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

export async function GET(req: Request) {
  const rl = checkRateLimit({
    namespace: 'schools:search',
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

    const filter = {
      name: { $regex: escapeRegex(parsedQuery.data), $options: 'i' },
    };

    const [schools, total] = await Promise.all([
      School.find(filter)
        .sort({ name: 1 })
        .skip(offset)
        .limit(limit)
        .select('-_id schoolId name logo')
        .lean(),
      School.countDocuments(filter),
    ]);

    return NextResponse.json({ schools, total });
  } catch (error) {
    console.error('Error searching schools:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
