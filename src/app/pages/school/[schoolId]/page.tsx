import type { Metadata } from 'next';
import { idParamSchema } from '@/lib/validation';
import {
  loadSchoolDirectory,
  type DirectoryCoach,
} from '@/lib/data-loaders';
import type { CachedSchool } from '@/lib/catalog-cache';
import { absoluteUrl, safeJsonLd, SITE_NAME, SITE_URL } from '@/lib/seo';
import SchoolDirectoryClient from './SchoolDirectoryClient';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ schoolId: string }>;
}): Promise<Metadata> {
  const { schoolId } = await params;
  const parsedId = idParamSchema.safeParse(schoolId);
  if (!parsedId.success) {
    return {
      title: 'School Not Found',
      robots: { index: false, follow: false },
    };
  }

  const canonicalPath = `/pages/school/${encodeURIComponent(parsedId.data)}`;

  if (!process.env.MONGODB_URL) {
    return {
      title: 'College Coaches & Reviews',
      alternates: { canonical: canonicalPath },
    };
  }

  try {
    const directory = await loadSchoolDirectory(parsedId.data);
    if (!directory?.school) {
      return {
        title: 'School Not Found',
        robots: { index: false, follow: false },
      };
    }

    const { school, coaches } = directory;
    const sportsCount = new Set(coaches.map((c) => c.sportName)).size;
    const title = `${school.name} Coaches & Reviews`;
    const description =
      coaches.length > 0
        ? `Read anonymous student-athlete reviews and ratings for ${coaches.length} ${school.name} ${coaches.length === 1 ? 'coach' : 'coaches'} across ${sportsCount} ${sportsCount === 1 ? 'sport' : 'sports'} on ${SITE_NAME}.`
        : `Browse ${school.name} college coaches and submit 100% anonymous student-athlete reviews on ${SITE_NAME}.`;

    return {
      title,
      description,
      alternates: { canonical: canonicalPath },
      openGraph: {
        type: 'website',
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
      title: 'College Coaches & Reviews',
      alternates: { canonical: canonicalPath },
    };
  }
}

export default async function SchoolPage({
  params,
}: {
  params: Promise<{ schoolId: string }>;
}) {
  const { schoolId } = await params;
  const parsedId = idParamSchema.safeParse(schoolId);

  if (!parsedId.success) {
    return (
      <SchoolDirectoryClient
        schoolId={schoolId}
        initialSchool={null}
        initialCoaches={[]}
        initialLoaded={true}
      />
    );
  }

  let initialSchool: CachedSchool | null = null;
  let initialCoaches: DirectoryCoach[] = [];
  let initialLoaded = false;

  if (process.env.MONGODB_URL) {
    try {
      const directory = await loadSchoolDirectory(parsedId.data);
      initialSchool = directory?.school ?? null;
      initialCoaches = directory?.coaches ?? [];
      initialLoaded = true;
    } catch (err) {
      console.error('SSR school directory load failed, falling back to client:', err);
    }
  }

  const pageUrl = absoluteUrl(`/pages/school/${encodeURIComponent(parsedId.data)}`);
  const jsonLd = initialSchool
    ? safeJsonLd({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'CollegeOrUniversity',
            name: initialSchool.name,
            url: pageUrl,
            ...(initialSchool.logo ? { logo: initialSchool.logo } : {}),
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
                name: initialSchool.name,
                item: pageUrl,
              },
            ],
          },
          ...(initialCoaches.length > 0
            ? [
                {
                  '@type': 'ItemList',
                  name: `${initialSchool.name} Coaches`,
                  numberOfItems: initialCoaches.length,
                  itemListElement: initialCoaches.slice(0, 50).map((coach, idx) => ({
                    '@type': 'ListItem',
                    position: idx + 1,
                    name: `${coach.coachFirstName.trim()} ${coach.coachLastName.trim()} (${coach.sportName})`,
                    url: absoluteUrl(`/pages/coach/${encodeURIComponent(coach.coachId)}`),
                  })),
                },
              ]
            : []),
        ],
      })
    : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd }}
        />
      )}
      <SchoolDirectoryClient
        schoolId={parsedId.data}
        initialSchool={initialSchool}
        initialCoaches={initialCoaches}
        initialLoaded={initialLoaded}
      />
    </>
  );
}