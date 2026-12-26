'use client';

import React, { Suspense, useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search, Loader2, X, ChevronRight, Star } from 'lucide-react';
import { SchoolLogo } from '@/components/SchoolLogo';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  searchCoachesAsync,
  searchCoachesSync,
  searchSchoolsAsync,
  searchSchoolsSync,
  warmSearchIndex,
  type CoachSearchItem,
  type SchoolSearchItem,
} from '@/lib/client-search';

type SearchResult = SchoolSearchItem | CoachSearchItem;

const PAGE_SIZE = 10;
const FALLBACK_DEBOUNCE_MS = 60;

function isCoachResult(item: SearchResult): item is CoachSearchItem {
  return 'coachId' in item;
}

function SearchContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const initialType: 'coach' | 'school' =
    searchParams.get('type') === 'school' ? 'school' : 'coach';
  const initialQuery = searchParams.get('q') ?? '';
  const initialTrimmed = initialQuery.trim();
  const initialSync = initialTrimmed
    ? initialType === 'school'
      ? searchSchoolsSync(initialTrimmed, PAGE_SIZE, 0)
      : searchCoachesSync(initialTrimmed, PAGE_SIZE, 0)
    : null;

  const [searchType, setSearchType] = useState<'coach' | 'school'>(initialType);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [results, setResults] = useState<SearchResult[]>(
    initialSync?.items ?? []
  );
  const [total, setTotal] = useState(initialSync?.total ?? 0);
  const [isLoading, setIsLoading] = useState(
    Boolean(initialTrimmed && !initialSync)
  );
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [hasSearched, setHasSearched] = useState(Boolean(initialSync));

  const abortControllerRef = useRef<AbortController | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initialHydratedRef = useRef(Boolean(initialSync));

  const cancelPending = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  }, []);

  const executeAsyncSearch = useCallback(
    async (
      trimmed: string,
      type: 'coach' | 'school',
      offset: number,
      append: boolean
    ) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      if (append) {
        setIsLoadingMore(true);
      } else {
        setIsLoading(true);
        setError('');
      }

      try {
        const res =
          type === 'school'
            ? await searchSchoolsAsync(
                trimmed,
                PAGE_SIZE,
                offset,
                controller.signal
              )
            : await searchCoachesAsync(
                trimmed,
                PAGE_SIZE,
                offset,
                controller.signal
              );

        if (controller.signal.aborted) return;
        setTotal(res.total);
        setResults((prev) => (append ? [...prev, ...res.items] : res.items));
        setHasSearched(true);
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        console.error(`Error fetching ${type}s:`, err);
        setError(
          err instanceof Error
            ? err.message
            : `Failed to fetch ${type}s. Please try again.`
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
          setIsLoadingMore(false);
        }
      }
    },
    []
  );

  const runSearch = useCallback(
    (rawQuery: string, type: 'coach' | 'school', immediate = false) => {
      const trimmed = rawQuery.trim();
      if (!trimmed) {
        cancelPending();
        setResults([]);
        setTotal(0);
        setHasSearched(false);
        setError('');
        setIsLoading(false);
        return;
      }

      // 0ms synchronous instant path when local index or query/prefix cache hits
      const sync =
        type === 'school'
          ? searchSchoolsSync(trimmed, PAGE_SIZE, 0)
          : searchCoachesSync(trimmed, PAGE_SIZE, 0);

      if (sync) {
        cancelPending();
        setResults(sync.items);
        setTotal(sync.total);
        setHasSearched(true);
        setError('');
        setIsLoading(false);
        return;
      }

      cancelPending();
      if (immediate) {
        void executeAsyncSearch(trimmed, type, 0, false);
        return;
      }

      setIsLoading(true);
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        void executeAsyncSearch(trimmed, type, 0, false);
      }, FALLBACK_DEBOUNCE_MS);
    },
    [cancelPending, executeAsyncSearch]
  );

  // Warm both search indexes on mount so switching tabs & typing are 0ms instant
  useEffect(() => {
    void warmSearchIndex(initialType === 'school' ? 'schools' : 'coaches');
    void warmSearchIndex(initialType === 'school' ? 'coaches' : 'schools');

    if (initialTrimmed && !initialHydratedRef.current) {
      const timer = setTimeout(() => {
        void executeAsyncSearch(initialTrimmed, initialType, 0, false);
      }, 0);
      return () => {
        clearTimeout(timer);
        cancelPending();
      };
    }

    return () => cancelPending();
  }, [initialTrimmed, initialType, executeAsyncSearch, cancelPending]);

  const handleTypeChange = (nextType: 'coach' | 'school') => {
    if (nextType === searchType) return;
    setSearchType(nextType);
    setError('');
    const params = new URLSearchParams();
    params.set('type', nextType);
    if (searchQuery.trim()) {
      params.set('q', searchQuery.trim());
    }
    router.replace(`/pages/search?${params.toString()}`, { scroll: false });
    runSearch(searchQuery, nextType, true);
  };

  const handleQueryChange = (nextQuery: string) => {
    setSearchQuery(nextQuery);
    runSearch(nextQuery, searchType, false);
  };

  const handleLoadMore = () => {
    if (isLoadingMore || results.length >= total) return;
    const trimmed = searchQuery.trim();
    if (!trimmed) return;

    const syncPage =
      searchType === 'school'
        ? searchSchoolsSync(trimmed, PAGE_SIZE, results.length)
        : searchCoachesSync(trimmed, PAGE_SIZE, results.length);

    if (syncPage) {
      setResults((prev) => [...prev, ...syncPage.items]);
      setTotal(syncPage.total);
      return;
    }

    void executeAsyncSearch(trimmed, searchType, results.length, true);
  };

  const hasMore = results.length < total;

  return (
    <main className="flex-1 py-10 sm:py-14">
      <div className="container mx-auto max-w-3xl space-y-6">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-yellow-400">
            Find a {searchType === 'school' ? 'School' : 'Coach'}
          </h1>
          <p className="text-sm text-blue-200/80">
            Search by name to view ratings and reviews.
          </p>
        </div>

        {/* Clean tabs + search input */}
        <div className="space-y-3">
          <div className="flex items-center gap-6 border-b border-white/10 text-sm" role="tablist">
            <button
              type="button"
              role="tab"
              id="search-tab-coach"
              aria-selected={searchType === 'coach'}
              onClick={() => handleTypeChange('coach')}
              className={cn(
                'pb-2.5 font-medium border-b-2 -mb-px transition-colors',
                searchType === 'coach'
                  ? 'border-yellow-400 text-white'
                  : 'border-transparent text-blue-200/70 hover:text-white'
              )}
            >
              Coaches
            </button>
            <button
              type="button"
              role="tab"
              id="search-tab-school"
              aria-selected={searchType === 'school'}
              onClick={() => handleTypeChange('school')}
              className={cn(
                'pb-2.5 font-medium border-b-2 -mb-px transition-colors',
                searchType === 'school'
                  ? 'border-yellow-400 text-white'
                  : 'border-transparent text-blue-200/70 hover:text-white'
              )}
            >
              Schools
            </button>
          </div>

          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-blue-200/60" />
            <input
              id="directory-search-input"
              type="text"
              value={searchQuery}
              maxLength={100}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder={
                searchType === 'coach'
                  ? 'Search by coach name...'
                  : 'Search by university name...'
              }
              className="w-full h-12 rounded-xl border border-white/15 bg-[#090f29]/75 pl-10 pr-10 text-sm sm:text-base text-white placeholder:text-blue-200/50 focus:outline-none focus:border-yellow-400/60 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => handleQueryChange('')}
                className="absolute right-3 rounded p-1 text-blue-200/70 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Results */}
        {isLoading ? (
          <div className="flex justify-center py-14">
            <Loader2 className="h-7 w-7 animate-spin text-yellow-400" />
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-400/35 bg-rose-950/50 p-5 text-sm text-rose-200"
          >
            {error}
          </div>
        ) : !searchQuery.trim() ? (
          <p className="text-sm text-blue-200/65 pt-2">
            Start typing above, or{' '}
            <Link
              href="/pages/add-coach"
              className="text-yellow-400 hover:text-yellow-300 underline underline-offset-4"
            >
              add a coach
            </Link>{' '}
            if yours isn&apos;t listed yet.
          </p>
        ) : results.length > 0 ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-blue-200/75 px-0.5">
              <span className="tabular-nums">
                Showing {results.length} of {total}{' '}
                {searchType === 'school'
                  ? total === 1
                    ? 'school'
                    : 'schools'
                  : total === 1
                    ? 'coach'
                    : 'coaches'}
              </span>
              <Link
                href="/pages/add-coach"
                className="text-yellow-400 hover:text-yellow-300 font-medium"
              >
                + Add a coach
              </Link>
            </div>

            <div className="divide-y divide-white/10 glass-panel overflow-hidden">
              {results.map((result) => {
                if (isCoachResult(result)) {
                  const hasRating =
                    typeof result.averageRating === 'number' &&
                    result.averageRating > 0;
                  return (
                    <Link
                      key={result.coachId}
                      href={`/pages/coach/${result.coachId}`}
                      className="group flex items-center justify-between gap-4 px-5 py-4 hover:bg-white/[0.05] transition-colors"
                    >
                      <div className="min-w-0">
                        <h2 className="font-display text-base sm:text-lg font-semibold text-white group-hover:text-yellow-400 transition-colors truncate">
                          {result.coachFirstName} {result.coachLastName}
                        </h2>
                        <p className="text-xs sm:text-sm text-blue-200/75 truncate mt-0.5">
                          {result.schoolName} &middot; {result.sportName}
                        </p>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        {hasRating ? (
                          <div className="text-right">
                            <span className="inline-flex items-center gap-1 text-sm font-bold text-yellow-400 tabular-nums">
                              <Star className="h-3.5 w-3.5 fill-yellow-400" />
                              {result.averageRating?.toFixed(1)}
                            </span>
                            {typeof result.reviewCount === 'number' && (
                              <p className="text-[11px] text-blue-200/65 tabular-nums">
                                {result.reviewCount}{' '}
                                {result.reviewCount === 1 ? 'review' : 'reviews'}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-blue-200/50">No ratings</span>
                        )}
                        <ChevronRight className="h-4 w-4 text-blue-200/50 group-hover:text-yellow-400 transition-colors" />
                      </div>
                    </Link>
                  );
                }

                return (
                  <Link
                    key={result.schoolId}
                    href={`/pages/school/${result.schoolId}`}
                    className="group flex items-center justify-between gap-4 px-5 py-4 hover:bg-white/[0.05] transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <SchoolLogo
                        src={result.logo}
                        schoolName={result.name}
                        size="sm"
                      />
                      <h2 className="font-display text-base sm:text-lg font-semibold text-white group-hover:text-yellow-400 transition-colors truncate">
                        {result.name}
                      </h2>
                    </div>
                    <ChevronRight className="h-4 w-4 text-blue-200/50 shrink-0 group-hover:text-yellow-400 transition-colors" />
                  </Link>
                );
              })}
            </div>

            {hasMore && (
              <div className="pt-2 text-center">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleLoadMore}
                  disabled={isLoadingMore}
                  className="rounded-lg border-white/15 bg-white/5 text-white hover:bg-white/10 hover:text-white"
                >
                  {isLoadingMore ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin text-yellow-400" />
                      Loading...
                    </>
                  ) : (
                    `Load more (${total - results.length} remaining)`
                  )}
                </Button>
              </div>
            )}
          </div>
        ) : (
          hasSearched && (
            <div className="glass-panel p-8 text-center space-y-3">
              <p className="text-sm text-blue-100">
                No {searchType === 'school' ? 'schools' : 'coaches'} found for
                &ldquo;{searchQuery.trim()}&rdquo;.
              </p>
              <Button
                asChild
                size="sm"
                className="rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-semibold"
              >
                <Link href="/pages/add-coach">Add a New Coach</Link>
              </Button>
            </div>
          )
        )}
      </div>
    </main>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center py-24">
          <Loader2 className="h-7 w-7 animate-spin text-yellow-400" />
        </div>
      }
    >
      <SearchContent />
    </Suspense>
  );
}