import type { Metadata } from 'next';
import Link from 'next/link';
import PublicHeader from '@/components/Header/PublicHeader';
import Footer from '@/components/Footer/Footer';
import { getAllSchools, type CachedSchool } from '@/lib/catalog-cache';
import { absoluteUrl, safeJsonLd, SITE_NAME, SITE_URL } from '@/lib/seo';
import { SchoolsDirectoryClient } from './SchoolsDirectoryClient';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Browse NCAA Schools & College Coach Reviews (A–Z)',
  description:
    'Browse 1,100+ NCAA colleges and universities A–Z to read anonymous student-athlete reviews and ratings for college coaches across every sport.',
  alternates: {
    canonical: '/schools',
  },
  openGraph: {
    type: 'website',
    url: absoluteUrl('/schools'),
    title: `Browse NCAA Schools & College Coach Reviews | ${SITE_NAME}`,
    description:
      'Browse 1,100+ NCAA colleges and universities A–Z to read anonymous student-athlete coach reviews.',
  },
};

export default async function SchoolsDirectoryPage() {
  let schools: CachedSchool[] = [];
  if (process.env.MONGODB_URL) {
    try {
      schools = await getAllSchools();
    } catch (err) {
      console.error('Failed to load schools directory:', err);
    }
  }

  const jsonLd = safeJsonLd({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: 'NCAA Schools & College Coach Reviews Directory',
        url: absoluteUrl('/schools'),
        description:
          'A–Z directory of NCAA colleges and universities with anonymous student-athlete coach reviews on Coach Score.',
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
            item: absoluteUrl('/schools'),
          },
        ],
      },
    ],
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <PublicHeader />
      <div className="flex-1 flex flex-col">
        <main className="flex-1 py-10 sm:py-14">
          <div className="container mx-auto max-w-5xl space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2">
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-yellow-400">
                  NCAA Schools Directory
                </h1>
                <p className="text-sm sm:text-base text-blue-200/80 max-w-2xl">
                  Browse colleges A–Z to explore anonymous student-athlete
                  reviews and ratings for coaching staffs across every sport.
                </p>
              </div>
              <Link
                href="/pages/rate"
                prefetch={false}
                className="inline-flex items-center justify-center h-10 px-4 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-sm text-slate-950 font-semibold self-start sm:self-auto shrink-0 transition-colors"
              >
                Rate a Coach
              </Link>
            </div>

            <SchoolsDirectoryClient schools={schools} />
          </div>
        </main>
      </div>
      <Footer />
    </>
  );
}
