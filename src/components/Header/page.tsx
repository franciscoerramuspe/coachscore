'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UserButton, useUser } from '@clerk/nextjs';
import { Menu, X } from 'lucide-react';
import { CoachScoreLogo } from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface NavItem {
  href: string;
  label: string;
  authOnly?: boolean;
}

const navItems: NavItem[] = [
  { href: '/pages/search', label: 'Search', authOnly: true },
  { href: '/pages/rate', label: 'Rate', authOnly: true },
  { href: '/pages/add-coach', label: 'Add Coach', authOnly: true },
  { href: '/pages/my-reviews', label: 'My Reviews', authOnly: true },
  { href: '/pages/contact', label: 'Contact', authOnly: false },
];

const Header: React.FC = () => {
  const { isLoaded, isSignedIn } = useUser();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleItems = navItems.filter(
    (item) => !item.authOnly || (isLoaded && isSignedIn)
  );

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
            {visibleItems.map((item) => {
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'text-sm font-medium transition-colors',
                    isActive
                      ? 'text-yellow-400'
                      : 'text-blue-200/85 hover:text-white'
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {isLoaded && isSignedIn ? (
            <UserButton
              afterSignOutUrl="/"
              appearance={{
                elements: {
                  avatarBox: 'w-9 h-9 ring-1 ring-white/20',
                },
              }}
            />
          ) : (
            <Button
              asChild
              size="sm"
              className="bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-semibold rounded-lg px-4 h-9 transition-colors"
            >
              <Link href="/sign-in">Sign In</Link>
            </Button>
          )}
        </div>

        {/* Mobile controls */}
        <div className="flex md:hidden items-center gap-2">
          {isLoaded && isSignedIn && (
            <UserButton
              afterSignOutUrl="/"
              appearance={{
                elements: {
                  avatarBox: 'w-8 h-8 ring-1 ring-white/20',
                },
              }}
            />
          )}
          <button
            type="button"
            id="mobile-menu-toggle"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-blue-100 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Simple mobile menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-white/10 bg-[#0b112e]/95 backdrop-blur-md">
          <div className="container mx-auto py-3 space-y-1">
            {visibleItems.map((item) => {
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    'block rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-white/10 text-yellow-400'
                      : 'text-blue-100 hover:bg-white/5 hover:text-white'
                  )}
                >
                  {item.label}
                </Link>
              );
            })}

            {(!isLoaded || !isSignedIn) && (
              <div className="pt-2 mt-2 border-t border-white/10">
                <Button
                  asChild
                  className="w-full justify-center rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-semibold"
                >
                  <Link href="/sign-in" onClick={() => setMobileMenuOpen(false)}>
                    Sign In
                  </Link>
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default Header;