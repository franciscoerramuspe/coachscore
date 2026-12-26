'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Loader2, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/components/hooks/use-toast';

interface School {
  schoolId: string;
  name: string;
  logo?: string;
}

interface Sport {
  sportId: string;
  name: string;
}

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  coachName: string;
  sportName: string;
  schoolName: string;
  schoolLogo?: string;
  isSubmitting: boolean;
}

const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  coachName,
  sportName,
  schoolName,
  schoolLogo,
  isSubmitting,
}) => (
  <Dialog open={isOpen} onOpenChange={onClose}>
    <DialogContent className="sm:max-w-[440px] bg-[#0d1538] text-white border-white/15">
      <DialogHeader>
        <DialogTitle className="font-display text-xl font-bold text-yellow-400">
          Confirm New Coach
        </DialogTitle>
        <DialogDescription className="text-blue-200/80">
          Double-check these details before adding the coach.
        </DialogDescription>
      </DialogHeader>

      <div className="my-2 rounded-xl border border-white/10 bg-white/[0.04] p-4 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-blue-200/70">Coach</p>
            <p className="font-display text-lg font-semibold text-white">
              {coachName}
            </p>
          </div>
          {schoolLogo && (
            <div className="h-11 w-11 shrink-0 rounded-lg bg-white p-1.5 flex items-center justify-center">
              <Image
                src={schoolLogo}
                alt={`${schoolName} logo`}
                width={32}
                height={32}
                className="max-h-8 w-auto object-contain"
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/10 text-sm">
          <div>
            <p className="text-xs text-blue-200/70">School</p>
            <p className="font-medium text-white">{schoolName}</p>
          </div>
          <div>
            <p className="text-xs text-blue-200/70">Sport</p>
            <p className="font-medium text-white">{sportName}</p>
          </div>
        </div>
      </div>

      <DialogFooter className="gap-2 sm:gap-0">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={isSubmitting}
          className="rounded-lg border-white/15 bg-white/5 text-white hover:bg-white/10 hover:text-white"
        >
          Cancel
        </Button>
        <Button
          type="button"
          onClick={onConfirm}
          disabled={isSubmitting}
          className="rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-semibold"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Adding...
            </>
          ) : (
            'Add Coach'
          )}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);

const AddCoachPage: React.FC = () => {
  const router = useRouter();
  const { toast } = useToast();

  const [coachFirstName, setCoachFirstName] = useState('');
  const [coachLastName, setCoachLastName] = useState('');
  const [schoolQuery, setSchoolQuery] = useState('');
  const [sportQuery, setSportQuery] = useState('');

  const [filteredSchools, setFilteredSchools] = useState<School[]>([]);
  const [filteredSports, setFilteredSports] = useState<Sport[]>([]);
  const [selectedSchool, setSelectedSchool] = useState<School | null>(null);
  const [selectedSport, setSelectedSport] = useState<Sport | null>(null);

  const [isSearchingSchools, setIsSearchingSchools] = useState(false);
  const [isSearchingSports, setIsSearchingSports] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [error, setError] = useState('');
  const [existingCoachId, setExistingCoachId] = useState<string | null>(null);
  const [validationError, setValidationError] = useState('');

  const schoolAbortRef = React.useRef<AbortController | null>(null);
  const sportAbortRef = React.useRef<AbortController | null>(null);
  const schoolCacheRef = React.useRef<Map<string, School[]>>(new Map());
  const sportCacheRef = React.useRef<Map<string, Sport[]>>(new Map());

  const searchSchools = useCallback(async (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) {
      schoolAbortRef.current?.abort();
      setFilteredSchools([]);
      setIsSearchingSchools(false);
      return;
    }

    const cacheKey = trimmed.toLowerCase();
    const cached = schoolCacheRef.current.get(cacheKey);
    if (cached) {
      setFilteredSchools(cached);
      setIsSearchingSchools(false);
      return;
    }

    schoolAbortRef.current?.abort();
    const controller = new AbortController();
    schoolAbortRef.current = controller;

    setIsSearchingSchools(true);
    try {
      const response = await fetch(
        `/api/schools/search?q=${encodeURIComponent(trimmed)}&limit=6`,
        { signal: controller.signal }
      );
      if (!response.ok) {
        throw new Error('Failed to fetch schools');
      }
      const data = await response.json();
      if (controller.signal.aborted) return;
      const list = Array.isArray(data.schools) ? data.schools : [];
      if (schoolCacheRef.current.size > 40) schoolCacheRef.current.clear();
      schoolCacheRef.current.set(cacheKey, list);
      setFilteredSchools(list);
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      console.error('Error fetching schools:', err);
      setError('Could not load school suggestions. Please try again.');
    } finally {
      if (!controller.signal.aborted) {
        setIsSearchingSchools(false);
      }
    }
  }, []);

  const searchSports = useCallback(async (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) {
      sportAbortRef.current?.abort();
      setFilteredSports([]);
      setIsSearchingSports(false);
      return;
    }

    const cacheKey = trimmed.toLowerCase();
    const cached = sportCacheRef.current.get(cacheKey);
    if (cached) {
      setFilteredSports(cached);
      setIsSearchingSports(false);
      return;
    }

    sportAbortRef.current?.abort();
    const controller = new AbortController();
    sportAbortRef.current = controller;

    setIsSearchingSports(true);
    try {
      const response = await fetch(
        `/api/sports/search?q=${encodeURIComponent(trimmed)}&limit=6`,
        { signal: controller.signal }
      );
      if (!response.ok) {
        throw new Error('Failed to fetch sports');
      }
      const data = await response.json();
      if (controller.signal.aborted) return;
      const list = Array.isArray(data.sports) ? data.sports : [];
      if (sportCacheRef.current.size > 40) sportCacheRef.current.clear();
      sportCacheRef.current.set(cacheKey, list);
      setFilteredSports(list);
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      console.error('Error fetching sports:', err);
      setError('Could not load sport suggestions. Please try again.');
    } finally {
      if (!controller.signal.aborted) {
        setIsSearchingSports(false);
      }
    }
  }, []);

  useEffect(() => {
    if (selectedSchool) return;
    const timer = setTimeout(() => {
      void searchSchools(schoolQuery);
    }, 140);
    return () => clearTimeout(timer);
  }, [schoolQuery, selectedSchool, searchSchools]);

  useEffect(() => {
    if (selectedSport) return;
    const timer = setTimeout(() => {
      void searchSports(sportQuery);
    }, 140);
    return () => clearTimeout(timer);
  }, [sportQuery, selectedSport, searchSports]);

  useEffect(() => {
    return () => {
      schoolAbortRef.current?.abort();
      sportAbortRef.current?.abort();
    };
  }, []);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setExistingCoachId(null);
    setValidationError('');

    if (!coachFirstName.trim() || !coachLastName.trim()) {
      setValidationError('Please enter both first and last name.');
      return;
    }
    if (!selectedSchool) {
      setValidationError('Please select a school from the dropdown.');
      return;
    }
    if (!selectedSport) {
      setValidationError('Please select a sport from the dropdown.');
      return;
    }

    setIsModalOpen(true);
  };

  const confirmAddCoach = async () => {
    if (!selectedSchool || !selectedSport) return;
    setIsSubmitting(true);
    setError('');
    setExistingCoachId(null);

    try {
      const response = await fetch('/api/coaches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          coachFirstName: coachFirstName.trim(),
          coachLastName: coachLastName.trim(),
          school: selectedSchool.schoolId,
          sport: selectedSport.sportId,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (response.status === 409 && data.coachId) {
          setExistingCoachId(data.coachId);
        }
        throw new Error(data.error || 'Failed to add coach');
      }

      setIsModalOpen(false);
      toast({
        title: 'Coach added',
        description: `${coachFirstName.trim()} ${coachLastName.trim()} has been added.`,
      });
      router.push(`/pages/coach/${data.coachId}`);
    } catch (err) {
      setIsModalOpen(false);
      setError(
        err instanceof Error
          ? err.message
          : 'An error occurred while adding the coach.'
      );
      setIsSubmitting(false);
    }
  };

  return (
    <main className="flex-1 py-10 sm:py-14">
      <div className="container mx-auto max-w-xl space-y-6">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-yellow-400">
            Add a Coach
          </h1>
          <p className="text-sm text-blue-200/80">
            Add a missing coach so athletes can rate and review them.
          </p>
        </div>

        <div className="glass-panel p-6 sm:p-8">
          {error && (
            <Alert
              variant="destructive"
              className="mb-6 border-rose-400/35 bg-rose-950/60 text-rose-100"
            >
              <AlertTitle className="text-rose-200">Unable to add coach</AlertTitle>
              <AlertDescription className="space-y-2 text-rose-100/90">
                <p>{error}</p>
                {existingCoachId && (
                  <Link
                    href={`/pages/coach/${existingCoachId}`}
                    className="inline-block font-semibold text-yellow-400 underline underline-offset-4"
                  >
                    View existing profile &rarr;
                  </Link>
                )}
              </AlertDescription>
            </Alert>
          )}

          {validationError && (
            <Alert
              variant="destructive"
              className="mb-6 border-rose-400/35 bg-rose-950/60 text-rose-100"
            >
              <AlertTitle className="text-rose-200">Missing information</AlertTitle>
              <AlertDescription className="text-rose-100/90">
                {validationError}
              </AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="coachFirstName" className="text-blue-100 text-sm">
                  First Name
                </Label>
                <Input
                  type="text"
                  id="coachFirstName"
                  maxLength={60}
                  value={coachFirstName}
                  onChange={(e) => setCoachFirstName(e.target.value)}
                  className="h-11 rounded-lg border-white/15 bg-[#090f29]/75 text-white placeholder:text-blue-200/45 focus-visible:ring-yellow-400/60"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="coachLastName" className="text-blue-100 text-sm">
                  Last Name
                </Label>
                <Input
                  type="text"
                  id="coachLastName"
                  maxLength={60}
                  value={coachLastName}
                  onChange={(e) => setCoachLastName(e.target.value)}
                  className="h-11 rounded-lg border-white/15 bg-[#090f29]/75 text-white placeholder:text-blue-200/45 focus-visible:ring-yellow-400/60"
                  required
                />
              </div>
            </div>

            {/* School autocomplete */}
            <div className="space-y-1.5">
              <Label htmlFor="school" className="text-blue-100 text-sm">
                School
              </Label>
              {selectedSchool ? (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-yellow-400/45 bg-white/[0.04] px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {selectedSchool.logo && (
                      <div className="h-6 w-6 rounded bg-white p-0.5 flex items-center justify-center shrink-0">
                        <Image
                          src={selectedSchool.logo}
                          alt={`${selectedSchool.name} logo`}
                          width={20}
                          height={20}
                          className="max-h-5 w-auto object-contain"
                        />
                      </div>
                    )}
                    <span className="text-sm font-medium text-white truncate">
                      {selectedSchool.name}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label="Clear selected school"
                    onClick={() => {
                      setSelectedSchool(null);
                      setSchoolQuery('');
                      setFilteredSchools([]);
                    }}
                    className="rounded p-1 text-blue-200/70 hover:text-white hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <Input
                    type="text"
                    id="school"
                    value={schoolQuery}
                    onChange={(e) => setSchoolQuery(e.target.value)}
                    placeholder="Search for a school..."
                    className="h-11 rounded-lg border-white/15 bg-[#090f29]/75 text-white placeholder:text-blue-200/45 pr-10 focus-visible:ring-yellow-400/60"
                    autoComplete="off"
                  />
                  {isSearchingSchools && (
                    <Loader2 className="absolute right-3 top-3.5 h-4 w-4 animate-spin text-yellow-400" />
                  )}
                  {filteredSchools.length > 0 && (
                    <div className="absolute z-20 w-full mt-1 rounded-lg border border-white/15 bg-[#0d1538] shadow-xl max-h-60 overflow-auto py-1">
                      {filteredSchools.map((school) => (
                        <button
                          type="button"
                          key={school.schoolId}
                          className="w-full px-3.5 py-2.5 text-left text-sm text-white hover:bg-white/10 flex items-center justify-between gap-3 transition-colors"
                          onClick={() => {
                            setSelectedSchool(school);
                            setFilteredSchools([]);
                            setValidationError('');
                          }}
                        >
                          <span className="truncate">{school.name}</span>
                          {school.logo && (
                            <div className="h-6 w-6 rounded bg-white p-0.5 flex items-center justify-center shrink-0">
                              <Image
                                src={school.logo}
                                alt={`${school.name} logo`}
                                width={20}
                                height={20}
                                className="max-h-5 w-auto object-contain"
                              />
                            </div>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Sport autocomplete */}
            <div className="space-y-1.5">
              <Label htmlFor="sport" className="text-blue-100 text-sm">
                Sport
              </Label>
              {selectedSport ? (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-yellow-400/45 bg-white/[0.04] px-3.5 py-2.5">
                  <span className="text-sm font-medium text-white truncate">
                    {selectedSport.name}
                  </span>
                  <button
                    type="button"
                    aria-label="Clear selected sport"
                    onClick={() => {
                      setSelectedSport(null);
                      setSportQuery('');
                      setFilteredSports([]);
                    }}
                    className="rounded p-1 text-blue-200/70 hover:text-white hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <Input
                    type="text"
                    id="sport"
                    value={sportQuery}
                    onChange={(e) => setSportQuery(e.target.value)}
                    placeholder="Search for a sport..."
                    className="h-11 rounded-lg border-white/15 bg-[#090f29]/75 text-white placeholder:text-blue-200/45 pr-10 focus-visible:ring-yellow-400/60"
                    autoComplete="off"
                  />
                  {isSearchingSports && (
                    <Loader2 className="absolute right-3 top-3.5 h-4 w-4 animate-spin text-yellow-400" />
                  )}
                  {filteredSports.length > 0 && (
                    <div className="absolute z-20 w-full mt-1 rounded-lg border border-white/15 bg-[#0d1538] shadow-xl max-h-60 overflow-auto py-1">
                      {filteredSports.map((sport) => (
                        <button
                          type="button"
                          key={sport.sportId}
                          className="w-full px-3.5 py-2.5 text-left text-sm text-white hover:bg-white/10 transition-colors"
                          onClick={() => {
                            setSelectedSport(sport);
                            setFilteredSports([]);
                            setValidationError('');
                          }}
                        >
                          {sport.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <Button
              type="submit"
              id="add-coach-submit"
              disabled={isSubmitting}
              className="w-full h-11 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-semibold"
            >
              Add Coach
            </Button>
          </form>
        </div>
      </div>

      <ConfirmationModal
        isOpen={isModalOpen}
        onClose={() => !isSubmitting && setIsModalOpen(false)}
        onConfirm={confirmAddCoach}
        coachName={`${coachFirstName.trim()} ${coachLastName.trim()}`}
        sportName={selectedSport?.name || ''}
        schoolName={selectedSchool?.name || ''}
        schoolLogo={selectedSchool?.logo}
        isSubmitting={isSubmitting}
      />
    </main>
  );
};

export default AddCoachPage;