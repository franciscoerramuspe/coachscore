'use client';

import React, { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { CachedSchool } from '@/lib/catalog-cache';

interface SchoolsDirectoryClientProps {
  schools: CachedSchool[];
}

function SchoolsDirectoryInner({ schools }: SchoolsDirectoryClientProps) {
  const searchParams = useSearchParams();
  const urlQuery = (searchParams.get('q') ?? '').slice(0, 100);
  const [userFilter, setUserFilter] = useState<string | null>(null);
  const filter = userFilter !== null ? userFilter : urlQuery;
  const setFilter = (val: string) => setUserFilter(val);

  const normalized = filter.trim().toLowerCase();

  const filtered = useMemo(() => {
    if (!normalized) return schools;
    const prefix: CachedSchool[] = [];
    const word: CachedSchool[] = [];
    const sub: CachedSchool[] = [];
    const spaceNeedle = ` ${normalized}`;
    const dashNeedle = `-${normalized}`;
    const parenNeedle = `(${normalized}`;

    for (let i = 0; i < schools.length; i++) {
      const s = schools[i];
      const lower = s.name.toLowerCase();
      if (lower.startsWith(normalized)) {
        prefix.push(s);
      } else if (
        lower.includes(spaceNeedle) ||
        lower.includes(dashNeedle) ||
        lower.includes(parenNeedle)
      ) {
        word.push(s);
      } else if (lower.includes(normalized)) {
        sub.push(s);
      }
    }
    return prefix.concat(word, sub);
  }, [schools, normalized]);

  const grouped = useMemo(() => {
    if (normalized) return null;
    const map = new Map<string, CachedSchool[]>();
    for (const s of schools) {
      const ch = s.name.trim().charAt(0).toUpperCase();
      const letter = ch >= 'A' && ch <= 'Z' ? ch : '#';
      const bucket = map.get(letter);
      if (bucket) {
        bucket.push(s);
      } else {
        map.set(letter, [s]);
      }
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [schools, normalized]);

  return (
    <div className="space-y-6">
      {/* Instant filter bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-md">
          <svg
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-blue-200/55"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            id="schools-directory-filter"
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            maxLength={100}
            placeholder={`Filter ${schools.length.toLocaleString()} colleges & universities...`}
            className="w-full h-11 rounded-xl border border-white/15 bg-[#090f29]/75 pl-10 pr-9 text-sm text-white placeholder:text-blue-200/50 focus:outline-none focus:border-yellow-400/60 transition-colors"
          />
          {filter && (
            <button
              type="button"
              aria-label="Clear school filter"
              onClick={() => setFilter('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-blue-200/70 hover:text-white"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
          )}
        </div>

        <p className="text-xs text-blue-200/75 tabular-nums">
          Showing {filtered.length.toLocaleString()}{' '}
          {filtered.length === 1 ? 'school' : 'schools'}
        </p>
      </div>

      {/* Quick A-Z anchor bar */}
      {grouped && grouped.length > 0 && (
        <nav
          aria-label="Jump to letter"
          className="flex flex-wrap gap-1.5 pb-1"
        >
          {grouped.map(([letter]) => (
            <a
              key={letter}
              href={`#letter-${letter}`}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-yellow-400 hover:text-slate-950 hover:border-yellow-400 text-xs font-semibold text-blue-100 transition-colors"
            >
              {letter}
            </a>
          ))}
        </nav>
      )}

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="glass-panel p-8 text-center text-sm text-blue-200/75">
          No schools match &ldquo;{filter.trim()}&rdquo;.
        </div>
      ) : grouped ? (
        <div className="space-y-8">
          {grouped.map(([letter, list]) => (
            <section
              key={letter}
              id={`letter-${letter}`}
              className="scroll-mt-24 space-y-3"
            >
              <div className="flex items-center gap-3 border-b border-white/10 pb-2">
                <h2 className="font-display text-xl font-bold text-yellow-400">
                  {letter}
                </h2>
                <span className="text-xs text-blue-200/60 tabular-nums">
                  {list.length}
                </span>
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2">
                {list.map((school) => (
                  <li key={school.schoolId}>
                    <Link
                      href={`/pages/school/${school.schoolId}`}
                      prefetch={false}
                      className="block py-1 text-sm text-blue-100/90 hover:text-yellow-400 transition-colors truncate"
                    >
                      {school.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <ul className="glass-panel divide-y divide-white/10 overflow-hidden">
          {filtered.slice(0, 100).map((school) => (
            <li key={school.schoolId}>
              <Link
                href={`/pages/school/${school.schoolId}`}
                prefetch={false}
                className="flex items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-white hover:bg-white/[0.05] hover:text-yellow-400 transition-colors"
              >
                <span className="truncate">{school.name}</span>
                <span className="text-xs text-blue-200/60 shrink-0">
                  View coaches &rarr;
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function StaticSchoolsFallback({ schools }: SchoolsDirectoryClientProps) {
  return (
    <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2">
      {schools.map((school) => (
        <li key={school.schoolId}>
          <Link
            href={`/pages/school/${school.schoolId}`}
            prefetch={false}
            className="block py-1 text-sm text-blue-100/90 hover:text-yellow-400 transition-colors truncate"
          >
            {school.name}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function SchoolsDirectoryClient({
  schools,
}: SchoolsDirectoryClientProps) {
  return (
    <Suspense fallback={<StaticSchoolsFallback schools={schools} />}>
      <SchoolsDirectoryInner schools={schools} />
    </Suspense>
  );
}
