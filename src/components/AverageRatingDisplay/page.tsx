import React from 'react';
import StarRating from '@/components/StarRating/page';

interface AverageRatingDisplayProps {
  rating: number;
  reviewCount?: number;
}

const AverageRatingDisplay: React.FC<AverageRatingDisplayProps> = ({
  rating,
  reviewCount,
}) => {
  return (
    <div className="flex flex-col items-end gap-1">
      <span className="text-xs font-semibold uppercase tracking-wider text-blue-300">
        Average Rating
      </span>
      <div className="flex items-center gap-2">
        <StarRating rating={rating} readOnly size="sm" />
        <span className="text-lg font-bold text-yellow-400 tabular-nums">
          {rating > 0 ? rating.toFixed(1) : '—'}
        </span>
      </div>
      {typeof reviewCount === 'number' && (
        <span className="text-xs text-blue-200/80 tabular-nums">
          {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}
        </span>
      )}
    </div>
  );
};

export default AverageRatingDisplay;