'use client';

import React from 'react';
import { ClerkProvider } from '@clerk/nextjs';
import Header from '@/components/Header/page';

export default function ClerkHeaderIsland() {
  return (
    <ClerkProvider afterSignOutUrl="/">
      <Header />
    </ClerkProvider>
  );
}
