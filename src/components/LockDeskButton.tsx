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
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200/90 text-xs font-semibold text-slate-700 hover:text-red-700 hover:bg-red-50 hover:border-red-200 transition-colors shadow-2xs disabled:opacity-50 h-8"
    >
      <Lock className="w-3.5 h-3.5 text-slate-500" />
      <span className="hidden sm:inline">{isPending ? 'Locking...' : 'Lock Desk'}</span>
    </button>
  );
}
