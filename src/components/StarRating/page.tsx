'use client';

import React, { useState } from 'react';
import { cn } from '@/lib/utils';

interface StarRatingProps {
  totalStars?: number;
  rating: number;
  onRatingChange?: (rating: number) => void;
  readOnly?: boolean;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  label?: string;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent',
};

const SIZE_CLASSES = {
  sm: 'w-4 h-4',
  md: 'w-6 h-6',
  lg: 'w-8 h-8',
};

export default function StarRating({
  totalStars = 5,
  rating,
  onRatingChange,
  readOnly = false,
  size = 'md',
  showLabel = false,
  label,
}: StarRatingProps) {
  const [hoveredRating, setHoveredRating] = useState(0);

  const activeValue = !readOnly && hoveredRating > 0 ? hoveredRating : rating;
  const displayRating = Math.max(0, Math.min(totalStars, activeValue));

  const handleSelect = (newRating: number) => {
    if (readOnly) return;
    onRatingChange?.(Math.max(1, Math.min(totalStars, newRating)));
  };

  return (
    <div
      className="inline-flex items-center gap-2"
      role={readOnly ? 'img' : 'radiogroup'}
      aria-label={
        label
          ? `${label}: ${rating.toFixed(1)} out of ${totalStars} stars`
          : `${rating.toFixed(1)} out of ${totalStars} stars`
      }
      onMouseLeave={() => !readOnly && setHoveredRating(0)}
    >
      <div className="flex items-center gap-0.5">
        {Array.from({ length: totalStars }).map((_, index) => {
          const starNumber = index + 1;
          const isFilled = displayRating >= starNumber;
          const isHalf =
            readOnly && !isFilled && displayRating >= starNumber - 0.5;

          const starSvg = (
            <svg
              className={cn(
                SIZE_CLASSES[size],
                'transition-transform duration-150',
                !readOnly && 'group-hover:scale-110'
              )}
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              {isHalf ? (
                <>
                  <defs>
                    <linearGradient id={`half-${index}-${size}`}>
                      <stop offset="50%" stopColor="#FACC15" />
                      <stop offset="50%" stopColor="transparent" />
                    </linearGradient>
                  </defs>
                  <path
                    fill={`url(#half-${index}-${size})`}
                    stroke="#FACC15"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z"
                  />
                </>
              ) : (
                <path
                  fill={isFilled ? '#FACC15' : 'transparent'}
                  stroke={isFilled ? '#FACC15' : '#64748B'}
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z"
                />
              )}
            </svg>
          );

          if (readOnly) {
            return <span key={index}>{starSvg}</span>;
          }

          return (
            <button
              key={index}
              type="button"
              role="radio"
              aria-checked={rating === starNumber}
              aria-label={`Rate ${starNumber} out of ${totalStars} (${RATING_LABELS[starNumber] ?? starNumber})`}
              onClick={() => handleSelect(starNumber)}
              onMouseEnter={() => setHoveredRating(starNumber)}
              onFocus={() => setHoveredRating(starNumber)}
              onBlur={() => setHoveredRating(0)}
              className="group p-0.5 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 cursor-pointer"
            >
              {starSvg}
            </button>
          );
        })}
      </div>

      {!readOnly && (
        <span className="text-sm font-medium text-blue-200 tabular-nums min-w-[5.5rem]">
          <span className="font-bold text-yellow-400">{displayRating.toFixed(1)}</span>
          {showLabel && RATING_LABELS[Math.round(displayRating)] && (
            <span className="ml-1.5 text-xs text-blue-300/80">
              &middot; {RATING_LABELS[Math.round(displayRating)]}
            </span>
          )}
        </span>
      )}
    </div>
  );
}