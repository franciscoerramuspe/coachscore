'use client';

import React, { useState } from 'react';
import { Check, Copy, Mail } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

const SUPPORT_EMAIL = 'coachscorehelp@gmail.com';

export default function ContactPage() {
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback gracefully if clipboard API is unavailable
    }
  };

  return (
    <main className="flex-1 flex items-center py-12 sm:py-16">
      <div className="container mx-auto max-w-2xl">
        <div className="glass-panel p-7 sm:p-10 space-y-6">
          <div className="space-y-2">
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-yellow-400">
              Contact Us
            </h1>
            <p className="text-sm sm:text-base text-blue-100/85 leading-relaxed">
              Questions, missing schools or sports, or moderation requests?
              Email us directly.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.04] p-4 sm:p-5">
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-medium text-base sm:text-lg text-white hover:text-yellow-400 transition-colors break-all"
            >
              {SUPPORT_EMAIL}
            </a>

            <div className="flex items-center gap-2 shrink-0">
              <Button
                asChild
                size="sm"
                className="rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-semibold h-9 px-4"
              >
                <a href={`mailto:${SUPPORT_EMAIL}`}>
                  <Mail className="mr-1.5 h-3.5 w-3.5" />
                  Email
                </a>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleCopyEmail}
                className="rounded-lg border-white/15 bg-white/5 text-white hover:bg-white/10 hover:text-white h-9 px-3.5"
              >
                {copied ? (
                  <>
                    <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="mr-1.5 h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </Button>
            </div>
          </div>

          <div className="pt-2 border-t border-white/10 space-y-2 text-xs sm:text-sm text-blue-200/75 leading-relaxed">
            <p>
              All published reviews are completely anonymous — accounts are only
              used to prevent spam and allow you to edit or delete your own
              reviews.
            </p>
            <p>
              Missing a coach at an existing school? You can{' '}
              <Link
                href="/pages/add-coach"
                prefetch={false}
                className="text-yellow-400 hover:text-yellow-300 underline underline-offset-4"
              >
                add them directly here
              </Link>
              .
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}