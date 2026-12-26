import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface AlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  message?: string;
}

const AlertModal: React.FC<AlertModalProps> = ({
  isOpen,
  onClose,
  title = 'Review Submitted',
  message = 'Your anonymous review has been published.',
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-indigo-950/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alert-modal-title"
    >
      <div className="w-full max-w-sm rounded-2xl border border-indigo-400/25 bg-indigo-950 p-6 shadow-2xl">
        <div className="flex items-center gap-3 mb-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <h3 id="alert-modal-title" className="text-lg font-bold text-yellow-400">
            {title}
          </h3>
        </div>
        <p className="text-sm text-blue-200 mb-6 leading-relaxed">{message}</p>
        <Button
          onClick={onClose}
          className="w-full rounded-full bg-yellow-400 hover:bg-yellow-300 text-indigo-950 font-bold"
        >
          Done
        </Button>
      </div>
    </div>
  );
};

export default AlertModal;