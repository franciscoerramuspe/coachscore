'use client';

import React, { Suspense, useState, useEffect, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Search, Loader2, X, ChevronRight, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface SchoolResult {
  schoolId: string;
  name: string;
  logo?: string;
}

interface CoachResult {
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

type SearchResult = SchoolResult | CoachResult;

const PAGE_SIZE = 10;

function isCoachResult(item: SearchResult): item is CoachResult {
  return 'coachId' in item;
}

const searchCache = new Map<string, { items: SearchResult[]; total: number }>();

function SearchContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const initialType =
    searchParams.get('type') === 'school' ? 'school' : 'coach';
  const initialQuery = searchParams.get('q') ?? '';

  const [searchType, setSearchType] = useState<'coach' | 'school'>(initialType);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(Boolean(initialQuery.trim()));
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const hasInitialFetchedRef = React.useRef(false);
  const abortControllerRef = React.useRef<AbortController | null>(null);

  const fetchResults = useCallback(
    async (
      query: string,
      type: 'coach' | 'school',
      offset: number,
      append: boolean
    ) => {
      const trimmed = query.trim();
      if (!trimmed) {
        abortControllerRef.current?.abort();
        setResults([]);
        setTotal(0);
        setHasSearched(false);
        setError('');
        setIsLoading(false);
        return;
      }

      const cacheKey = `${type}:${trimmed.toLowerCase()}:${offset}`;
      if (!append) {
        const cached = searchCache.get(cacheKey);
        if (cached) {
          setResults(cached.items);
          setTotal(cached.total);
          setHasSearched(true);
          setError('');
          setIsLoading(false);
          return;
        }
      }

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
        const endpoint =
          type === 'school' ? '/api/schools/search' : '/api/coaches/search';
        const response = await fetch(
          `${endpoint}?q=${encodeURIComponent(trimmed)}&limit=${PAGE_SIZE}&offset=${offset}`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          const errBody = await response.json().catch(() => ({}));
          throw new Error(
            errBody.error || `Failed to fetch ${type}s. Please try again.`
          );
        }

        const data = await response.json();
        if (controller.signal.aborted) return;

        const incoming: SearchResult[] =
          type === 'school'
            ? Array.isArray(data.schools)
              ? data.schools
              : []
            : Array.isArray(data.coachesWithNames)
              ? data.coachesWithNames
              : [];

        const nextTotal =
          typeof data.total === 'number' ? data.total : incoming.length;

        if (!append) {
          if (searchCache.size > 50) {
            searchCache.clear();
          }
          searchCache.set(cacheKey, { items: incoming, total: nextTotal });
        }

        setTotal(nextTotal);
        setResults((prev) => (append ? [...prev, ...incoming] : incoming));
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

  useEffect(() => {
    const isInitial = !hasInitialFetchedRef.current;
    hasInitialFetchedRef.current = true;
    const delay = isInitial && searchQuery.trim() ? 0 : 150;

    const timer = setTimeout(() => {
      void fetchResults(searchQuery, searchType, 0, false);
    }, delay);

    return () => clearTimeout(timer);
  }, [searchQuery, searchType, fetchResults]);

  useEffect(() => {
    return () => abortControllerRef.current?.abort();
  }, []);

  const handleTypeChange = (nextType: 'coach' | 'school') => {
    if (nextType === searchType) return;
    setSearchType(nextType);
    setResults([]);
    setTotal(0);
    setHasSearched(false);
    setError('');
    const params = new URLSearchParams();
    params.set('type', nextType);
    if (searchQuery.trim()) {
      params.set('q', searchQuery.trim());
    }
    router.replace(`/pages/search?${params.toString()}`, { scroll: false });
  };

  const handleLoadMore = () => {
    if (isLoadingMore || results.length >= total) return;
    fetchResults(searchQuery, searchType, results.length, true);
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
              onChange={(e) => setSearchQuery(e.target.value)}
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
                onClick={() => setSearchQuery('')}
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
                      {result.logo && (
                        <div className="h-9 w-9 shrink-0 rounded-lg bg-white p-1 flex items-center justify-center">
                          <Image
                            src={result.logo}
                            alt={`${result.name} logo`}
                            width={32}
                            height={32}
                            className="max-h-7 w-auto object-contain"
                          />
                        </div>
                      )}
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