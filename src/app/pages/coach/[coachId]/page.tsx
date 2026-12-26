import type { Metadata } from 'next';
import { idParamSchema } from '@/lib/validation';
import { loadCoachDetail, type CoachDetailData } from '@/lib/data-loaders';
import { absoluteUrl, safeJsonLd, SITE_NAME, SITE_URL } from '@/lib/seo';
import CoachDetailClient from './CoachDetailClient';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ coachId: string }>;
}): Promise<Metadata> {
  const { coachId } = await params;
  const parsedId = idParamSchema.safeParse(coachId);
  if (!parsedId.success) {
    return {
      title: 'Coach Not Found',
      robots: { index: false, follow: false },
    };
  }

  const canonicalPath = `/pages/coach/${encodeURIComponent(parsedId.data)}`;

  if (!process.env.MONGODB_URL) {
    return {
      title: 'College Coach Reviews',
      alternates: { canonical: canonicalPath },
    };
  }

  try {
    const coach = await loadCoachDetail(parsedId.data);
    if (!coach) {
      return {
        title: 'Coach Not Found',
        robots: { index: false, follow: false },
      };
    }

    const fullName = `${coach.coachFirstName.trim()} ${coach.coachLastName.trim()}`;
    const count = coach.ratings.length;
    const avg =
      count > 0
        ? (
            coach.ratings.reduce((sum, r) => sum + r.overallRating, 0) / count
          ).toFixed(1)
        : null;

    const title = `${fullName} — ${coach.schoolName} ${coach.sportName} Coach Reviews`;
    const description = avg
      ? `${fullName} (${coach.schoolName} ${coach.sportName}) is rated ${avg}/5 across ${count} anonymous student-athlete ${count === 1 ? 'review' : 'reviews'} on ${SITE_NAME}. Read honest feedback on sport knowledge, management, and culture.`
      : `Read or write the first 100% anonymous student-athlete review for ${fullName}, ${coach.sportName} coach at ${coach.schoolName}, on ${SITE_NAME}.`;

    return {
      title,
      description,
      alternates: { canonical: canonicalPath },
      openGraph: {
        type: 'profile',
        url: absoluteUrl(canonicalPath),
        title: `${title} | ${SITE_NAME}`,
        description,
      },
      twitter: {
        card: 'summary_large_image',
        title: `${title} | ${SITE_NAME}`,
        description,
      },
    };
  } catch {
    return {
      title: 'College Coach Reviews',
      alternates: { canonical: canonicalPath },
    };
  }
}

export default async function CoachPage({
  params,
}: {
  params: Promise<{ coachId: string }>;
}) {
  const { coachId } = await params;
  const parsedId = idParamSchema.safeParse(coachId);

  if (!parsedId.success) {
    return (
      <CoachDetailClient
        coachId={coachId}
        initialCoach={null}
        initialLoaded={true}
      />
    );
  }

  let initialCoach: CoachDetailData | null = null;
  let initialLoaded = false;

  if (process.env.MONGODB_URL) {
    try {
      initialCoach = await loadCoachDetail(parsedId.data);
      initialLoaded = true;
    } catch (err) {
      console.error('SSR coach load failed, falling back to client:', err);
    }
  }

  const pageUrl = absoluteUrl(`/pages/coach/${encodeURIComponent(parsedId.data)}`);
  let jsonLd: string | null = null;

  if (initialCoach) {
    const fullName = `${initialCoach.coachFirstName.trim()} ${initialCoach.coachLastName.trim()}`;
    const count = initialCoach.ratings.length;
    const avg =
      count > 0
        ? Math.round(
            (initialCoach.ratings.reduce((sum, r) => sum + r.overallRating, 0) /
              count) *
              10
          ) / 10
        : null;

    const schoolUrl = absoluteUrl(
      `/pages/school/${encodeURIComponent(initialCoach.schoolId)}`
    );

    jsonLd = safeJsonLd({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Person',
          name: fullName,
          jobTitle: `${initialCoach.sportName} Coach`,
          url: pageUrl,
          affiliation: {
            '@type': 'CollegeOrUniversity',
            name: initialCoach.schoolName,
            url: schoolUrl,
          },
          ...(avg !== null
            ? {
                aggregateRating: {
                  '@type': 'AggregateRating',
                  ratingValue: avg,
                  bestRating: 5,
                  worstRating: 1,
                  ratingCount: count,
                  reviewCount: count,
                },
                review: initialCoach.ratings.slice(0, 5).map((r) => ({
                  '@type': 'Review',
                  author: {
                    '@type': 'Person',
                    name: 'Anonymous Student-Athlete',
                  },
                  datePublished: r.createdAt,
                  reviewBody: r.comment,
                  reviewRating: {
                    '@type': 'Rating',
                    ratingValue: Math.round(r.overallRating * 10) / 10,
                    bestRating: 5,
                    worstRating: 1,
                  },
                })),
              }
            : {}),
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: 'Home',
              item: SITE_URL,
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: 'Schools',
              item: `${SITE_URL}/schools`,
            },
            {
              '@type': 'ListItem',
              position: 3,
              name: initialCoach.schoolName,
              item: schoolUrl,
            },
            {
              '@type': 'ListItem',
              position: 4,
              name: fullName,
              item: pageUrl,
            },
          ],
        },
      ],
    });
  }

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd }}
        />
      )}
      <CoachDetailClient
        coachId={parsedId.data}
        initialCoach={initialCoach}
        initialLoaded={initialLoaded}
      />
    </>
  );
}