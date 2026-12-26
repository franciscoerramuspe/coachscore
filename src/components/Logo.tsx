import React from 'react';

interface CoachScoreLogoProps {
  className?: string;
}

export const CoachScoreLogo: React.FC<CoachScoreLogoProps> = ({
  className,
}) => {
  return (
    <span
      className={`font-display text-xl sm:text-2xl font-bold tracking-tight leading-none text-yellow-400 select-none${className ? ` ${className}` : ''}`}
    >
      Coach Score
    </span>
  );
};
