import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Rate a Coach Anonymously',
  robots: { index: false, follow: false },
};

export default function RateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
