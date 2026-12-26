/* eslint-disable @next/next/no-img-element */
'use client';

import React, { useState } from 'react';
import { cn } from '@/lib/utils';

interface SchoolLogoProps {
  src?: string | null;
  schoolName: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  priority?: boolean;
  className?: string;
}

const SIZE_STYLES = {
  xs: {
    box: 'h-6 w-6 rounded p-0.5',
    img: 'h-5 w-5',
    px: 20,
    text: 'text-[10px]',
  },
  sm: {
    box: 'h-9 w-9 rounded-lg p-1',
    img: 'h-7 w-7',
    px: 28,
    text: 'text-xs',
  },
  md: {
    box: 'h-11 w-11 rounded-lg p-1.5',
    img: 'h-8 w-8',
    px: 32,
    text: 'text-xs',
  },
  lg: {
    box: 'h-20 w-20 rounded-xl p-2 shadow',
    img: 'h-16 w-16',
    px: 64,
    text: 'text-xl',
  },
} as const;

function sanitizeLogoUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Allow root-relative local assets or HTTPS URLs only (blocks javascript:, data:, http:)
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function getSchoolInitials(name: string): string {
  const stopWords = new Set(['of', 'the', 'at', 'in', 'and', 'for']);
  const words = name
    .replace(/[^A-Za-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0 && !stopWords.has(w.toLowerCase()));
  if (words.length === 0) return name.slice(0, 2).toUpperCase() || '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

/**
 * Renders external NCAA SVG logos and local PNG school logos directly via
 * browser-sandboxed <img> (avoiding next/image SVG rejection and serverless
 * proxy overhead), with a clean collegiate initials fallback if a logo fails.
 */
export function SchoolLogo({
  src,
  schoolName,
  size = 'sm',
  priority = false,
  className,
}: SchoolLogoProps) {
  const safeSrc = sanitizeLogoUrl(src);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const styles = SIZE_STYLES[size];
  const hasError = !safeSrc || failedSrc === safeSrc;

  if (hasError) {
    return (
      <div
        aria-hidden="true"
        className={cn(
          'shrink-0 flex items-center justify-center bg-[#131f4c] border border-yellow-400/30 font-display font-bold text-yellow-400 select-none',
          styles.box,
          styles.text,
          className
        )}
      >
        {getSchoolInitials(schoolName)}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'shrink-0 flex items-center justify-center bg-white overflow-hidden',
        styles.box,
        className
      )}
    >
      <img
        src={safeSrc}
        alt={`${schoolName} athletics logo`}
        width={styles.px}
        height={styles.px}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(safeSrc)}
        className={cn('object-contain', styles.img)}
      />
    </div>
  );
}
