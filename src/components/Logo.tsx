import React from 'react';
import { cn } from '@/lib/utils';

interface CoachScoreLogoProps {
  className?: string;
}

export const CoachScoreLogo: React.FC<CoachScoreLogoProps> = ({
  className,
}) => {
  return (
    <span
      className={cn(
        'font-display text-xl sm:text-2xl font-bold tracking-tight leading-none text-yellow-400 select-none',
        className
      )}
    >
      Coach Score
    </span>
  );
};
