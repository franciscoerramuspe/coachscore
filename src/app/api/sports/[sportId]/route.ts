import { NextResponse } from 'next/server';
import { getSportById } from '@/lib/catalog-cache';
import { idParamSchema } from '@/lib/validation';
import { getClientIp } from '@/lib/security';
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from '@/lib/rate-limit';

const PUBLIC_CATALOG_CACHE = 'public, s-maxage=300, stale-while-revalidate=3600';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ sportId: string }> }
) {
  const rl = checkRateLimit({
    namespace: 'sports:detail',
    identifier: getClientIp(req),
    limit: 120,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  const { sportId } = await params;
  const parsedId = idParamSchema.safeParse(sportId);
  if (!parsedId.success) {
    return NextResponse.json({ error: 'Invalid sport ID' }, { status: 400 });
  }

  try {
    const sport = await getSportById(parsedId.data);
    if (!sport) {
      return NextResponse.json({ error: 'Sport not found' }, { status: 404 });
    }

    return NextResponse.json(sport, {
      headers: { 'Cache-Control': PUBLIC_CATALOG_CACHE },
    });
  } catch (error) {
    console.error('Error fetching sport:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
