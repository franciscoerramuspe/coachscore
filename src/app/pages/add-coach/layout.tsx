import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Add a Coach',
  robots: { index: false, follow: false },
};

export default function AddCoachLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
