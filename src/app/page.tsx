import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import UniversitySlider from '@/components/UniversitySlider/UniversitySlider';
import { HomeSearchBar } from '@/components/HomeSearchBar';

export const metadata: Metadata = {
  title: 'Coach Score — Anonymous Reviews for College Coaches',
  description:
    'Discover, rate, and review college coaches anonymously to make informed decisions about your athletic future.',
};

export default function Home() {
  return (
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
              className="inline-flex items-center gap-1.5 font-semibold text-yellow-400 hover:text-yellow-300 transition-colors"
            >
              Rate a coach anonymously
              <ArrowRight className="h-4 w-4" />
            </Link>
            <span aria-hidden="true" className="hidden sm:inline text-white/20">
              |
            </span>
            <Link
              href="/pages/add-coach"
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
  );
}