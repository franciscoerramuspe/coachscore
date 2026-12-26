'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@clerk/nextjs';
import { Loader2, Pencil, Star, Trash2 } from 'lucide-react';
import StarRating from '@/components/StarRating/page';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/hooks/use-toast';
import { ToastAction } from '@/components/ui/toast';
import { cn } from '@/lib/utils';
import { invalidateClientCoachIndex } from '@/lib/client-search';

interface Review {
  reviewId: string;
  coachId: string;
  coachName: string;
  schoolName?: string;
  sportName?: string;
  sportKnowledgeRating: number;
  managementSkillsRating: number;
  likabilityRating: number;
  overallRating: number;
  comment: string;
  createdAt: string;
}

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

export default function MyReviewsPage() {
  const { toast } = useToast();
  const { userId, isLoaded } = useAuth();

  const [reviews, setReviews] = useState<Review[]>([]);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedReview, setSelectedReview] = useState<Review | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [editedComment, setEditedComment] = useState('');
  const [editedSportKnowledgeRating, setEditedSportKnowledgeRating] = useState(1);
  const [editedManagementSkillsRating, setEditedManagementSkillsRating] = useState(1);
  const [editedLikabilityRating, setEditedLikabilityRating] = useState(1);
  const [editError, setEditError] = useState('');

  const isLoading = !isLoaded || (Boolean(userId) && loadedUserId !== userId);

  useEffect(() => {
    if (!isLoaded || !userId) return;
    let cancelled = false;

    const fetchReviews = async () => {
      try {
        const response = await fetch(
          `/api/reviews/user/${encodeURIComponent(userId)}`
        );
        if (cancelled) return;
        if (!response.ok) {
          throw new Error('Failed to fetch your reviews');
        }
        const data = await response.json();
        if (cancelled) return;
        setError('');
        setReviews(Array.isArray(data) ? data : []);
      } catch (err) {
        if (cancelled) return;
        console.error(err);
        setError('Unable to load your reviews right now.');
      } finally {
        if (!cancelled) {
          setLoadedUserId(userId);
        }
      }
    };

    void fetchReviews();
    return () => {
      cancelled = true;
    };
  }, [userId, isLoaded]);

  const handleUndoDelete = async (review: Review) => {
    try {
      const response = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          coachId: review.coachId,
          sportKnowledgeRating: review.sportKnowledgeRating,
          managementSkillsRating: review.managementSkillsRating,
          likabilityRating: review.likabilityRating,
          comment: review.comment,
        }),
      });
      if (!response.ok) {
        throw new Error('Failed to restore review');
      }
      const created = await response.json();
      invalidateClientCoachIndex();
      setReviews((prev) => [
        {
          ...review,
          reviewId: created.reviewId ?? review.reviewId,
          overallRating: created.overallRating ?? review.overallRating,
        },
        ...prev,
      ]);
      toast({
        title: 'Review restored',
        description: 'Your review has been restored.',
      });
    } catch (err) {
      console.error(err);
      toast({
        title: 'Error',
        description: 'Failed to restore review.',
        variant: 'destructive',
      });
    }
  };

  const handleDelete = async () => {
    if (!selectedReview) return;
    const reviewToRestore = selectedReview;
    setIsDeleting(true);

    try {
      const response = await fetch(
        `/api/reviews/${encodeURIComponent(selectedReview.reviewId)}`,
        { method: 'DELETE' }
      );
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to delete review');
      }
      invalidateClientCoachIndex();
      setReviews((prev) =>
        prev.filter((r) => r.reviewId !== selectedReview.reviewId)
      );
      toast({
        title: 'Review deleted',
        description: `Removed your review for ${reviewToRestore.coachName}.`,
        action: (
          <ToastAction
            altText="Undo delete"
            onClick={() => handleUndoDelete(reviewToRestore)}
          >
            Undo
          </ToastAction>
        ),
      });
    } catch (err) {
      console.error(err);
      toast({
        title: 'Error',
        description:
          err instanceof Error ? err.message : 'Failed to delete review.',
        variant: 'destructive',
      });
    } finally {
      setIsDeleting(false);
      setIsDeleteModalOpen(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedReview) return;
    setEditError('');

    const trimmedComment = editedComment.trim();
    if (!trimmedComment) {
      setEditError('Please write a comment for your review.');
      return;
    }
    if (trimmedComment.length > MAX_COMMENT_LENGTH) {
      setEditError(
        `Comment must be ${MAX_COMMENT_LENGTH} characters or fewer.`
      );
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch(
        `/api/reviews/${encodeURIComponent(selectedReview.reviewId)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            comment: trimmedComment,
            sportKnowledgeRating: editedSportKnowledgeRating,
            managementSkillsRating: editedManagementSkillsRating,
            likabilityRating: editedLikabilityRating,
          }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || 'Failed to update review');
      }

      invalidateClientCoachIndex();
      const updatedOverall =
        typeof data.overallRating === 'number'
          ? data.overallRating
          : (editedSportKnowledgeRating +
              editedManagementSkillsRating +
              editedLikabilityRating) /
            3;

      setReviews((prev) =>
        prev.map((r) =>
          r.reviewId === selectedReview.reviewId
            ? {
                ...r,
                comment: trimmedComment,
                sportKnowledgeRating: editedSportKnowledgeRating,
                managementSkillsRating: editedManagementSkillsRating,
                likabilityRating: editedLikabilityRating,
                overallRating: updatedOverall,
              }
            : r
        )
      );

      toast({
        title: 'Review updated',
        description: 'Your changes have been saved.',
      });
      setIsEditModalOpen(false);
    } catch (err) {
      console.error(err);
      setEditError(
        err instanceof Error ? err.message : 'Failed to update review.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-yellow-400" />
      </div>
    );
  }

  return (
    <main className="flex-1 py-10 sm:py-14">
      <div className="container mx-auto max-w-3xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-yellow-400">
              My Reviews
            </h1>
            <p className="text-sm text-blue-200/80">
              Only visible to you. Reviews stay anonymous on coach pages.
            </p>
          </div>
          <Button
            asChild
            size="sm"
            className="rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-semibold self-start sm:self-auto px-4 h-10"
          >
            <Link href="/pages/rate">Rate a Coach</Link>
          </Button>
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-400/35 bg-rose-950/55 p-5 text-sm text-rose-200"
          >
            {error}
          </div>
        ) : reviews.length === 0 ? (
          <div className="glass-panel p-10 text-center space-y-4">
            <p className="text-sm text-blue-100">
              You haven&apos;t submitted any reviews yet.
            </p>
            <Button
              asChild
              size="sm"
              className="rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-semibold px-5"
            >
              <Link href="/pages/rate">Write Your First Review</Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {reviews.map((review) => (
              <article
                key={review.reviewId}
                className="glass-panel p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/10">
                  <div>
                    <Link
                      href={`/pages/coach/${review.coachId}`}
                      className="font-display text-lg sm:text-xl font-bold text-yellow-400 hover:text-yellow-300 transition-colors"
                    >
                      {review.coachName}
                    </Link>
                    {(review.schoolName || review.sportName) && (
                      <p className="text-xs text-blue-200/75 mt-0.5">
                        {[review.schoolName, review.sportName]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                  </div>

                  <span className="inline-flex items-center gap-1 text-sm font-bold text-yellow-400 tabular-nums shrink-0 pt-0.5">
                    <Star className="h-3.5 w-3.5 fill-yellow-400" />
                    {review.overallRating.toFixed(1)}
                  </span>
                </div>

                <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-blue-200/80">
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

                <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
                  <time className="text-xs text-blue-200/65 tabular-nums">
                    {formatDate(review.createdAt)}
                  </time>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="rounded-lg border-white/15 bg-white/5 text-white hover:bg-white/10 hover:text-white"
                      onClick={() => {
                        setSelectedReview(review);
                        setEditedComment(review.comment);
                        setEditedSportKnowledgeRating(
                          review.sportKnowledgeRating
                        );
                        setEditedManagementSkillsRating(
                          review.managementSkillsRating
                        );
                        setEditedLikabilityRating(review.likabilityRating);
                        setEditError('');
                        setIsEditModalOpen(true);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5 mr-1.5" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      className="rounded-lg"
                      onClick={() => {
                        setSelectedReview(review);
                        setIsDeleteModalOpen(true);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                      Delete
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Delete confirmation dialog */}
        <Dialog open={isDeleteModalOpen} onOpenChange={setIsDeleteModalOpen}>
          <DialogContent className="bg-[#0d1538] text-white border-white/15 sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="font-display text-xl font-bold text-yellow-400">
                Delete Review
              </DialogTitle>
              <DialogDescription className="text-blue-200/80">
                Remove your review for{' '}
                <span className="font-semibold text-white">
                  {selectedReview?.coachName}
                </span>
                ?
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                disabled={isDeleting}
                onClick={() => setIsDeleteModalOpen(false)}
                className="rounded-lg border-white/15 bg-white/5 text-white hover:bg-white/10"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={isDeleting}
                onClick={handleDelete}
                className="rounded-lg"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  'Delete'
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit review dialog */}
        <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
          <DialogContent className="bg-[#0d1538] text-white border-white/15 sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="font-display text-xl font-bold text-yellow-400">
                Edit Review &mdash; {selectedReview?.coachName}
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-blue-100">Sport Knowledge</span>
                <StarRating
                  label="Sport Knowledge"
                  rating={editedSportKnowledgeRating}
                  onRatingChange={setEditedSportKnowledgeRating}
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm text-blue-100">Management Skills</span>
                <StarRating
                  label="Management Skills"
                  rating={editedManagementSkillsRating}
                  onRatingChange={setEditedManagementSkillsRating}
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm text-blue-100">Likability</span>
                <StarRating
                  label="Likability"
                  rating={editedLikabilityRating}
                  onRatingChange={setEditedLikabilityRating}
                />
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="edit-review-comment" className="text-blue-100">
                    Comment
                  </label>
                  <span
                    className={cn(
                      'tabular-nums',
                      editedComment.length > MAX_COMMENT_LENGTH - 100
                        ? 'text-yellow-400'
                        : 'text-blue-200/60'
                    )}
                  >
                    {editedComment.length}/{MAX_COMMENT_LENGTH}
                  </span>
                </div>
                <Textarea
                  id="edit-review-comment"
                  value={editedComment}
                  onChange={(e) => setEditedComment(e.target.value)}
                  maxLength={MAX_COMMENT_LENGTH}
                  rows={5}
                  className="rounded-lg border-white/15 bg-[#090f29]/75 text-white focus-visible:ring-yellow-400/60 text-sm"
                />
              </div>

              {editError && (
                <p role="alert" className="text-sm text-rose-300">
                  {editError}
                </p>
              )}
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => setIsEditModalOpen(false)}
                className="rounded-lg border-white/15 bg-white/5 text-white hover:bg-white/10"
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={isSaving}
                onClick={handleEdit}
                className="rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-semibold"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  'Save Changes'
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </main>
  );
}