'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';

export const HomeSearchBar: React.FC = () => {
  const router = useRouter();
  const [searchType, setSearchType] = useState<'coach' | 'school'>('coach');
  const [query, setQuery] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    const params = new URLSearchParams();
    params.set('type', searchType);
    if (trimmed) {
      params.set('q', trimmed);
    }
    router.push(`/pages/search?${params.toString()}`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-xl mx-auto"
      role="search"
      aria-label="Search college coaches or schools"
    >
      <div className="flex items-center justify-center gap-6 mb-3 text-sm">
        <button
          type="button"
          id="hero-type-coach"
          aria-pressed={searchType === 'coach'}
          onClick={() => setSearchType('coach')}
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
          onClick={() => setSearchType('school')}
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
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          maxLength={100}
          placeholder={
            searchType === 'coach'
              ? 'Enter a coach name...'
              : 'Enter a school name...'
          }
          className="w-full h-11 bg-transparent px-3 text-sm sm:text-base text-white placeholder:text-blue-200/50 focus:outline-none"
        />
        <button
          id="hero-search-submit"
          type="submit"
          className="inline-flex items-center justify-center h-10 px-5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-sm text-slate-950 font-semibold shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
        >
          Search
        </button>
      </div>
    </form>
  );
};
