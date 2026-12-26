import 'server-only';
import { NextResponse } from 'next/server';

const DEFAULT_MAX_BODY_BYTES = 16 * 1024; // 16 KB

/**
 * Escapes all special RegExp characters to prevent ReDoS and regex injection
 * when constructing MongoDB $regex filters from user-provided search queries.
 */
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Parses and bounds pagination query parameters to prevent unbounded queries
 * or negative skip values.
 */
export function parsePagination(
  searchParams: URLSearchParams,
  {
    defaultLimit = 10,
    maxLimit = 50,
    maxOffset = 10_000,
  }: {
    defaultLimit?: number;
    maxLimit?: number;
    maxOffset?: number;
  } = {}
): { limit: number; offset: number } {
  const rawLimit = Number.parseInt(searchParams.get('limit') ?? '', 10);
  const rawOffset = Number.parseInt(searchParams.get('offset') ?? '', 10);

  const limit = Number.isFinite(rawLimit)
    ? Math.min(Math.max(rawLimit, 1), maxLimit)
    : defaultLimit;

  const offset = Number.isFinite(rawOffset)
    ? Math.min(Math.max(rawOffset, 0), maxOffset)
    : 0;

  return { limit, offset };
}

/**
 * Extracts a best-effort client IP address for rate-limiting anonymous endpoints.
 */
export function getClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const firstIp = forwarded.split(',')[0]?.trim();
    if (firstIp) return firstIp;
  }
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}

export type JsonParseResult<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; response: NextResponse };

/**
 * Safely reads and parses a JSON request body with a strict byte-size cap.
 */
export async function parseJsonBody(
  req: Request,
  maxBytes: number = DEFAULT_MAX_BODY_BYTES
): Promise<JsonParseResult> {
  const contentLength = req.headers.get('content-length');
  if (contentLength) {
    const declaredSize = Number.parseInt(contentLength, 10);
    if (Number.isFinite(declaredSize) && declaredSize > maxBytes) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: 'Request payload is too large' },
          { status: 413 }
        ),
      };
    }
  }

  let raw: string;
  try {
    raw = await req.text();
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Unable to read request body' },
        { status: 400 }
      ),
    };
  }

  if (Buffer.byteLength(raw, 'utf8') > maxBytes) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Request payload is too large' },
        { status: 413 }
      ),
    };
  }

  try {
    const data = JSON.parse(raw);
    if (data === null || typeof data !== 'object' || Array.isArray(data)) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: 'Request body must be a JSON object' },
          { status: 400 }
        ),
      };
    }
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Invalid JSON payload' },
        { status: 400 }
      ),
    };
  }
}
