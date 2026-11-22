import { Suspense } from 'react';
import { getSecurityConfig, isAuthenticated } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, Loader2, Wifi } from 'lucide-react';
import { LoginForm } from './LoginForm';
import { getActiveStaffUsersForLogin, getSetupStatus } from './actions';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string; switch?: string; error?: string }>;
}) {
  const {
    securityEnabled,
    doctorName,
    clinicName,
    pinConfigured,
    staffPinConfigured,
    isDoctorPinActive24h,
    isStaffPinActive24h,
    doctorPinHoursRemaining,
    staffPinHoursRemaining,
  } = await getSecurityConfig();
  const authenticated = await isAuthenticated();
  const params = await searchParams;
  const redirectTarget = params?.redirect || '/';
  const isSwitchingAccount = params?.switch === 'true';
  const initialError = params?.error;

  const [staffUsers, setupStatus] = await Promise.all([
    getActiveStaffUsersForLogin(),
    getSetupStatus(),
  ]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-blue-50/50 to-indigo-50/40 flex flex-col justify-center items-center p-4">
      {/* Offline-first status bar */}
      <div className="mb-4 flex items-center gap-2.5 px-4 py-2 rounded-full bg-white/95 border border-slate-200/90 shadow-2xs text-xs text-slate-700 font-semibold backdrop-blur-sm">
        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        <Wifi className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        <span>Offline Sovereign EMR</span>
        <span className="text-slate-300">•</span>
        <span className="text-slate-500 font-normal">Encrypted Local LAN</span>
        <span className="text-slate-300">•</span>
        <span className="text-indigo-600 font-medium">No Internet Required</span>
      </div>

      <Suspense
        fallback={
          <div className="w-full max-w-md mx-auto p-12 bg-white rounded-3xl shadow-xl text-center space-y-3 border border-slate-100">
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
          pinConfigured={pinConfigured}
          staffPinConfigured={staffPinConfigured}
          isDoctorPinActive24h={isDoctorPinActive24h}
          isStaffPinActive24h={isStaffPinActive24h}
          doctorPinHoursRemaining={doctorPinHoursRemaining}
          staffPinHoursRemaining={staffPinHoursRemaining}
          initialRedirectUrl={redirectTarget}
          initialError={initialError}
        />
      </Suspense>

      <div className="mt-5 text-center flex flex-col items-center gap-2">
        <Link
          href="/trust"
          className="inline-flex items-center gap-1.5 text-xs text-blue-700 hover:text-blue-900 font-semibold hover:underline transition-colors bg-white/90 px-3.5 py-1.5 rounded-full border border-blue-200/80 shadow-2xs"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
          Browser security warning? Fix SSL Certificate Trust →
        </Link>
        <span className="text-[11px] text-slate-400 font-medium">
          MedScript OPD &bull; Sovereign Hospital Information Management System
        </span>
      </div>
    </div>
  );
}
