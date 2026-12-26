import 'server-only';
import { NextResponse } from 'next/server';

interface RateLimitEntry {
  timestamps: number[];
}

interface RateLimitOptions {
  /** Unique bucket prefix (e.g. "reviews:create") */
  namespace: string;
  /** Caller key (authenticated userId or client IP) */
  identifier: string;
  /** Max requests allowed inside the sliding window */
  limit: number;
  /** Window duration in milliseconds */
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const MAX_STORE_ENTRIES = 10_000;

declare global {
  // eslint-disable-next-line no-var
  var rateLimitStore: Map<string, RateLimitEntry> | undefined;
}

const store: Map<string, RateLimitEntry> =
  global.rateLimitStore ?? new Map<string, RateLimitEntry>();

if (!global.rateLimitStore) {
  global.rateLimitStore = store;
}

function pruneStore(now: number, maxWindowMs: number) {
  if (store.size < MAX_STORE_ENTRIES) return;
  const cutoff = now - maxWindowMs;
  store.forEach((entry, key) => {
    const active = entry.timestamps.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      store.delete(key);
    } else {
      entry.timestamps = active;
    }
  });
  // If still above capacity under a flood, evict oldest keys
  if (store.size >= MAX_STORE_ENTRIES) {
    const excess = store.size - Math.floor(MAX_STORE_ENTRIES * 0.8);
    const keys = Array.from(store.keys());
    for (let i = 0; i < excess && i < keys.length; i++) {
      store.delete(keys[i]);
    }
  }
}

export function checkRateLimit({
  namespace,
  identifier,
  limit,
  windowMs,
}: RateLimitOptions): RateLimitResult {
  const now = Date.now();
  const windowStart = now - windowMs;
  const key = `${namespace}:${identifier}`;

  pruneStore(now, windowMs);

  const existing = store.get(key);
  const recent = existing
    ? existing.timestamps.filter((ts) => ts > windowStart)
    : [];

  if (recent.length >= limit) {
    const oldestInWindow = recent[0] ?? now;
    const retryAfterMs = Math.max(1000, oldestInWindow + windowMs - now);
    store.set(key, { timestamps: recent });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  recent.push(now);
  store.set(key, { timestamps: recent });

  return {
    allowed: true,
    remaining: Math.max(0, limit - recent.length),
    retryAfterSeconds: 0,
  };
}

export function rateLimitExceededResponse(
  retryAfterSeconds: number
): NextResponse {
  return NextResponse.json(
    { error: 'Too many requests. Please try again shortly.' },
    {
      status: 429,
      headers: {
        'Retry-After': String(retryAfterSeconds),
      },
    }
  );
}
