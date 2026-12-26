'use client';

import dynamic from 'next/dynamic';
import { useToast } from '@/components/hooks/use-toast';

const Toaster = dynamic(
  () => import('@/components/ui/toaster').then((m) => m.Toaster),
  { ssr: false }
);

/**
 * Keeps @radix-ui/react-toast and @radix-ui/react-icons out of the initial
 * client bundle on every page until a toast is actually dispatched.
 */
export function DeferredToaster() {
  const { toasts } = useToast();
  if (toasts.length === 0) return null;
  return <Toaster />;
}
