'use client';

import { useTransition } from 'react';
import { lockDeskAction } from '@/app/login/actions';
import { sanitizeClientSession } from '@/lib/client-security';
import { Lock } from 'lucide-react';

export function LockDeskButton() {
  const [isPending, startTransition] = useTransition();

  const handleLock = () => {
    startTransition(async () => {
      await sanitizeClientSession({ clearDrafts: false });
      await lockDeskAction();
    });
  };

  return (
    <button
      type="button"
      onClick={handleLock}
      disabled={isPending}
      title="Lock Consultation Desk"
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200/80 bg-rose-50/60 text-xs font-semibold text-rose-700 hover:text-white hover:bg-gradient-to-r hover:from-rose-600 hover:to-pink-600 hover:border-rose-600 transition-all shadow-2xs disabled:opacity-50 h-8 cursor-pointer"
    >
      <Lock className="w-3.5 h-3.5" />
      <span className="hidden sm:inline">{isPending ? 'Locking...' : 'Lock Desk'}</span>
    </button>
  );
}
