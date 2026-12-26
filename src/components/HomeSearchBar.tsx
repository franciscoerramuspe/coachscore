'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { SchoolLogo } from '@/components/SchoolLogo';
import {
  searchCoachesAsync,
  searchCoachesSync,
  searchSchoolsAsync,
  searchSchoolsSync,
  warmSearchIndex,
  type CoachSearchItem,
  type SchoolSearchItem,
} from '@/lib/client-search';

type SuggestionItem = SchoolSearchItem | CoachSearchItem;

function isCoachSuggestion(item: SuggestionItem): item is CoachSearchItem {
  return 'coachId' in item;
}

function HighlightMatch({ text, query }: { text: string; query: string }) {
  if (!query) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <span className="text-yellow-300">{text.slice(idx, idx + query.length)}</span>
      {text.slice(idx + query.length)}
    </>
  );
}

const SUGGESTION_LIMIT = 3;
const FALLBACK_DEBOUNCE_MS = 50;

export const HomeSearchBar: React.FC = () => {
  const router = useRouter();
  const [searchType, setSearchType] = useState<'coach' | 'school'>('coach');
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [totalMatches, setTotalMatches] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [hasResolved, setHasResolved] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelPending = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  const runSearch = useCallback(
    (rawQuery: string, type: 'coach' | 'school') => {
      const trimmed = rawQuery.trim();
      if (!trimmed) {
        cancelPending();
        setSuggestions([]);
        setTotalMatches(0);
        setHasResolved(false);
        setIsLoading(false);
        setIsOpen(false);
        setActiveIndex(-1);
        return;
      }

      // 0ms synchronous instant path when local index or query/prefix cache hits
      const syncResult =
        type === 'school'
          ? searchSchoolsSync(trimmed, SUGGESTION_LIMIT, 0)
          : searchCoachesSync(trimmed, SUGGESTION_LIMIT, 0);

      if (syncResult) {
        cancelPending();
        setSuggestions(syncResult.items);
        setTotalMatches(syncResult.total);
        setHasResolved(true);
        setIsLoading(false);
        setIsOpen(true);
        setActiveIndex(-1);
        return;
      }

      // Async fallback only while compact index is first warming or for large catalogs
      cancelPending();
      const controller = new AbortController();
      abortRef.current = controller;
      setIsLoading(true);

      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        const promise =
          type === 'school'
            ? searchSchoolsAsync(trimmed, SUGGESTION_LIMIT, 0, controller.signal)
            : searchCoachesAsync(trimmed, SUGGESTION_LIMIT, 0, controller.signal);

        promise
          .then((result) => {
            if (controller.signal.aborted) return;
            setSuggestions(result.items);
            setTotalMatches(result.total);
            setHasResolved(true);
            setIsOpen(true);
            setActiveIndex(-1);
          })
          .catch((err) => {
            if ((err as { name?: string })?.name === 'AbortError') return;
            setSuggestions([]);
            setTotalMatches(0);
            setHasResolved(false);
          })
          .finally(() => {
            if (!controller.signal.aborted) {
              setIsLoading(false);
            }
          });
      }, FALLBACK_DEBOUNCE_MS);
    },
    [cancelPending]
  );

  useEffect(() => {
    return () => cancelPending();
  }, [cancelPending]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navigateToSearch = useCallback(
    (q = query, type = searchType) => {
      const trimmed = q.trim();
      const params = new URLSearchParams();
      params.set('type', type);
      if (trimmed) {
        params.set('q', trimmed);
      }
      setIsOpen(false);
      router.push(`/pages/search?${params.toString()}`);
    },
    [query, searchType, router]
  );

  const getSuggestionHref = (item: SuggestionItem) =>
    isCoachSuggestion(item)
      ? `/pages/coach/${item.coachId}`
      : `/pages/school/${item.schoolId}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isOpen && activeIndex >= 0 && activeIndex < suggestions.length) {
      setIsOpen(false);
      router.push(getSuggestionHref(suggestions[activeIndex]));
      return;
    }
    navigateToSearch();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || suggestions.length === 0) {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev < suggestions.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev > 0 ? prev - 1 : suggestions.length - 1
      );
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      setActiveIndex(-1);
    }
  };

  const handleTypeSwitch = (nextType: 'coach' | 'school') => {
    if (nextType === searchType) return;
    setSearchType(nextType);
    void warmSearchIndex(nextType === 'school' ? 'schools' : 'coaches');
    if (query.trim()) {
      runSearch(query, nextType);
    } else {
      cancelPending();
      setSuggestions([]);
      setTotalMatches(0);
      setHasResolved(false);
      setIsLoading(false);
      setActiveIndex(-1);
    }
  };

  const trimmedQuery = query.trim();
  const showDropdown =
    isOpen && trimmedQuery.length > 0 && (suggestions.length > 0 || hasResolved);

  return (
    <div ref={containerRef} className="relative w-full max-w-xl mx-auto">
      <form
        onSubmit={handleSubmit}
        role="search"
        aria-label="Search college coaches or schools"
      >
        <div className="flex items-center justify-center gap-6 mb-3 text-sm">
          <button
            type="button"
            id="hero-type-coach"
            aria-pressed={searchType === 'coach'}
            onMouseEnter={() => void warmSearchIndex('coaches')}
            onFocus={() => void warmSearchIndex('coaches')}
            onClick={() => handleTypeSwitch('coach')}
            className={`pb-1 font-medium border-b-2 transition-colors ${
              searchType === 'coach'
                ? 'border-yellow-400 text-white'
                : 'border-transparent text-blue-200/70 hover:text-white'
            }`}
          >
            Coaches
          </button>
          <button
            type="button"
            id="hero-type-school"
            aria-pressed={searchType === 'school'}
            onMouseEnter={() => void warmSearchIndex('schools')}
            onFocus={() => void warmSearchIndex('schools')}
            onClick={() => handleTypeSwitch('school')}
            className={`pb-1 font-medium border-b-2 transition-colors ${
              searchType === 'school'
                ? 'border-yellow-400 text-white'
                : 'border-transparent text-blue-200/70 hover:text-white'
            }`}
          >
            Schools
          </button>
        </div>

        <div className="flex items-center rounded-xl border border-white/15 bg-[#090f29]/75 p-1.5 shadow-xl shadow-black/25 focus-within:border-yellow-400/60 transition-colors">
          <svg
            className="ml-3 h-4 w-4 text-blue-200/60 shrink-0"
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
            id="hero-search-input"
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showDropdown}
            aria-controls="hero-search-suggestions"
            aria-activedescendant={
              activeIndex >= 0 ? `hero-suggestion-${activeIndex}` : undefined
            }
            autoComplete="off"
            value={query}
            onChange={(e) => {
              const nextValue = e.target.value;
              setQuery(nextValue);
              runSearch(nextValue, searchType);
            }}
            onFocus={() => {
              // Warm both indexes silently on focus so typing & tab switches are 0ms; zero cost on initial page load
              void warmSearchIndex(
                searchType === 'school' ? 'schools' : 'coaches'
              );
              void warmSearchIndex(
                searchType === 'school' ? 'coaches' : 'schools'
              );
              if (trimmedQuery && (suggestions.length > 0 || hasResolved)) {
                setIsOpen(true);
              }
            }}
            onKeyDown={handleKeyDown}
            maxLength={100}
            placeholder={
              searchType === 'coach'
                ? 'Enter a coach name...'
                : 'Enter a school name...'
            }
            className="w-full h-11 bg-transparent px-3 text-sm sm:text-base text-white placeholder:text-blue-200/50 focus:outline-none"
          />
          {isLoading && (
            <span
              aria-hidden="true"
              className="mr-2.5 h-4 w-4 shrink-0 rounded-full border-2 border-yellow-400/30 border-t-yellow-400 animate-spin"
            />
          )}
          <button
            id="hero-search-submit"
            type="submit"
            className="inline-flex items-center justify-center h-10 px-5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-sm text-slate-950 font-semibold shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
          >
            Search
          </button>
        </div>
      </form>

      {/* Live 3-result presuggest dropdown */}
      {showDropdown && (
        <div
          id="hero-search-suggestions"
          role="listbox"
          aria-label={
            searchType === 'school'
              ? 'Suggested schools'
              : 'Suggested coaches'
          }
          onMouseLeave={() => setActiveIndex(-1)}
          className="absolute left-0 right-0 top-full mt-2 z-30 overflow-hidden rounded-xl border border-white/15 bg-[#0b1230]/95 backdrop-blur-md shadow-2xl shadow-black/50 text-left"
        >
          {suggestions.length > 0 ? (
            <>
              <div className="divide-y divide-white/10">
                {suggestions.map((item, idx) => {
                  const isActive = idx === activeIndex;
                  const href = getSuggestionHref(item);

                  if (isCoachSuggestion(item)) {
                    const hasRating =
                      typeof item.averageRating === 'number' &&
                      item.averageRating > 0;
                    const fullName = `${item.coachFirstName} ${item.coachLastName}`;
                    return (
                      <Link
                        key={item.coachId}
                        id={`hero-suggestion-${idx}`}
                        role="option"
                        aria-selected={isActive}
                        href={href}
                        prefetch={false}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => setIsOpen(false)}
                        className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors ${
                          isActive ? 'bg-white/10' : 'hover:bg-white/[0.06]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <SchoolLogo
                            src={item.schoolLogo}
                            schoolName={item.schoolName}
                            size="sm"
                            priority
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white truncate">
                              <HighlightMatch text={fullName} query={trimmedQuery} />
                            </p>
                            <p className="text-xs text-blue-200/75 truncate">
                              {item.schoolName} &middot; {item.sportName}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {hasRating && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-yellow-400 tabular-nums">
                              <svg
                                className="h-3.5 w-3.5 fill-yellow-400"
                                viewBox="0 0 24 24"
                                aria-hidden="true"
                              >
                                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                              </svg>
                              {item.averageRating?.toFixed(1)}
                            </span>
                          )}
                          <svg
                            className="h-4 w-4 text-blue-200/50"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="m9 18 6-6-6-6" />
                          </svg>
                        </div>
                      </Link>
                    );
                  }

                  return (
                    <Link
                      key={item.schoolId}
                      id={`hero-suggestion-${idx}`}
                      role="option"
                      aria-selected={isActive}
                      href={href}
                      prefetch={false}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => setIsOpen(false)}
                      className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors ${
                        isActive ? 'bg-white/10' : 'hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <SchoolLogo
                          src={item.logo}
                          schoolName={item.name}
                          size="sm"
                          priority
                        />
                        <span className="text-sm font-semibold text-white truncate">
                          <HighlightMatch text={item.name} query={trimmedQuery} />
                        </span>
                      </div>

                      <svg
                        className="h-4 w-4 text-blue-200/50 shrink-0"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="m9 18 6-6-6-6" />
                      </svg>
                    </Link>
                  );
                })}
              </div>

              {totalMatches > SUGGESTION_LIMIT && (
                <button
                  type="button"
                  onClick={() => navigateToSearch()}
                  className="w-full border-t border-white/10 bg-white/[0.03] px-4 py-2.5 text-center text-xs font-semibold text-yellow-400 hover:bg-white/[0.07] hover:text-yellow-300 transition-colors"
                >
                  See all {totalMatches} {searchType === 'school' ? 'schools' : 'coaches'} for &ldquo;{trimmedQuery}&rdquo; &rarr;
                </button>
              )}
            </>
          ) : (
            <div className="px-4 py-3.5 text-xs sm:text-sm text-blue-200/75 flex flex-wrap items-center justify-between gap-2">
              <span className="truncate">
                No {searchType === 'school' ? 'schools' : 'coaches'} found for &ldquo;{trimmedQuery}&rdquo;
              </span>
              {searchType === 'coach' && (
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleTypeSwitch('school')}
                    className="font-semibold text-blue-200 hover:text-white transition-colors"
                  >
                    Search schools
                  </button>
                  <Link
                    href="/pages/add-coach"
                    prefetch={false}
                    onClick={() => setIsOpen(false)}
                    className="font-semibold text-yellow-400 hover:text-yellow-300 transition-colors"
                  >
                    + Add coach
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
