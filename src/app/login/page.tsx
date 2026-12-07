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
    <div className="min-h-screen bg-gradient-to-br from-sky-100 via-indigo-50/50 to-emerald-100 flex flex-col justify-center items-center p-4 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-28 -left-28 w-96 h-96 rounded-full bg-sky-300/35 blur-3xl" />
      <div className="pointer-events-none absolute top-1/3 -right-24 w-80 h-80 rounded-full bg-violet-300/25 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 -right-24 w-96 h-96 rounded-full bg-emerald-300/35 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 left-1/4 w-72 h-72 rounded-full bg-amber-200/25 blur-3xl" />
      {/* Offline-first status bar */}
      <div className="relative z-10 mb-4 flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-white/90 border border-sky-200 shadow-sm text-xs text-sky-900 font-semibold backdrop-blur">
        <span className="w-2 h-2 rounded-full bg-emerald-600" />
        <Wifi className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
        <span>Offline Sovereign EMR</span>
        <span className="text-slate-300">•</span>
        <span className="text-teal-700">Encrypted Local LAN</span>
        <span className="text-slate-300">•</span>
        <span className="text-sky-700">No Internet Required</span>
      </div>

      <Suspense
        fallback={
          <div className="w-full max-w-md mx-auto p-12 bg-card rounded-2xl shadow-md text-center space-y-3 border border-border">
            <Loader2 className="w-8 h-8 text-slate-600 animate-spin mx-auto" />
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

      <div className="relative z-10 mt-5 text-center flex flex-col items-center gap-2">
        <Link
          href="/trust"
          className="inline-flex items-center gap-1.5 text-xs text-teal-700 hover:text-teal-900 font-semibold hover:underline transition-colors bg-white/90 px-3.5 py-1.5 rounded-full border border-teal-200 shadow-sm"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
          Browser security warning? Fix SSL Certificate Trust →
        </Link>
        <span className="text-[11px] text-slate-400 font-medium">
          MedScript OPD &bull; Sovereign Hospital Information Management System
        </span>
      </div>
    </div>
  );
}
