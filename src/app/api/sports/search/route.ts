import { NextResponse } from 'next/server';
import { connect } from '@/lib/db';
import Sport from '@/models/Sport';
import { getAllSports } from '@/lib/catalog-cache';
import { searchQuerySchema } from '@/lib/validation';
import { escapeRegex, getClientIp, parsePagination } from '@/lib/security';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

const SEARCH_CACHE = 'public, s-maxage=120, stale-while-revalidate=600';

export async function GET(req: Request) {
  const rl = checkRateLimit({
    namespace: 'sports:search',
    identifier: getClientIp(req),
    limit: 60,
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
    const allSports = await getAllSports();

    if (allSports.length < 500) {
      const needle = parsedQuery.data.toLowerCase();
      const matched = allSports.filter((s) =>
        s.name.toLowerCase().includes(needle)
      );
      return NextResponse.json(
        {
          sports: matched.slice(offset, offset + limit),
          total: matched.length,
        },
        { headers: { 'Cache-Control': SEARCH_CACHE } }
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
      { headers: { 'Cache-Control': SEARCH_CACHE } }
    );
  } catch (error) {
    console.error('Error searching sports:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
