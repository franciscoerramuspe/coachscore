import React from 'react';
import { ClerkProvider } from '@clerk/nextjs';
import Header from '@/components/Header/page';
import Footer from '@/components/Footer/Footer';

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider afterSignOutUrl="/">
      <Header />
      <div className="flex-1 flex flex-col">{children}</div>
      <Footer />
    </ClerkProvider>
  );
}
