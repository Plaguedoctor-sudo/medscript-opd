import { Suspense } from 'react';
import { getSecurityConfig, isAuthenticated } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, Loader2 } from 'lucide-react';
import { LoginForm } from './LoginForm';
import { getActiveStaffUsersForLogin, getSetupStatus } from './actions';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string; switch?: string }>;
}) {
  const { securityEnabled, doctorName, clinicName } = await getSecurityConfig();
  const authenticated = await isAuthenticated();
  const params = await searchParams;
  const redirectTarget = params?.redirect || '/';
  const isSwitchingAccount = params?.switch === 'true';

  // If already authenticated and not explicitly switching accounts, go to destination
  if (authenticated && !isSwitchingAccount && securityEnabled) {
    redirect(redirectTarget);
  }

  const [staffUsers, setupStatus] = await Promise.all([
    getActiveStaffUsersForLogin(),
    getSetupStatus(),
  ]);

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col justify-center items-center p-4">
      <Suspense
        fallback={
          <div className="w-full max-w-md mx-auto p-12 bg-white rounded-3xl shadow-xl text-center space-y-3">
            <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mx-auto" />
            <p className="text-xs text-slate-500 font-medium">Loading Consultation Desk...</p>
          </div>
        }
      >
        <LoginForm
          doctorName={setupStatus.doctorName || doctorName}
          clinicName={clinicName}
          initialStaffUsers={staffUsers}
          setupRequired={setupStatus.setupRequired}
          initialRedirectUrl={redirectTarget}
        />
      </Suspense>
      <div className="mt-5 text-center flex flex-col items-center gap-2">
        <Link
          href="/trust"
          className="inline-flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 font-medium hover:underline transition-colors bg-white/80 px-3 py-1.5 rounded-full border border-blue-100 shadow-2xs"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
          Browser security warning? Download &amp; Trust SSL Certificate
        </Link>
        <span className="text-[11px] text-slate-400">
          MedScript OPD • Multi-Role Sovereign Hospital Information Management System
        </span>
      </div>
    </div>
  );
}
