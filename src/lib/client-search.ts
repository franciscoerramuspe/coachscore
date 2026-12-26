'use client';

import {
  expandLogo,
  rankByName,
  rankCoaches,
  type CoachSearchable,
  type NamedSearchable,
} from '@/lib/search-rank';

export type SearchIndexType = 'schools' | 'coaches' | 'sports';

export interface SchoolSearchItem {
  schoolId: string;
  name: string;
  logo?: string;
}

export interface CoachSearchItem {
  coachId: string;
  coachFirstName: string;
  coachLastName: string;
  schoolId: string;
  schoolName: string;
  schoolLogo?: string;
  sportId: string;
  sportName: string;
  averageRating?: number;
  reviewCount?: number;
}

export interface SportSearchItem {
  sportId: string;
  name: string;
}

export interface SearchPageResult<T> {
  items: T[];
  total: number;
}

interface IndexedSchoolClient extends SchoolSearchItem, NamedSearchable {}
interface IndexedSportClient extends SportSearchItem, NamedSearchable {}
interface IndexedCoachClient extends CoachSearchItem, CoachSearchable {}

interface LocalIndexState<T> {
  items: T[];
  complete: boolean;
  expiresAt: number;
  retryAfter: number;
  inflight: Promise<boolean> | null;
}

interface QueryCacheEntry<T> {
  items: T[];
  total: number;
  complete: boolean;
  expiresAt: number;
}

const STATIC_TTL_MS = 10 * 60_000; // 10 minutes for schools & sports
const COACH_TTL_MS = 60_000; // 60 seconds for coaches
const RETRY_COOLDOWN_MS = 10_000;
const QUERY_CACHE_MAX = 80;

const schoolsIndex: LocalIndexState<IndexedSchoolClient> = {
  items: [],
  complete: false,
  expiresAt: 0,
  retryAfter: 0,
  inflight: null,
};

const sportsIndex: LocalIndexState<IndexedSportClient> = {
  items: [],
  complete: false,
  expiresAt: 0,
  retryAfter: 0,
  inflight: null,
};

const coachesIndex: LocalIndexState<IndexedCoachClient> = {
  items: [],
  complete: false,
  expiresAt: 0,
  retryAfter: 0,
  inflight: null,
};

const schoolQueryCache = new Map<string, QueryCacheEntry<IndexedSchoolClient>>();
const sportQueryCache = new Map<string, QueryCacheEntry<IndexedSportClient>>();
const coachQueryCache = new Map<string, QueryCacheEntry<IndexedCoachClient>>();

function resolveLogo(encoded: string, logoBase?: string): string | undefined {
  if (!encoded) return undefined;
  if (
    encoded.startsWith('http://') ||
    encoded.startsWith('https://') ||
    encoded.startsWith('/')
  ) {
    return encoded;
  }
  return logoBase ? `${logoBase}${encoded}` : expandLogo(encoded);
}

function toIndexedSchool(s: SchoolSearchItem): IndexedSchoolClient {
  return {
    schoolId: s.schoolId,
    name: s.name,
    logo: s.logo,
    nameLower: s.name.toLowerCase(),
  };
}

function toIndexedSport(s: SportSearchItem): IndexedSportClient {
  return {
    sportId: s.sportId,
    name: s.name,
    nameLower: s.name.toLowerCase(),
  };
}

function toIndexedCoach(c: CoachSearchItem): IndexedCoachClient {
  const first = c.coachFirstName.trim();
  const last = c.coachLastName.trim();
  const firstLower = first.toLowerCase();
  const lastLower = last.toLowerCase();
  return {
    ...c,
    coachFirstName: first,
    coachLastName: last,
    firstLower,
    lastLower,
    fullLower: `${firstLower} ${lastLower}`.trim(),
  };
}

function stripSchool(s: IndexedSchoolClient): SchoolSearchItem {
  return { schoolId: s.schoolId, name: s.name, logo: s.logo };
}

function stripSport(s: IndexedSportClient): SportSearchItem {
  return { sportId: s.sportId, name: s.name };
}

function stripCoach(c: IndexedCoachClient): CoachSearchItem {
  return {
    coachId: c.coachId,
    coachFirstName: c.coachFirstName,
    coachLastName: c.coachLastName,
    schoolId: c.schoolId,
    schoolName: c.schoolName,
    schoolLogo: c.schoolLogo,
    sportId: c.sportId,
    sportName: c.sportName,
    averageRating: c.averageRating,
    reviewCount: c.reviewCount,
  };
}

function setBoundedCache<T>(
  cache: Map<string, QueryCacheEntry<T>>,
  key: string,
  entry: QueryCacheEntry<T>
) {
  if (cache.size >= QUERY_CACHE_MAX) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      cache.delete(oldestKey);
    }
  }
  cache.set(key, entry);
}

function isFreshComplete<T>(state: LocalIndexState<T>): boolean {
  return state.complete && state.expiresAt > Date.now();
}

export function isSearchIndexReady(type: SearchIndexType): boolean {
  if (type === 'schools') return isFreshComplete(schoolsIndex);
  if (type === 'sports') return isFreshComplete(sportsIndex);
  return isFreshComplete(coachesIndex);
}

/**
 * Eagerly loads the compact edge-cached search index in the background.
 * Safe to call repeatedly on focus, hover, or mount — concurrent calls are deduplicated.
 */
export function warmSearchIndex(type: SearchIndexType): Promise<boolean> {
  const now = Date.now();

  if (type === 'schools') {
    if (schoolsIndex.expiresAt > now) return Promise.resolve(schoolsIndex.complete);
    if (schoolsIndex.retryAfter > now) return Promise.resolve(false);
    if (schoolsIndex.inflight) return schoolsIndex.inflight;

    schoolsIndex.inflight = fetch('/api/search-index?type=schools')
      .then(async (res) => {
        if (!res.ok) throw new Error(`Index status ${res.status}`);
        const data = (await res.json()) as {
          complete?: boolean;
          logoBase?: string;
          items?: Array<[string, string, string]>;
        };
        const raw = Array.isArray(data.items) ? data.items : [];
        const base = typeof data.logoBase === 'string' ? data.logoBase : undefined;
        const parsed: IndexedSchoolClient[] = new Array(raw.length);
        for (let i = 0; i < raw.length; i++) {
          const [schoolId, name, logo] = raw[i];
          parsed[i] = {
            schoolId,
            name,
            logo: resolveLogo(logo, base),
            nameLower: name.toLowerCase(),
          };
        }
        schoolsIndex.items = parsed;
        schoolsIndex.complete = Boolean(data.complete);
        schoolsIndex.expiresAt = Date.now() + STATIC_TTL_MS;
        return schoolsIndex.complete;
      })
      .catch(() => {
        schoolsIndex.retryAfter = Date.now() + RETRY_COOLDOWN_MS;
        return false;
      })
      .finally(() => {
        schoolsIndex.inflight = null;
      });

    return schoolsIndex.inflight;
  }

  if (type === 'sports') {
    if (sportsIndex.expiresAt > now) return Promise.resolve(sportsIndex.complete);
    if (sportsIndex.retryAfter > now) return Promise.resolve(false);
    if (sportsIndex.inflight) return sportsIndex.inflight;

    sportsIndex.inflight = fetch('/api/search-index?type=sports')
      .then(async (res) => {
        if (!res.ok) throw new Error(`Index status ${res.status}`);
        const data = (await res.json()) as {
          complete?: boolean;
          items?: Array<[string, string]>;
        };
        const raw = Array.isArray(data.items) ? data.items : [];
        const parsed: IndexedSportClient[] = new Array(raw.length);
        for (let i = 0; i < raw.length; i++) {
          const [sportId, name] = raw[i];
          parsed[i] = {
            sportId,
            name,
            nameLower: name.toLowerCase(),
          };
        }
        sportsIndex.items = parsed;
        sportsIndex.complete = Boolean(data.complete);
        sportsIndex.expiresAt = Date.now() + STATIC_TTL_MS;
        return sportsIndex.complete;
      })
      .catch(() => {
        sportsIndex.retryAfter = Date.now() + RETRY_COOLDOWN_MS;
        return false;
      })
      .finally(() => {
        sportsIndex.inflight = null;
      });

    return sportsIndex.inflight;
  }

  // coaches
  if (coachesIndex.expiresAt > now) return Promise.resolve(coachesIndex.complete);
  if (coachesIndex.retryAfter > now) return Promise.resolve(false);
  if (coachesIndex.inflight) return coachesIndex.inflight;

  coachesIndex.inflight = fetch('/api/search-index?type=coaches')
    .then(async (res) => {
      if (!res.ok) throw new Error(`Index status ${res.status}`);
      const data = (await res.json()) as {
        complete?: boolean;
        logoBase?: string;
        items?: Array<
          [
            string,
            string,
            string,
            string,
            string,
            string,
            string,
            string,
            number,
            number,
          ]
        >;
      };
      const raw = Array.isArray(data.items) ? data.items : [];
      const base = typeof data.logoBase === 'string' ? data.logoBase : undefined;
      const parsed: IndexedCoachClient[] = new Array(raw.length);
      for (let i = 0; i < raw.length; i++) {
        const [
          coachId,
          first,
          last,
          schoolId,
          schoolName,
          schoolLogo,
          sportId,
          sportName,
          averageRating,
          reviewCount,
        ] = raw[i];
        const firstLower = first.toLowerCase();
        const lastLower = last.toLowerCase();
        parsed[i] = {
          coachId,
          coachFirstName: first,
          coachLastName: last,
          schoolId,
          schoolName,
          schoolLogo: resolveLogo(schoolLogo, base),
          sportId,
          sportName,
          averageRating,
          reviewCount,
          firstLower,
          lastLower,
          fullLower: `${firstLower} ${lastLower}`.trim(),
        };
      }
      coachesIndex.items = parsed;
      coachesIndex.complete = Boolean(data.complete);
      coachesIndex.expiresAt = Date.now() + COACH_TTL_MS;
      return coachesIndex.complete;
    })
    .catch(() => {
      coachesIndex.retryAfter = Date.now() + RETRY_COOLDOWN_MS;
      return false;
    })
    .finally(() => {
      coachesIndex.inflight = null;
    });

  return coachesIndex.inflight;
}

/**
 * Synchronous 0ms school search against the warm local index, exact query cache,
 * or prefix-narrowed complete subset. Returns null only when a network request is needed.
 */
export function searchSchoolsSync(
  rawQuery: string,
  limit: number,
  offset = 0
): SearchPageResult<SchoolSearchItem> | null {
  const needle = rawQuery.trim().toLowerCase();
  if (!needle) return { items: [], total: 0 };

  if (isFreshComplete(schoolsIndex)) {
    const matched = rankByName(schoolsIndex.items, needle);
    return {
      items: matched.slice(offset, offset + limit).map(stripSchool),
      total: matched.length,
    };
  }

  const now = Date.now();
  const exact = schoolQueryCache.get(needle);
  if (
    exact &&
    exact.expiresAt > now &&
    (exact.complete || exact.items.length >= offset + limit)
  ) {
    return {
      items: exact.items.slice(offset, offset + limit).map(stripSchool),
      total: exact.total,
    };
  }

  // Prefix-subset narrowing: if a shorter prefix already returned every match, filter locally
  for (let len = needle.length - 1; len >= 1; len--) {
    const parent = schoolQueryCache.get(needle.slice(0, len));
    if (parent && parent.complete && parent.expiresAt > now) {
      const matched = rankByName(parent.items, needle);
      return {
        items: matched.slice(offset, offset + limit).map(stripSchool),
        total: matched.length,
      };
    }
  }

  return null;
}

export function searchSportsSync(
  rawQuery: string,
  limit: number,
  offset = 0
): SearchPageResult<SportSearchItem> | null {
  const needle = rawQuery.trim().toLowerCase();
  if (!needle) return { items: [], total: 0 };

  if (isFreshComplete(sportsIndex)) {
    const matched = rankByName(sportsIndex.items, needle);
    return {
      items: matched.slice(offset, offset + limit).map(stripSport),
      total: matched.length,
    };
  }

  const now = Date.now();
  const exact = sportQueryCache.get(needle);
  if (
    exact &&
    exact.expiresAt > now &&
    (exact.complete || exact.items.length >= offset + limit)
  ) {
    return {
      items: exact.items.slice(offset, offset + limit).map(stripSport),
      total: exact.total,
    };
  }

  for (let len = needle.length - 1; len >= 1; len--) {
    const parent = sportQueryCache.get(needle.slice(0, len));
    if (parent && parent.complete && parent.expiresAt > now) {
      const matched = rankByName(parent.items, needle);
      return {
        items: matched.slice(offset, offset + limit).map(stripSport),
        total: matched.length,
      };
    }
  }

  return null;
}

export function searchCoachesSync(
  rawQuery: string,
  limit: number,
  offset = 0
): SearchPageResult<CoachSearchItem> | null {
  const needle = rawQuery.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!needle) return { items: [], total: 0 };

  if (isFreshComplete(coachesIndex)) {
    const matched = rankCoaches(coachesIndex.items, needle);
    return {
      items: matched.slice(offset, offset + limit).map(stripCoach),
      total: matched.length,
    };
  }

  const now = Date.now();
  const exact = coachQueryCache.get(needle);
  if (
    exact &&
    exact.expiresAt > now &&
    (exact.complete || exact.items.length >= offset + limit)
  ) {
    return {
      items: exact.items.slice(offset, offset + limit).map(stripCoach),
      total: exact.total,
    };
  }

  for (let len = needle.length - 1; len >= 1; len--) {
    const parent = coachQueryCache.get(needle.slice(0, len));
    if (parent && parent.complete && parent.expiresAt > now) {
      const matched = rankCoaches(parent.items, needle);
      return {
        items: matched.slice(offset, offset + limit).map(stripCoach),
        total: matched.length,
      };
    }
  }

  return null;
}

function awaitWithAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'));
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new DOMException('Aborted', 'AbortError'));
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (val) => {
        signal.removeEventListener('abort', onAbort);
        resolve(val);
      },
      (err) => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      }
    );
  });
}

export async function searchSchoolsAsync(
  rawQuery: string,
  limit: number,
  offset = 0,
  signal?: AbortSignal
): Promise<SearchPageResult<SchoolSearchItem>> {
  const sync = searchSchoolsSync(rawQuery, limit, offset);
  if (sync) return sync;

  const trimmed = rawQuery.trim();
  const needle = trimmed.toLowerCase();

  // Prefer awaiting/starting the compact ~16 KB edge-cached index once so every future keystroke is 0ms
  const warmed = await awaitWithAbort(warmSearchIndex('schools'), signal);
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  if (warmed) {
    const afterWarm = searchSchoolsSync(trimmed, limit, offset);
    if (afterWarm) return afterWarm;
  }

  const res = await fetch(
    `/api/schools/search?q=${encodeURIComponent(trimmed)}&limit=${limit}&offset=${offset}`,
    { signal }
  );
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Failed to search schools');
  }
  const data = await res.json();
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');

  const items: SchoolSearchItem[] = Array.isArray(data.schools)
    ? data.schools
    : [];
  const total = typeof data.total === 'number' ? data.total : items.length;

  if (offset === 0) {
    setBoundedCache(schoolQueryCache, needle, {
      items: items.map(toIndexedSchool),
      total,
      complete: total <= items.length,
      expiresAt: Date.now() + STATIC_TTL_MS,
    });
  }

  return { items, total };
}

export async function searchSportsAsync(
  rawQuery: string,
  limit: number,
  offset = 0,
  signal?: AbortSignal
): Promise<SearchPageResult<SportSearchItem>> {
  const sync = searchSportsSync(rawQuery, limit, offset);
  if (sync) return sync;

  const trimmed = rawQuery.trim();
  const needle = trimmed.toLowerCase();

  const warmed = await awaitWithAbort(warmSearchIndex('sports'), signal);
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  if (warmed) {
    const afterWarm = searchSportsSync(trimmed, limit, offset);
    if (afterWarm) return afterWarm;
  }

  const res = await fetch(
    `/api/sports/search?q=${encodeURIComponent(trimmed)}&limit=${limit}&offset=${offset}`,
    { signal }
  );
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Failed to search sports');
  }
  const data = await res.json();
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');

  const items: SportSearchItem[] = Array.isArray(data.sports)
    ? data.sports
    : [];
  const total = typeof data.total === 'number' ? data.total : items.length;

  if (offset === 0) {
    setBoundedCache(sportQueryCache, needle, {
      items: items.map(toIndexedSport),
      total,
      complete: total <= items.length,
      expiresAt: Date.now() + STATIC_TTL_MS,
    });
  }

  return { items, total };
}

export async function searchCoachesAsync(
  rawQuery: string,
  limit: number,
  offset = 0,
  signal?: AbortSignal
): Promise<SearchPageResult<CoachSearchItem>> {
  const sync = searchCoachesSync(rawQuery, limit, offset);
  if (sync) return sync;

  const trimmed = rawQuery.trim();
  const needle = trimmed.toLowerCase().replace(/\s+/g, ' ');

  const warmed = await awaitWithAbort(warmSearchIndex('coaches'), signal);
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  if (warmed) {
    const afterWarm = searchCoachesSync(trimmed, limit, offset);
    if (afterWarm) return afterWarm;
  }

  const res = await fetch(
    `/api/coaches/search?q=${encodeURIComponent(trimmed)}&limit=${limit}&offset=${offset}`,
    { signal }
  );
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Failed to search coaches');
  }
  const data = await res.json();
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');

  const items: CoachSearchItem[] = Array.isArray(data.coachesWithNames)
    ? data.coachesWithNames
    : [];
  const total = typeof data.total === 'number' ? data.total : items.length;

  if (offset === 0) {
    setBoundedCache(coachQueryCache, needle, {
      items: items.map(toIndexedCoach),
      total,
      complete: total <= items.length,
      expiresAt: Date.now() + COACH_TTL_MS,
    });
  }

  return { items, total };
}

export function invalidateClientCoachIndex() {
  coachesIndex.items = [];
  coachesIndex.complete = false;
  coachesIndex.expiresAt = 0;
  coachesIndex.retryAfter = 0;
  coachQueryCache.clear();
}

export function invalidateClientSportIndex() {
  sportsIndex.items = [];
  sportsIndex.complete = false;
  sportsIndex.expiresAt = 0;
  sportsIndex.retryAfter = 0;
  sportQueryCache.clear();
}
