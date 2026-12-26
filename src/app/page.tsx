import type { Metadata } from 'next';
import Link from 'next/link';
import PublicHeader from '@/components/Header/PublicHeader';
import Footer from '@/components/Footer/Footer';
import UniversitySlider from '@/components/UniversitySlider/UniversitySlider';
import { HomeSearchBar } from '@/components/HomeSearchBar';
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  safeJsonLd,
  SITE_NAME,
  SITE_URL,
} from '@/lib/seo';

export const metadata: Metadata = {
  title: {
    absolute: DEFAULT_TITLE,
  },
  description: DEFAULT_DESCRIPTION,
  alternates: {
    canonical: '/',
  },
};

const HOME_JSON_LD = safeJsonLd({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description: DEFAULT_DESCRIPTION,
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${SITE_URL}/schools?q={search_term_string}`,
        },
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      email: 'coachscorehelp@gmail.com',
      logo: `${SITE_URL}/opengraph-image`,
    },
  ],
});

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: HOME_JSON_LD }}
      />
      <PublicHeader />
      <div className="flex-1 flex flex-col">
        <main className="flex-1 flex flex-col justify-between min-h-[calc(100vh-8rem)] overflow-x-clip">
          <section className="flex-1 flex flex-col items-center justify-center container mx-auto py-12 sm:py-16">
            <div className="max-w-2xl mx-auto text-center space-y-6">
              <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-bold text-yellow-400 tracking-tight leading-none">
                Coach Score
              </h1>

              <p className="text-base sm:text-lg lg:text-xl text-blue-100/90 leading-relaxed">
                Anonymous reviews of college coaches by student-athletes.
                Search a program or share your experience without fear.
              </p>

              <div className="pt-2">
                <HomeSearchBar />
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-y-2 sm:gap-x-6 pt-2 text-sm">
                <Link
                  href="/pages/rate"
                  prefetch={false}
                  className="inline-flex items-center gap-1.5 font-semibold text-yellow-400 hover:text-yellow-300 transition-colors"
                >
                  Rate a coach anonymously
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M5 12h14" />
                    <path d="m12 5 7 7-7 7" />
                  </svg>
                </Link>
                <span aria-hidden="true" className="hidden sm:inline text-white/20">
                  |
                </span>
                <Link
                  href="/pages/add-coach"
                  prefetch={false}
                  className="text-blue-200/80 hover:text-white transition-colors"
                >
                  Add a missing coach
                </Link>
              </div>
            </div>
          </section>

          <section className="w-full pb-8 pt-2">
            <UniversitySlider />
          </section>
        </main>
      </div>
      <Footer />
    </>
  );
}