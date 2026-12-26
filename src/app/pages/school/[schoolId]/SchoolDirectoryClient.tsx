'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { ArrowLeft, ChevronRight, Loader2, Search, Star } from 'lucide-react';
import { SchoolLogo } from '@/components/SchoolLogo';
import { ShareButton } from '@/components/ShareButton';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface SchoolDirectoryCoach {
  coachId: string;
  coachFirstName: string;
  coachLastName: string;
  sportName: string;
  averageRating?: number;
  reviewCount?: number;
}

export interface SchoolDirectorySchool {
  schoolId: string;
  name: string;
  logo?: string;
}

interface SchoolDirectoryClientProps {
  schoolId: string;
  initialSchool: SchoolDirectorySchool | null;
  initialCoaches: SchoolDirectoryCoach[];
  initialLoaded: boolean;
}

export default function SchoolDirectoryClient({
  schoolId,
  initialSchool,
  initialCoaches,
  initialLoaded,
}: SchoolDirectoryClientProps) {
  const [school, setSchool] = useState<SchoolDirectorySchool | null>(
    initialSchool
  );
  const [coaches, setCoaches] = useState<SchoolDirectoryCoach[]>(
    initialCoaches
  );
  const [selectedSport, setSelectedSport] = useState<string>('All');
  const [nameFilter, setNameFilter] = useState('');
  const [isLoading, setIsLoading] = useState(!initialLoaded);
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialLoaded || !schoolId) return;
    const controller = new AbortController();

    const fetchSchoolData = async () => {
      try {
        const res = await fetch(
          `/api/schools/${encodeURIComponent(schoolId)}/coaches`,
          { signal: controller.signal }
        );
        if (res.status === 404) {
          setSchool(null);
          return;
        }
        if (!res.ok) {
          throw new Error('Failed to load school directory');
        }
        const data = await res.json();
        setSchool(data.school ?? null);
        setCoaches(Array.isArray(data.coaches) ? data.coaches : []);
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        console.error('Error fetching school data:', err);
        setError('Unable to load school information right now.');
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    void fetchSchoolData();
    return () => controller.abort();
  }, [schoolId, initialLoaded]);

  const sports = useMemo(() => {
    const unique = Array.from(new Set(coaches.map((c) => c.sportName))).sort();
    return ['All', ...unique];
  }, [coaches]);

  const filteredCoaches = useMemo(() => {
    const q = nameFilter.trim().toLowerCase();
    return coaches.filter((coach) => {
      const matchesSport =
        selectedSport === 'All' || coach.sportName === selectedSport;
      const matchesQuery =
        !q ||
        `${coach.coachFirstName} ${coach.coachLastName}`
          .toLowerCase()
          .includes(q) ||
        coach.sportName.toLowerCase().includes(q);
      return matchesSport && matchesQuery;
    });
  }, [coaches, selectedSport, nameFilter]);

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-yellow-400" />
      </div>
    );
  }

  if (error || !school) {
    return (
      <main className="flex-1 py-16 px-4">
        <div className="max-w-lg mx-auto glass-panel p-8 text-center space-y-4">
          <p className="font-display text-lg font-bold text-white">
            {error || 'School not found'}
          </p>
          <Button
            asChild
            variant="outline"
            className="rounded-lg border-white/15 bg-white/5 text-white hover:bg-white/10"
          >
            <Link href="/pages/search?type=school" prefetch={false}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Search
            </Link>
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 py-10 sm:py-14">
      <div className="container mx-auto max-w-5xl space-y-8">
        <Link
          href="/schools"
          prefetch={false}
          className="inline-flex items-center gap-1.5 text-sm text-blue-200/80 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          All Schools
        </Link>

        <section className="glass-panel p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <SchoolLogo
              src={school.logo}
              schoolName={school.name}
              size="lg"
              priority
            />
            <div className="space-y-1">
              <h1 className="font-display text-2xl sm:text-4xl font-bold text-yellow-400">
                {school.name}
              </h1>
              <p className="text-sm text-blue-200/80 tabular-nums">
                {coaches.length} {coaches.length === 1 ? 'coach' : 'coaches'}
                {sports.length > 1
                  ? ` · ${sports.length - 1} ${sports.length - 1 === 1 ? 'sport' : 'sports'}`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <ShareButton
              title={`${school.name} Coaches — Coach Score`}
              text={`Check out anonymous student-athlete coach reviews for ${school.name} on Coach Score.`}
              path={`/pages/school/${school.schoolId}`}
              className="h-10"
            />
            <Button
              asChild
              size="sm"
              className="rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-semibold px-4 h-10"
            >
              <Link href="/pages/add-coach" prefetch={false}>
                + Add a Coach
              </Link>
            </Button>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative w-full md:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-blue-200/55" />
              <input
                id="school-coach-filter"
                type="text"
                value={nameFilter}
                onChange={(e) => setNameFilter(e.target.value)}
                placeholder="Filter by name or sport..."
                className="w-full h-10 rounded-lg border border-white/15 bg-[#090f29]/75 pl-9 pr-3 text-sm text-white placeholder:text-blue-200/50 focus:outline-none focus:border-yellow-400/60"
              />
            </div>

            {sports.length > 1 && (
              <div
                className="flex flex-wrap gap-1.5"
                role="group"
                aria-label="Filter by sport"
              >
                {sports.map((sport) => (
                  <button
                    key={sport}
                    type="button"
                    onClick={() => setSelectedSport(sport)}
                    className={cn(
                      'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                      selectedSport === sport
                        ? 'bg-yellow-400 text-slate-950 font-semibold'
                        : 'bg-white/[0.06] text-blue-100 hover:bg-white/10'
                    )}
                  >
                    {sport}
                  </button>
                ))}
              </div>
            )}
          </div>

          {filteredCoaches.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredCoaches.map((coach) => {
                const hasRating =
                  typeof coach.averageRating === 'number' &&
                  coach.averageRating > 0;
                return (
                  <Link
                    key={coach.coachId}
                    href={`/pages/coach/${coach.coachId}`}
                    className="group flex flex-col justify-between glass-panel glass-panel-hover p-5"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="font-display text-base font-semibold text-white group-hover:text-yellow-400 transition-colors">
                          {coach.coachFirstName} {coach.coachLastName}
                        </h2>
                        {hasRating && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-yellow-400 tabular-nums shrink-0 pt-0.5">
                            <Star className="h-3.5 w-3.5 fill-yellow-400" />
                            {coach.averageRating?.toFixed(1)}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-blue-200/75">
                        {coach.sportName}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                      <span className="text-blue-200/65 tabular-nums">
                        {coach.reviewCount ?? 0}{' '}
                        {(coach.reviewCount ?? 0) === 1 ? 'review' : 'reviews'}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-yellow-400 font-medium">
                        View
                        <ChevronRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="glass-panel p-8 text-center text-sm text-blue-200/75">
              No coaches match your filter.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
