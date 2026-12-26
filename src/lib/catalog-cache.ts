import 'server-only';
import { connect } from '@/lib/db';
import School from '@/models/School';
import Sport from '@/models/Sport';

export interface CachedSchool {
  schoolId: string;
  name: string;
  logo?: string;
}

export interface CachedSport {
  sportId: string;
  name: string;
}

interface TtlCache<T> {
  value: T | null;
  expiresAt: number;
  inflight: Promise<T> | null;
}

const CATALOG_TTL_MS = 5 * 60_000; // 5 minutes in warm serverless memory
export const SCHOOL_CATALOG_LIMIT = 5000;

declare global {
  var schoolsCatalogCache: TtlCache<CachedSchool[]> | undefined;
  var sportsCatalogCache: TtlCache<CachedSport[]> | undefined;
}

const schoolsCache: TtlCache<CachedSchool[]> = global.schoolsCatalogCache ?? {
  value: null,
  expiresAt: 0,
  inflight: null,
};
global.schoolsCatalogCache = schoolsCache;

const sportsCache: TtlCache<CachedSport[]> = global.sportsCatalogCache ?? {
  value: null,
  expiresAt: 0,
  inflight: null,
};
global.sportsCatalogCache = sportsCache;

export async function getAllSchools(): Promise<CachedSchool[]> {
  const now = Date.now();
  if (schoolsCache.value && schoolsCache.expiresAt > now) {
    return schoolsCache.value;
  }

  if (!schoolsCache.inflight) {
    schoolsCache.inflight = (async () => {
      await connect();
      const rows = await School.find()
        .sort({ name: 1 })
        .limit(SCHOOL_CATALOG_LIMIT)
        .select('-_id schoolId name logo')
        .lean<CachedSchool[]>();
      schoolsCache.value = rows;
      schoolsCache.expiresAt = Date.now() + CATALOG_TTL_MS;
      return rows;
    })().finally(() => {
      schoolsCache.inflight = null;
    });
  }

  return schoolsCache.inflight;
}

export async function getSchoolsMap(): Promise<Map<string, CachedSchool>> {
  const schools = await getAllSchools();
  return new Map(schools.map((s) => [s.schoolId, s]));
}

export async function getSchoolById(
  schoolId: string
): Promise<CachedSchool | null> {
  const map = await getSchoolsMap();
  const cached = map.get(schoolId);
  if (cached) return cached;

  // Fallback in case school count exceeds the catalog limit
  await connect();
  const doc = await School.findOne({ schoolId })
    .select('-_id schoolId name logo')
    .lean<CachedSchool | null>();
  return doc ?? null;
}

export async function getAllSports(): Promise<CachedSport[]> {
  const now = Date.now();
  if (sportsCache.value && sportsCache.expiresAt > now) {
    return sportsCache.value;
  }

  if (!sportsCache.inflight) {
    sportsCache.inflight = (async () => {
      await connect();
      const rows = await Sport.find()
        .sort({ name: 1 })
        .limit(500)
        .select('-_id sportId name')
        .lean<CachedSport[]>();
      sportsCache.value = rows;
      sportsCache.expiresAt = Date.now() + CATALOG_TTL_MS;
      return rows;
    })().finally(() => {
      sportsCache.inflight = null;
    });
  }

  return sportsCache.inflight;
}

export async function getSportsMap(): Promise<Map<string, string>> {
  const sports = await getAllSports();
  return new Map(sports.map((s) => [s.sportId, s.name]));
}

export async function getSportById(
  sportId: string
): Promise<CachedSport | null> {
  const sports = await getAllSports();
  const cached = sports.find((s) => s.sportId === sportId);
  if (cached) return cached;

  await connect();
  const doc = await Sport.findOne({ sportId })
    .select('-_id sportId name')
    .lean<CachedSport | null>();
  return doc ?? null;
}

export function invalidateSportsCache() {
  sportsCache.value = null;
  sportsCache.expiresAt = 0;
}

export function invalidateSchoolsCache() {
  schoolsCache.value = null;
  schoolsCache.expiresAt = 0;
}
