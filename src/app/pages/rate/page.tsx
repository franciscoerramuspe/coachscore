'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@clerk/nextjs';
import { Loader2, Search, X } from 'lucide-react';
import StarRating from '@/components/StarRating/page';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  invalidateClientCoachIndex,
  searchCoachesAsync,
  searchCoachesSync,
  warmSearchIndex,
  type CoachSearchItem,
} from '@/lib/client-search';

type Coach = CoachSearchItem;

const MAX_COMMENT_LENGTH = 1200;
const FALLBACK_DEBOUNCE_MS = 60;

const RatePage: React.FC = () => {
  const { toast } = useToast();
  const router = useRouter();
  const { userId } = useAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Coach[]>([]);
  const [selectedCoach, setSelectedCoach] = useState<Coach | null>(null);
  const [alreadyReviewed, setAlreadyReviewed] = useState(false);
  const [checkingExisting, setCheckingExisting] = useState(false);

  const [sportKnowledgeRating, setSportKnowledgeRating] = useState(4);
  const [managementSkillsRating, setManagementSkillsRating] = useState(4);
  const [likabilityRating, setLikabilityRating] = useState(4);
  const [comment, setComment] = useState('');

  const [isSearching, setIsSearching] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [submitError, setSubmitError] = useState('');

  const searchAbortRef = useRef<AbortController | null>(null);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelSearch = useCallback(() => {
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
      searchTimerRef.current = null;
    }
    searchAbortRef.current?.abort();
    searchAbortRef.current = null;
  }, []);

  const handleSearchChange = useCallback(
    (nextQuery: string) => {
      setSearchQuery(nextQuery);
      const trimmed = nextQuery.trim();
      if (!trimmed) {
        cancelSearch();
        setSearchResults([]);
        setSearchError('');
        setIsSearching(false);
        return;
      }

      // 0ms synchronous instant lookup when coach index or query/prefix cache hits
      const sync = searchCoachesSync(trimmed, 8, 0);
      if (sync) {
        cancelSearch();
        setSearchResults(sync.items);
        setSearchError('');
        setIsSearching(false);
        return;
      }

      cancelSearch();
      const controller = new AbortController();
      searchAbortRef.current = controller;
      setIsSearching(true);
      setSearchError('');

      searchTimerRef.current = setTimeout(() => {
        searchTimerRef.current = null;
        searchCoachesAsync(trimmed, 8, 0, controller.signal)
          .then((res) => {
            if (controller.signal.aborted) return;
            setSearchResults(res.items);
          })
          .catch((err) => {
            if ((err as { name?: string })?.name === 'AbortError') return;
            console.error('Error fetching coaches:', err);
            setSearchError('Failed to search coaches. Please try again.');
          })
          .finally(() => {
            if (!controller.signal.aborted) {
              setIsSearching(false);
            }
          });
      }, FALLBACK_DEBOUNCE_MS);
    },
    [cancelSearch]
  );

  // Warm coach search index on mount so typing in Rate a Coach is 0ms instant
  useEffect(() => {
    void warmSearchIndex('coaches');
    return () => cancelSearch();
  }, [cancelSearch]);

  const selectCoach = async (coach: Coach) => {
    setSelectedCoach(coach);
    setSubmitError('');
    setAlreadyReviewed(false);

    if (!userId) return;
    setCheckingExisting(true);
    try {
      const res = await fetch(
        `/api/reviews?coachId=${encodeURIComponent(coach.coachId)}`
      );
      if (res.ok) {
        const data = await res.json();
        setAlreadyReviewed(Boolean(data.hasReviewed));
      }
    } catch {
      // Server also enforces uniqueness on POST
    } finally {
      setCheckingExisting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (!userId) {
      setSubmitError('You must be signed in to submit a review.');
      return;
    }
    if (!selectedCoach) {
      setSubmitError('Please select a coach first.');
      return;
    }

    const trimmedComment = comment.trim();
    if (!trimmedComment) {
      setSubmitError('Please write a comment for your review.');
      return;
    }
    if (trimmedComment.length > MAX_COMMENT_LENGTH) {
      setSubmitError(
        `Your review must be ${MAX_COMMENT_LENGTH} characters or fewer.`
      );
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          coachId: selectedCoach.coachId,
          sportKnowledgeRating,
          managementSkillsRating,
          likabilityRating,
          comment: trimmedComment,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (response.status === 409) {
          setAlreadyReviewed(true);
        }
        throw new Error(data.error || 'Error submitting review');
      }

      invalidateClientCoachIndex();
      toast({
        title: 'Review submitted',
        description: `Your anonymous review for ${selectedCoach.coachFirstName} ${selectedCoach.coachLastName} is live.`,
      });
      router.push(`/pages/coach/${selectedCoach.coachId}`);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to submit review. Please try again.';
      setSubmitError(message);
      toast({
        title: 'Unable to submit review',
        description: message,
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const previewOverall =
    (sportKnowledgeRating + managementSkillsRating + likabilityRating) / 3;

  return (
    <main className="flex-1 py-10 sm:py-14">
      <div className="container mx-auto max-w-2xl space-y-6">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-yellow-400">
            Rate a Coach
          </h1>
          <p className="text-sm text-blue-200/80">
            All published reviews are completely anonymous.
          </p>
        </div>

        <section className="glass-panel p-6 sm:p-8 space-y-6">
          {/* Coach selector */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="rate-coach-search"
                className="text-sm font-semibold text-white"
              >
                Coach
              </label>
              <Link
                href="/pages/add-coach"
                className="text-xs font-medium text-yellow-400 hover:text-yellow-300"
              >
                + Add missing coach
              </Link>
            </div>

            {selectedCoach ? (
              <div className="flex items-center justify-between gap-4 rounded-xl border border-yellow-400/40 bg-white/[0.04] px-4 py-3">
                <div>
                  <p className="font-display font-semibold text-white">
                    {selectedCoach.coachFirstName} {selectedCoach.coachLastName}
                  </p>
                  <p className="text-xs text-blue-200/75">
                    {selectedCoach.schoolName} &middot; {selectedCoach.sportName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCoach(null);
                    setAlreadyReviewed(false);
                    setSubmitError('');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-blue-200 hover:text-white hover:bg-white/10 transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                  Change
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-blue-200/55" />
                  <input
                    id="rate-coach-search"
                    type="text"
                    value={searchQuery}
                    maxLength={100}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    placeholder="Search for a coach..."
                    className="w-full h-11 rounded-xl border border-white/15 bg-[#090f29]/75 pl-10 pr-10 text-sm text-white placeholder:text-blue-200/50 focus:outline-none focus:border-yellow-400/60"
                  />
                  {isSearching && (
                    <Loader2 className="absolute right-3.5 top-3.5 h-4 w-4 animate-spin text-yellow-400" />
                  )}
                </div>

                {searchError && (
                  <p role="alert" className="text-sm text-rose-300">
                    {searchError}
                  </p>
                )}

                {searchResults.length > 0 && (
                  <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-[#090f29]/75 max-h-64 overflow-y-auto scrollbar-thin">
                    {searchResults.map((coach) => (
                      <button
                        type="button"
                        key={coach.coachId}
                        onClick={() => selectCoach(coach)}
                        className="w-full text-left px-4 py-3 hover:bg-white/[0.06] transition-colors flex items-center justify-between gap-3"
                      >
                        <div>
                          <p className="font-medium text-sm text-white">
                            {coach.coachFirstName} {coach.coachLastName}
                          </p>
                          <p className="text-xs text-blue-200/70">
                            {coach.schoolName} &middot; {coach.sportName}
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-yellow-400">
                          Select
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {!isSearching &&
                  searchQuery.trim().length > 0 &&
                  searchResults.length === 0 &&
                  !searchError && (
                    <p className="text-sm text-blue-200/75">
                      No coaches found.{' '}
                      <Link
                        href="/pages/add-coach"
                        className="text-yellow-400 hover:text-yellow-300 underline underline-offset-4"
                      >
                        Add a new coach
                      </Link>
                    </p>
                  )}
              </div>
            )}
          </div>

          {/* Rating form */}
          {selectedCoach && (
            <div className="pt-5 border-t border-white/10">
              {checkingExisting ? (
                <div className="py-6 flex justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-yellow-400" />
                </div>
              ) : alreadyReviewed ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.04] p-4">
                  <p className="text-sm text-blue-100">
                    You&apos;ve already reviewed this coach.
                  </p>
                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="rounded-lg border-white/15 bg-white/5 text-yellow-400 hover:bg-white/10 shrink-0"
                  >
                    <Link href="/pages/my-reviews">Edit in My Reviews</Link>
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span className="text-sm font-medium text-blue-100">
                        Sport Knowledge
                      </span>
                      <StarRating
                        label="Sport Knowledge"
                        rating={sportKnowledgeRating}
                        onRatingChange={setSportKnowledgeRating}
                        showLabel
                      />
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span className="text-sm font-medium text-blue-100">
                        Management Skills
                      </span>
                      <StarRating
                        label="Management Skills"
                        rating={managementSkillsRating}
                        onRatingChange={setManagementSkillsRating}
                        showLabel
                      />
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span className="text-sm font-medium text-blue-100">
                        Likability / Personality
                      </span>
                      <StarRating
                        label="Likability and Personality"
                        rating={likabilityRating}
                        onRatingChange={setLikabilityRating}
                        showLabel
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="rate-comment"
                        className="text-sm font-medium text-blue-100"
                      >
                        Comment
                      </label>
                      <span
                        className={cn(
                          'text-xs tabular-nums',
                          comment.length > MAX_COMMENT_LENGTH - 100
                            ? 'text-yellow-400'
                            : 'text-blue-200/60'
                        )}
                      >
                        {comment.length}/{MAX_COMMENT_LENGTH}
                      </span>
                    </div>
                    <Textarea
                      id="rate-comment"
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      rows={5}
                      maxLength={MAX_COMMENT_LENGTH}
                      placeholder="What should other athletes know about playing for this coach?"
                      className="rounded-xl border-white/15 bg-[#090f29]/75 text-white placeholder:text-blue-200/45 focus-visible:ring-yellow-400/60 text-sm"
                      required
                    />
                  </div>

                  {submitError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-rose-400/35 bg-rose-950/55 px-4 py-3 text-sm text-rose-200"
                    >
                      {submitError}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-4 pt-1">
                    <span className="text-xs text-blue-200/75 tabular-nums">
                      Overall:{' '}
                      <strong className="text-yellow-400 text-sm">
                        {previewOverall.toFixed(1)} / 5.0
                      </strong>
                    </span>
                    <Button
                      type="submit"
                      id="rate-submit"
                      disabled={isSubmitting}
                      className="h-10 px-6 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-semibold"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Submitting...
                        </>
                      ) : (
                        'Submit Review'
                      )}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  );
};

export default RatePage;