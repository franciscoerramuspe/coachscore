'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useAuth } from '@clerk/nextjs';
import { ArrowLeft, Loader2, ThumbsDown, ThumbsUp } from 'lucide-react';
import { SchoolLogo } from '@/components/SchoolLogo';
import { ShareButton } from '@/components/ShareButton';
import StarRating from '@/components/StarRating/page';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/components/hooks/use-toast';
import { cn } from '@/lib/utils';

export interface Review {
  reviewId: string;
  sportKnowledgeRating: number;
  managementSkillsRating: number;
  likabilityRating: number;
  overallRating: number;
  comment: string;
  createdAt: string;
  likes: number;
  dislikes: number;
  userVote?: 'like' | 'dislike' | null;
}

export interface Coach {
  coachId: string;
  coachFirstName: string;
  coachLastName: string;
  schoolId: string;
  schoolName: string;
  schoolLogo?: string;
  sportId: string;
  sportName: string;
  hasReviewed?: boolean;
  ratings: Review[];
}

interface CoachDetailClientProps {
  coachId: string;
  initialCoach: Coach | null;
  initialLoaded: boolean;
}

type SortOption = 'recent' | 'helpful' | 'highest' | 'lowest';

const MAX_COMMENT_LENGTH = 1200;

function formatDate(dateString: string) {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function CoachDetailClient({
  coachId,
  initialCoach,
  initialLoaded,
}: CoachDetailClientProps) {
  const { userId, isLoaded } = useAuth();
  const { toast } = useToast();

  const [coach, setCoach] = useState<Coach | null>(initialCoach);
  const [isLoading, setIsLoading] = useState(!initialLoaded);
  const [error, setError] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('recent');

  const [sportKnowledgeRating, setSportKnowledgeRating] = useState(4);
  const [managementSkillsRating, setManagementSkillsRating] = useState(4);
  const [likabilityRating, setLikabilityRating] = useState(4);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [votingReviewId, setVotingReviewId] = useState<string | null>(null);

  const fetchCoachDetails = useCallback(async () => {
    if (!coachId) return;
    try {
      const response = await fetch(
        `/api/coaches/${encodeURIComponent(coachId)}`
      );
      if (response.status === 404) {
        setCoach(null);
        return;
      }
      if (!response.ok) {
        throw new Error(`Failed to fetch coach details (${response.status})`);
      }
      const data: Coach = await response.json();
      setCoach({
        ...data,
        ratings: Array.isArray(data.ratings) ? data.ratings : [],
      });
    } catch (err) {
      console.error('Error fetching coach details:', err);
      setError('Unable to load coach details right now.');
    } finally {
      setIsLoading(false);
    }
  }, [coachId]);

  useEffect(() => {
    if (!coachId) return;
    // Skip redundant public fetch when SSR already supplied the coach; only hydrate user votes/hasReviewed when signed in
    if (initialLoaded && (!isLoaded || !userId)) return;

    const controller = new AbortController();

    const loadCoach = async () => {
      try {
        const response = await fetch(
          `/api/coaches/${encodeURIComponent(coachId)}`,
          { signal: controller.signal }
        );
        if (controller.signal.aborted) return;
        if (response.status === 404) {
          setCoach(null);
          return;
        }
        if (!response.ok) {
          throw new Error(`Failed to fetch coach details (${response.status})`);
        }
        const data: Coach = await response.json();
        if (controller.signal.aborted) return;
        setCoach({
          ...data,
          ratings: Array.isArray(data.ratings) ? data.ratings : [],
        });
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        if (!initialLoaded) {
          console.error('Error fetching coach details:', err);
          setError('Unable to load coach details right now.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    void loadCoach();
    return () => controller.abort();
  }, [coachId, userId, isLoaded, initialLoaded]);

  const stats = useMemo(() => {
    const reviews = coach?.ratings ?? [];
    const count = reviews.length;
    if (count === 0) {
      return {
        count: 0,
        overall: 0,
        sportKnowledge: 0,
        managementSkills: 0,
        likability: 0,
      };
    }

    const totals = reviews.reduce(
      (acc, r) => ({
        overall: acc.overall + r.overallRating,
        sportKnowledge: acc.sportKnowledge + r.sportKnowledgeRating,
        managementSkills: acc.managementSkills + r.managementSkillsRating,
        likability: acc.likability + r.likabilityRating,
      }),
      { overall: 0, sportKnowledge: 0, managementSkills: 0, likability: 0 }
    );

    return {
      count,
      overall: totals.overall / count,
      sportKnowledge: totals.sportKnowledge / count,
      managementSkills: totals.managementSkills / count,
      likability: totals.likability / count,
    };
  }, [coach]);

  const sortedReviews = useMemo(() => {
    const list = [...(coach?.ratings ?? [])];
    switch (sortBy) {
      case 'helpful':
        return list.sort(
          (a, b) => b.likes - b.dislikes - (a.likes - a.dislikes)
        );
      case 'highest':
        return list.sort((a, b) => b.overallRating - a.overallRating);
      case 'lowest':
        return list.sort((a, b) => a.overallRating - b.overallRating);
      case 'recent':
      default:
        return list.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
    }
  }, [coach, sortBy]);

  const previewOverall =
    (sportKnowledgeRating + managementSkillsRating + likabilityRating) / 3;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (!userId) {
      setSubmitError('Please sign in to submit a review.');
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
          coachId,
          sportKnowledgeRating,
          managementSkillsRating,
          likabilityRating,
          comment: trimmedComment,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || 'Unable to submit review');
      }

      setSportKnowledgeRating(4);
      setManagementSkillsRating(4);
      setLikabilityRating(4);
      setComment('');

      toast({
        title: 'Review submitted',
        description: 'Your anonymous review has been posted.',
      });

      await fetchCoachDetails();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'An error occurred while submitting your review.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVote = async (reviewId: string, action: 'like' | 'dislike') => {
    if (!userId) {
      toast({
        title: 'Sign in required',
        description: 'Please sign in to vote on reviews.',
        variant: 'destructive',
      });
      return;
    }

    setVotingReviewId(reviewId);

    try {
      const response = await fetch(
        `/api/reviews/${encodeURIComponent(reviewId)}/vote`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || 'Failed to record vote');
      }

      setCoach((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          ratings: prev.ratings.map((review) =>
            review.reviewId === reviewId
              ? {
                  ...review,
                  likes: data.likes,
                  dislikes: data.dislikes,
                  userVote: data.userVote,
                }
              : review
          ),
        };
      });
    } catch (err) {
      toast({
        title: 'Could not update vote',
        description:
          err instanceof Error ? err.message : 'Please try again shortly.',
        variant: 'destructive',
      });
    } finally {
      setVotingReviewId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-yellow-400" />
      </div>
    );
  }

  if (error || !coach) {
    return (
      <main className="flex-1 py-16 px-4">
        <div className="max-w-lg mx-auto glass-panel p-8 text-center space-y-4">
          <p className="font-display text-lg font-bold text-white">
            {error || 'Coach not found'}
          </p>
          <Button
            asChild
            variant="outline"
            className="rounded-lg border-white/15 bg-white/5 text-white hover:bg-white/10"
          >
            <Link href="/pages/search" prefetch={false}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Search
            </Link>
          </Button>
        </div>
      </main>
    );
  }

  const categoryBreakdown = [
    { label: 'Sport Knowledge', value: stats.sportKnowledge },
    { label: 'Management Skills', value: stats.managementSkills },
    { label: 'Likability', value: stats.likability },
  ];

  return (
    <main className="flex-1 py-10 sm:py-14">
      <div className="container mx-auto max-w-4xl space-y-8">
        {/* Breadcrumb + Share */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-2 text-sm text-blue-200/75"
          >
            <Link
              href="/schools"
              prefetch={false}
              className="inline-flex items-center gap-1 hover:text-white transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Schools
            </Link>
            <span aria-hidden="true">/</span>
            <Link
              href={`/pages/school/${coach.schoolId}`}
              className="hover:text-white transition-colors"
            >
              {coach.schoolName}
            </Link>
          </nav>

          <ShareButton
            title={`${coach.coachFirstName} ${coach.coachLastName} — Coach Score`}
            text={
              stats.count > 0
                ? `${coach.coachFirstName} ${coach.coachLastName} (${coach.schoolName} ${coach.sportName}) is rated ${stats.overall.toFixed(1)}/5 on Coach Score.`
                : `Check out or anonymously rate ${coach.coachFirstName} ${coach.coachLastName} (${coach.schoolName} ${coach.sportName}) on Coach Score.`
            }
            path={`/pages/coach/${coach.coachId}`}
          />
        </div>

        {/* Coach Scorecard */}
        <section className="glass-panel p-6 sm:p-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
            <div className="space-y-4 flex-1">
              <div className="space-y-1.5">
                <h1 className="font-display text-3xl sm:text-5xl font-bold text-yellow-400">
                  {coach.coachFirstName} {coach.coachLastName}
                </h1>
                <div className="flex flex-wrap items-center gap-2.5 text-sm text-blue-100/90">
                  <Link
                    href={`/pages/school/${coach.schoolId}`}
                    className="inline-flex items-center gap-2 hover:text-yellow-400 transition-colors font-medium"
                  >
                    {coach.schoolLogo && (
                      <SchoolLogo
                        src={coach.schoolLogo}
                        schoolName={coach.schoolName}
                        size="xs"
                        priority
                      />
                    )}
                    {coach.schoolName}
                  </Link>
                  <span aria-hidden="true" className="text-white/30">
                    &middot;
                  </span>
                  <span className="text-blue-200">{coach.sportName}</span>
                </div>
              </div>

              <div className="space-y-2.5 max-w-sm pt-1">
                {categoryBreakdown.map((metric) => {
                  const pct = stats.count > 0 ? (metric.value / 5) * 100 : 0;
                  return (
                    <div key={metric.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-blue-200/85">{metric.label}</span>
                        <span className="font-semibold text-white tabular-nums">
                          {stats.count > 0 ? metric.value.toFixed(1) : '—'}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-yellow-400 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="md:border-l md:border-white/10 md:pl-8 flex flex-col items-start md:items-center justify-center min-w-[170px] space-y-1">
              <span className="font-display text-5xl sm:text-6xl font-bold text-yellow-400 tabular-nums leading-none">
                {stats.count > 0 ? stats.overall.toFixed(1) : '—'}
              </span>
              <StarRating rating={stats.overall} readOnly size="sm" />
              <span className="text-xs text-blue-200/75 pt-1 tabular-nums">
                {stats.count} {stats.count === 1 ? 'review' : 'reviews'}
              </span>
            </div>
          </div>
        </section>

        {/* Reviews */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-bold text-white">
              Reviews{' '}
              <span className="text-base font-normal text-blue-200/70 tabular-nums">
                ({stats.count})
              </span>
            </h2>

            {stats.count > 1 && (
              <Select
                value={sortBy}
                onValueChange={(v) => setSortBy(v as SortOption)}
              >
                <SelectTrigger
                  aria-label="Sort reviews"
                  className="w-[150px] h-9 rounded-lg border-white/15 bg-[#090f29]/75 text-white text-xs"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#0d1538] border-white/15 text-white">
                  <SelectItem value="recent">Most Recent</SelectItem>
                  <SelectItem value="helpful">Most Helpful</SelectItem>
                  <SelectItem value="highest">Highest Rated</SelectItem>
                  <SelectItem value="lowest">Lowest Rated</SelectItem>
                </SelectContent>
              </Select>
            )}
          </div>

          {sortedReviews.length === 0 ? (
            <div className="glass-panel p-8 text-center text-sm text-blue-200/80">
              No reviews yet. Be the first to review {coach.coachFirstName}{' '}
              {coach.coachLastName} below.
            </div>
          ) : (
            <div className="space-y-4">
              {sortedReviews.map((review) => (
                <article
                  key={review.reviewId}
                  className="glass-panel p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                    <div className="flex items-center gap-2.5">
                      <span className="font-display text-lg font-bold text-yellow-400 tabular-nums">
                        {review.overallRating.toFixed(1)}
                      </span>
                      <StarRating
                        rating={review.overallRating}
                        readOnly
                        size="sm"
                      />
                    </div>
                    <time className="text-xs text-blue-200/65 tabular-nums">
                      {formatDate(review.createdAt)}
                    </time>
                  </div>

                  <div className="flex flex-wrap gap-x-6 gap-y-1.5 text-xs text-blue-200/85">
                    <span>
                      Sport Knowledge:{' '}
                      <strong className="text-white tabular-nums">
                        {review.sportKnowledgeRating}/5
                      </strong>
                    </span>
                    <span>
                      Management:{' '}
                      <strong className="text-white tabular-nums">
                        {review.managementSkillsRating}/5
                      </strong>
                    </span>
                    <span>
                      Likability:{' '}
                      <strong className="text-white tabular-nums">
                        {review.likabilityRating}/5
                      </strong>
                    </span>
                  </div>

                  <p className="text-sm sm:text-[15px] text-white/95 leading-relaxed whitespace-pre-wrap break-words">
                    {review.comment}
                  </p>

                  <div className="pt-1 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={votingReviewId === review.reviewId}
                      onClick={() => handleVote(review.reviewId, 'like')}
                      aria-label={`Helpful (${review.likes})`}
                      aria-pressed={review.userVote === 'like'}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors tabular-nums',
                        review.userVote === 'like'
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                          : 'border-white/15 bg-white/[0.03] text-blue-200/80 hover:text-white hover:border-white/25'
                      )}
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                      <span>{review.likes}</span>
                    </button>

                    <button
                      type="button"
                      disabled={votingReviewId === review.reviewId}
                      onClick={() => handleVote(review.reviewId, 'dislike')}
                      aria-label={`Unhelpful (${review.dislikes})`}
                      aria-pressed={review.userVote === 'dislike'}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors tabular-nums',
                        review.userVote === 'dislike'
                          ? 'border-rose-400 bg-rose-500/20 text-rose-300'
                          : 'border-white/15 bg-white/[0.03] text-blue-200/80 hover:text-white hover:border-white/25'
                      )}
                    >
                      <ThumbsDown className="h-3.5 w-3.5" />
                      <span>{review.dislikes}</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Write a Review */}
        <section id="write-review" className="glass-panel p-6 sm:p-8 space-y-6">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-2xl font-bold text-yellow-400">
              Add a Review
            </h2>
            {userId && !coach.hasReviewed && (
              <span className="text-xs text-blue-200/80 tabular-nums">
                Overall:{' '}
                <strong className="text-yellow-400 text-sm">
                  {previewOverall.toFixed(1)}
                </strong>
              </span>
            )}
          </div>

          {!isLoaded ? (
            <div className="py-6 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-yellow-400" />
            </div>
          ) : !userId ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.03] p-5">
              <p className="text-sm text-blue-100">
                Sign in to post an anonymous review. Your identity is never
                shown publicly.
              </p>
              <Button
                asChild
                size="sm"
                className="rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-semibold shrink-0 px-5"
              >
                <Link href="/sign-in">Sign In</Link>
              </Button>
            </div>
          ) : coach.hasReviewed ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.03] p-5">
              <p className="text-sm text-blue-100">
                You&apos;ve already reviewed {coach.coachFirstName}{' '}
                {coach.coachLastName}.
              </p>
              <Button
                asChild
                size="sm"
                variant="outline"
                className="rounded-lg border-white/15 bg-white/5 text-yellow-400 hover:bg-white/10 hover:text-yellow-300 shrink-0"
              >
                <Link href="/pages/my-reviews">Edit in My Reviews</Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-blue-100">
                    Sport Knowledge
                  </label>
                  <StarRating
                    label="Sport Knowledge"
                    rating={sportKnowledgeRating}
                    onRatingChange={setSportKnowledgeRating}
                    showLabel
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-blue-100">
                    Management Skills
                  </label>
                  <StarRating
                    label="Management Skills"
                    rating={managementSkillsRating}
                    onRatingChange={setManagementSkillsRating}
                    showLabel
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-blue-100">
                    Likability / Personality
                  </label>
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
                    htmlFor="coach-review-comment"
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
                  id="coach-review-comment"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  rows={4}
                  maxLength={MAX_COMMENT_LENGTH}
                  placeholder="Share your honest experience..."
                  className="rounded-xl border-white/15 bg-[#090f29]/75 text-white placeholder:text-blue-200/45 focus-visible:ring-yellow-400/60 resize-y text-sm"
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

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-blue-200/65">
                  Posted anonymously — your name and email are never visible.
                </p>
                <Button
                  type="submit"
                  id="coach-review-submit"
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
        </section>
      </div>
    </main>
  );
}