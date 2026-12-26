'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { CoachScoreLogo } from '@/components/Logo';

const ClerkHeaderIsland = dynamic(() => import('./ClerkHeaderIsland'), {
  ssr: false,
});

// Matches Clerk's client-readable session indicator cookies (unsuffixed or v5/v6 suffixed)
const CLERK_SIGNED_IN_COOKIE =
  /(?:^|;\s*)(?:__client_uat(?:_[^=]+)?=(?!0(?:;|$))\d+|__session(?:_[^=]+)?=[^;]+)/;

/**
 * Zero-Clerk header for public landing page (/).
 * Avoids downloading ~170 KB of @clerk/nextjs + ~350 KB of clerk.browser.js and
 * Clerk API handshakes for signed-out visitors, while seamlessly hydrating
 * ClerkHeaderIsland if the visitor already has an active Clerk session.
 */
export default function PublicHeader() {
  const [hasSession, setHasSession] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (CLERK_SIGNED_IN_COOKIE.test(document.cookie)) {
      const id = requestAnimationFrame(() => setHasSession(true));
      return () => cancelAnimationFrame(id);
    }
  }, []);

  if (hasSession) {
    return <ClerkHeaderIsland />;
  }

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/10 bg-[#0b112e]/85 backdrop-blur-md">
      <div className="container mx-auto flex h-16 items-center justify-between gap-6">
        <Link
          href="/"
          className="hover:opacity-90 transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 rounded"
          onClick={() => setMobileMenuOpen(false)}
        >
          <CoachScoreLogo />
        </Link>

        {/* Right-aligned clean nav + auth */}
        <div className="hidden md:flex items-center gap-6">
          <nav aria-label="Main navigation" className="flex items-center gap-5">
            <Link
              href="/pages/contact"
              className="text-sm font-medium text-blue-200/85 hover:text-white transition-colors"
            >
              Contact
            </Link>
          </nav>

          <div className="min-w-[78px] flex justify-end">
            <Link
              href="/sign-in"
              prefetch={false}
              className="inline-flex items-center justify-center whitespace-nowrap text-xs bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-semibold rounded-lg px-4 h-9 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
            >
              Sign In
            </Link>
          </div>
        </div>

        {/* Mobile controls */}
        <div className="flex md:hidden items-center gap-2">
          <button
            type="button"
            id="mobile-menu-toggle"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-blue-100 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
          >
            {mobileMenuOpen ? (
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            ) : (
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="4" x2="20" y1="12" y2="12" />
                <line x1="4" x2="20" y1="6" y2="6" />
                <line x1="4" x2="20" y1="18" y2="18" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Simple mobile menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-white/10 bg-[#0b112e]/95 backdrop-blur-md">
          <div className="container mx-auto py-3 space-y-1">
            <Link
              href="/pages/contact"
              onClick={() => setMobileMenuOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-medium text-blue-100 hover:bg-white/5 hover:text-white transition-colors"
            >
              Contact
            </Link>

            <div className="pt-2 mt-2 border-t border-white/10">
              <Link
                href="/sign-in"
                prefetch={false}
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex h-9 w-full items-center justify-center rounded-lg bg-yellow-400 hover:bg-yellow-300 text-sm text-slate-950 font-semibold transition-colors"
              >
                Sign In
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
