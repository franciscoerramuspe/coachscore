import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { connect } from '@/lib/db';
import Sport from '@/models/Sport';
import { getAllSports, invalidateSportsCache } from '@/lib/catalog-cache';
import { createSportSchema } from '@/lib/validation';
import { escapeRegex, getClientIp, parseJsonBody } from '@/lib/security';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

const PUBLIC_CATALOG_CACHE = 'public, s-maxage=300, stale-while-revalidate=3600';

export async function GET(req: Request) {
  const rl = checkRateLimit({
    namespace: 'sports:list',
    identifier: getClientIp(req),
    limit: 60,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  try {
    const sports = await getAllSports();
    return NextResponse.json(sports.slice(0, 200), {
      headers: { 'Cache-Control': PUBLIC_CATALOG_CACHE },
    });
  } catch (error) {
    console.error('Error fetching sports:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json(
      { error: 'You must be signed in to add a sport' },
      { status: 401 }
    );
  }

  const rl = checkRateLimit({
    namespace: 'sports:create',
    identifier: userId,
    limit: 10,
    windowMs: 10 * 60_000,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  const bodyResult = await parseJsonBody(req);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const parsed = createSportSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid sport name' },
      { status: 400 }
    );
  }

  const { name } = parsed.data;

  try {
    await connect();

    const existingSport = await Sport.findOne({
      name: { $regex: `^${escapeRegex(name)}$`, $options: 'i' },
    })
      .select('sportId')
      .lean();

    if (existingSport) {
      return NextResponse.json(
        { error: 'Sport already exists' },
        { status: 409 }
      );
    }

    const newSport = new Sport({ sportId: randomUUID(), name });
    await newSport.save();
    invalidateSportsCache();

    return NextResponse.json(
      { sportId: newSport.sportId, name: newSport.name },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error adding sport:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
