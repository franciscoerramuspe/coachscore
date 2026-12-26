import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'My Reviews',
  robots: { index: false, follow: false },
};

export default function MyReviewsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
