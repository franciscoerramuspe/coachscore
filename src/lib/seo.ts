export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') ||
  'https://coach-score.com';

export const SITE_NAME = 'Coach Score';

export const DEFAULT_TITLE =
  'Coach Score — Anonymous Reviews for College Coaches';

export const DEFAULT_DESCRIPTION =
  'Read and write 100% anonymous college coach reviews by student-athletes. Compare ratings on sport knowledge, management skills, and team culture across 1,100+ NCAA schools.';

/**
 * Safely serializes JSON-LD structured data for inline <script> tags,
 * escaping "<" so user-authored review text can never break out of the script element.
 */
export function safeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function absoluteUrl(path: string): string {
  if (!path || path === '/') return SITE_URL;
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}
