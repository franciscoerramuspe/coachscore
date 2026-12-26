import type { Metadata } from 'next';
import { Inter, Poppins } from 'next/font/google';
import { ClerkProvider } from '@clerk/nextjs';
import Header from '@/components/Header/page';
import Footer from '@/components/Footer/Footer';
import { Toaster } from '@/components/ui/toaster';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-display',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'Coach Score — Anonymous Reviews for College Coaches',
    template: '%s | Coach Score',
  },
  description:
    'Discover, rate, and review college coaches 100% anonymously. Empowering student-athletes with honest feedback on sport knowledge, management, and culture.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider afterSignOutUrl="/">
      <html lang="en" className={`${inter.variable} ${poppins.variable}`}>
        <body className="min-h-screen flex flex-col text-white antialiased">
          <Header />
          <div className="flex-1 flex flex-col">{children}</div>
          <Footer />
          <Toaster />
        </body>
      </html>
    </ClerkProvider>
  );
}