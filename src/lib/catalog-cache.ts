import 'server-only';
import { connect } from '@/lib/db';
import School from '@/models/School';
import Sport from '@/models/Sport';
import Coach from '@/models/Coach';
import Review from '@/models/Review';
import { compactLogo, NCAA_LOGO_BASE } from '@/lib/search-rank';

export interface CachedSchool {
  schoolId: string;
  name: string;
  logo?: string;
}

export interface IndexedSchool extends CachedSchool {
  nameLower: string;
}

export interface CachedSport {
  sportId: string;
  name: string;
}

export interface IndexedSport extends CachedSport {
  nameLower: string;
}

export interface CachedCoach {
  coachId: string;
  coachFirstName: string;
  coachLastName: string;
  schoolId: string;
  schoolName: string;
  schoolLogo?: string;
  sportId: string;
  sportName: string;
  averageRating: number;
  reviewCount: number;
}

export interface IndexedCoach extends CachedCoach {
  firstLower: string;
  lastLower: string;
  fullLower: string;
}

export interface CompactSchoolsPayload {
  complete: boolean;
  logoBase: string;
  items: Array<[string, string, string]>;
}

export interface CompactSportsPayload {
  complete: boolean;
  items: Array<[string, string]>;
}

export interface CompactCoachesPayload {
  complete: boolean;
  logoBase: string;
  items: Array<
    [
      string, // coachId
      string, // coachFirstName
      string, // coachLastName
      string, // schoolId
      string, // schoolName
      string, // compact schoolLogo
      string, // sportId
      string, // sportName
      number, // averageRating
      number, // reviewCount
    ]
  >;
}

interface TtlCache<T> {
  value: T | null;
  expiresAt: number;
  inflight: Promise<T> | null;
}

interface SchoolsCacheData {
  indexed: IndexedSchool[];
  publicList: CachedSchool[];
  byId: Map<string, CachedSchool>;
  compact: CompactSchoolsPayload;
}

interface SportsCacheData {
  indexed: IndexedSport[];
  publicList: CachedSport[];
  byId: Map<string, string>;
  compact: CompactSportsPayload;
}

interface CoachesCacheData {
  indexed: IndexedCoach[];
  publicList: CachedCoach[];
  compact: CompactCoachesPayload;
}

const CATALOG_TTL_MS = 5 * 60_000; // 5 minutes in warm serverless memory
const COACH_TTL_MS = 60_000; // 1 minute in warm serverless memory (also invalidated on writes)
export const SCHOOL_CATALOG_LIMIT = 5000;
export const SPORT_CATALOG_LIMIT = 1000;
export const COACH_CATALOG_LIMIT = 5000;
export const COACH_CLIENT_INDEX_MAX = 2000;

declare global {
  var schoolsCatalogCacheV2: TtlCache<SchoolsCacheData> | undefined;
  var sportsCatalogCacheV2: TtlCache<SportsCacheData> | undefined;
  var coachesCatalogCacheV2: TtlCache<CoachesCacheData> | undefined;
}

const schoolsCache: TtlCache<SchoolsCacheData> =
  global.schoolsCatalogCacheV2 ?? {
    value: null,
    expiresAt: 0,
    inflight: null,
  };
global.schoolsCatalogCacheV2 = schoolsCache;

const sportsCache: TtlCache<SportsCacheData> = global.sportsCatalogCacheV2 ?? {
  value: null,
  expiresAt: 0,
  inflight: null,
};
global.sportsCatalogCacheV2 = sportsCache;

const coachesCache: TtlCache<CoachesCacheData> =
  global.coachesCatalogCacheV2 ?? {
    value: null,
    expiresAt: 0,
    inflight: null,
  };
global.coachesCatalogCacheV2 = coachesCache;

async function loadSchoolsData(): Promise<SchoolsCacheData> {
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

      const indexed: IndexedSchool[] = new Array(rows.length);
      const byId = new Map<string, CachedSchool>();
      const compactItems: Array<[string, string, string]> = new Array(
        rows.length
      );

      for (let i = 0; i < rows.length; i++) {
        const s = rows[i];
        indexed[i] = {
          schoolId: s.schoolId,
          name: s.name,
          logo: s.logo,
          nameLower: s.name.toLowerCase(),
        };
        byId.set(s.schoolId, s);
        compactItems[i] = [s.schoolId, s.name, compactLogo(s.logo)];
      }

      const data: SchoolsCacheData = {
        indexed,
        publicList: rows,
        byId,
        compact: {
          complete: rows.length < SCHOOL_CATALOG_LIMIT,
          logoBase: NCAA_LOGO_BASE,
          items: compactItems,
        },
      };

      schoolsCache.value = data;
      schoolsCache.expiresAt = Date.now() + CATALOG_TTL_MS;
      return data;
    })().finally(() => {
      schoolsCache.inflight = null;
    });
  }

  return schoolsCache.inflight;
}

export async function getAllSchools(): Promise<CachedSchool[]> {
  const data = await loadSchoolsData();
  return data.publicList;
}

export async function getIndexedSchools(): Promise<IndexedSchool[]> {
  const data = await loadSchoolsData();
  return data.indexed;
}

export async function getCompactSchoolsPayload(): Promise<CompactSchoolsPayload> {
  const data = await loadSchoolsData();
  return data.compact;
}

export async function getSchoolsMap(): Promise<Map<string, CachedSchool>> {
  const data = await loadSchoolsData();
  return data.byId;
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

async function loadSportsData(): Promise<SportsCacheData> {
  const now = Date.now();
  if (sportsCache.value && sportsCache.expiresAt > now) {
    return sportsCache.value;
  }

  if (!sportsCache.inflight) {
    sportsCache.inflight = (async () => {
      await connect();
      const rows = await Sport.find()
        .sort({ name: 1 })
        .limit(SPORT_CATALOG_LIMIT)
        .select('-_id sportId name')
        .lean<CachedSport[]>();

      const indexed: IndexedSport[] = new Array(rows.length);
      const byId = new Map<string, string>();
      const compactItems: Array<[string, string]> = new Array(rows.length);

      for (let i = 0; i < rows.length; i++) {
        const s = rows[i];
        indexed[i] = {
          sportId: s.sportId,
          name: s.name,
          nameLower: s.name.toLowerCase(),
        };
        byId.set(s.sportId, s.name);
        compactItems[i] = [s.sportId, s.name];
      }

      const data: SportsCacheData = {
        indexed,
        publicList: rows,
        byId,
        compact: {
          complete: rows.length < SPORT_CATALOG_LIMIT,
          items: compactItems,
        },
      };

      sportsCache.value = data;
      sportsCache.expiresAt = Date.now() + CATALOG_TTL_MS;
      return data;
    })().finally(() => {
      sportsCache.inflight = null;
    });
  }

  return sportsCache.inflight;
}

export async function getAllSports(): Promise<CachedSport[]> {
  const data = await loadSportsData();
  return data.publicList;
}

export async function getIndexedSports(): Promise<IndexedSport[]> {
  const data = await loadSportsData();
  return data.indexed;
}

export async function getCompactSportsPayload(): Promise<CompactSportsPayload> {
  const data = await loadSportsData();
  return data.compact;
}

export async function getSportsMap(): Promise<Map<string, string>> {
  const data = await loadSportsData();
  return data.byId;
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

async function loadCoachesData(): Promise<CoachesCacheData> {
  const now = Date.now();
  if (coachesCache.value && coachesCache.expiresAt > now) {
    return coachesCache.value;
  }

  if (!coachesCache.inflight) {
    coachesCache.inflight = (async () => {
      await connect();

      // Run coach query, review aggregation, and warm school/sport maps in parallel
      const [coaches, reviewStats, schoolMap, sportMap] = await Promise.all([
        Coach.find()
          .sort({ coachLastName: 1, coachFirstName: 1 })
          .limit(COACH_CATALOG_LIMIT)
          .select('-_id coachId coachFirstName coachLastName schoolId sportId')
          .lean<
            Array<{
              coachId: string;
              coachFirstName: string;
              coachLastName: string;
              schoolId: string;
              sportId: string;
            }>
          >(),
        Review.aggregate<{
          _id: string;
          averageRating: number;
          reviewCount: number;
        }>([
          {
            $group: {
              _id: '$coachId',
              averageRating: { $avg: '$overallRating' },
              reviewCount: { $sum: 1 },
            },
          },
        ]),
        getSchoolsMap(),
        getSportsMap(),
      ]);

      const statsMap = new Map(reviewStats.map((r) => [r._id, r]));
      const indexed: IndexedCoach[] = new Array(coaches.length);
      const publicList: CachedCoach[] = new Array(coaches.length);
      const canCompactClient = coaches.length <= COACH_CLIENT_INDEX_MAX;
      const compactItems: CompactCoachesPayload['items'] = canCompactClient
        ? new Array(coaches.length)
        : [];

      for (let i = 0; i < coaches.length; i++) {
        const c = coaches[i];
        const first = c.coachFirstName.trim();
        const last = c.coachLastName.trim();
        const school = schoolMap.get(c.schoolId);
        const stats = statsMap.get(c.coachId);
        const schoolName = school?.name || 'Unknown School';
        const schoolLogo = school?.logo;
        const sportName = sportMap.get(c.sportId) || 'Unknown Sport';
        const averageRating = stats
          ? Math.round(stats.averageRating * 10) / 10
          : 0;
        const reviewCount = stats?.reviewCount ?? 0;

        const dto: CachedCoach = {
          coachId: c.coachId,
          coachFirstName: first,
          coachLastName: last,
          schoolId: c.schoolId,
          schoolName,
          schoolLogo,
          sportId: c.sportId,
          sportName,
          averageRating,
          reviewCount,
        };

        const firstLower = first.toLowerCase();
        const lastLower = last.toLowerCase();

        publicList[i] = dto;
        indexed[i] = {
          ...dto,
          firstLower,
          lastLower,
          fullLower: `${firstLower} ${lastLower}`.trim(),
        };

        if (canCompactClient) {
          compactItems[i] = [
            c.coachId,
            first,
            last,
            c.schoolId,
            schoolName,
            compactLogo(schoolLogo),
            c.sportId,
            sportName,
            averageRating,
            reviewCount,
          ];
        }
      }

      const data: CoachesCacheData = {
        indexed,
        publicList,
        compact: {
          complete: canCompactClient && coaches.length < COACH_CATALOG_LIMIT,
          logoBase: NCAA_LOGO_BASE,
          items: compactItems,
        },
      };

      coachesCache.value = data;
      coachesCache.expiresAt = Date.now() + COACH_TTL_MS;
      return data;
    })().finally(() => {
      coachesCache.inflight = null;
    });
  }

  return coachesCache.inflight;
}

export async function getAllCoaches(): Promise<CachedCoach[]> {
  const data = await loadCoachesData();
  return data.publicList;
}

export async function getIndexedCoaches(): Promise<IndexedCoach[]> {
  const data = await loadCoachesData();
  return data.indexed;
}

export async function getCompactCoachesPayload(): Promise<CompactCoachesPayload> {
  const data = await loadCoachesData();
  return data.compact;
}

export function invalidateSportsCache() {
  sportsCache.value = null;
  sportsCache.expiresAt = 0;
  coachesCache.value = null;
  coachesCache.expiresAt = 0;
}

export function invalidateSchoolsCache() {
  schoolsCache.value = null;
  schoolsCache.expiresAt = 0;
  coachesCache.value = null;
  coachesCache.expiresAt = 0;
}

export function invalidateCoachesCache() {
  coachesCache.value = null;
  coachesCache.expiresAt = 0;
}
