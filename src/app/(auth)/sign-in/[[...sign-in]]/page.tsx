import React from 'react';
import Link from 'next/link';
import { SignIn } from '@clerk/nextjs';

const SignInPage = () => {
  return (
    <main className="flex-1 flex flex-col items-center justify-center py-12 px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-1.5">
          <h1 className="font-display text-3xl font-bold text-yellow-400">
            Welcome Back
          </h1>
          <p className="text-sm text-blue-200/80">
            Sign in to Coach Score. Public reviews stay 100% anonymous.
          </p>
        </div>

        <div className="glass-panel p-5 flex justify-center">
          <SignIn
            appearance={{
              elements: {
                rootBox: 'w-full',
                card: 'w-full bg-transparent shadow-none p-0',
                headerTitle: 'hidden',
                headerSubtitle: 'hidden',
                formButtonPrimary:
                  'bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-semibold text-sm normal-case rounded-lg py-2.5 transition-colors',
                socialButtonsBlockButton:
                  'bg-white/5 text-white border border-white/15 hover:bg-white/10 rounded-lg transition-colors',
                socialButtonsBlockButtonText: 'text-white font-medium',
                formFieldInput:
                  'bg-[#090f29]/75 border-white/15 text-white placeholder-blue-200/45 rounded-lg',
                formFieldLabel: 'text-blue-100 font-medium text-xs',
                footerActionText: 'text-blue-200/80',
                footerActionLink:
                  'text-yellow-400 hover:text-yellow-300 font-semibold',
                dividerLine: 'bg-white/10',
                dividerText: 'text-blue-200/60',
                identityPreviewText: 'text-white',
                identityPreviewEditButton: 'text-yellow-400',
              },
            }}
          />
        </div>

        <p className="text-center text-xs text-blue-200/70">
          Need help?{' '}
          <Link
            href="/pages/contact"
            className="text-yellow-400 hover:text-yellow-300 underline underline-offset-4"
          >
            Contact Support
          </Link>
        </p>
      </div>
    </main>
  );
};

export default SignInPage;