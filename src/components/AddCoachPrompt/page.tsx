'use client';

import Link from 'next/link';
import { PlusCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

const AddCoachPrompt: React.FC = () => {
  return (
    <div className="mt-6 glass-panel p-6 text-center">
      <p className="text-sm font-medium text-blue-200 mb-3">
        Can&apos;t find the coach you&apos;re looking for?
      </p>
      <Button
        asChild
        className="rounded-full bg-yellow-400 hover:bg-yellow-300 text-indigo-950 font-bold"
      >
        <Link href="/pages/add-coach">
          <PlusCircle className="mr-2 h-4 w-4" />
          Add a Coach
        </Link>
      </Button>
    </div>
  );
};

export default AddCoachPrompt;