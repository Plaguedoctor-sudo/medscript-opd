import React from 'react';
import Link from 'next/link';
import { db } from '@/db';
import { requirePermission, getCurrentUserRole, getSecurityConfig, getCurrentUser } from '@/lib/auth';
import { getEcgRecordsAction, getXrayRecordsAction, getDiagnosticsStatsAction } from './actions';
import { DiagnosticsDashboard } from './DiagnosticsDashboard';
import { getSecurityAlerts } from '@/lib/security-engine';
import {
  Activity,
  ChevronLeft,
  Users,
  CalendarCheck,
  FlaskConical,
  Receipt,
  Bed,
  Pill,
  Cctv,
  ScanLine,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { UserProfileMenu } from '@/components/UserProfileMenu';
import { SecurityAlertBell } from '@/components/SecurityAlertBell';
import { PrivacyShield } from '@/components/PrivacyShield';
import { MedScriptSymbol } from '@/components/MedScriptSymbol';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function DiagnosticsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; q?: string; urgency?: string }>;
}) {
  const role = await requirePermission('diagnostic:view', '/diagnostics');
  const [{ securityEnabled }, currentUser, resolvedParams, securityAlertsData] = await Promise.all([
    getSecurityConfig(),
    getCurrentUser(),
    searchParams,
    getSecurityAlerts({ unacknowledgedOnly: false, limit: 30 }),
  ]);

  const activeTab = (resolvedParams?.tab === 'ecg' ? 'ecg' : 'xray') as 'xray' | 'ecg';
  const query = resolvedParams?.q;
  const urgency = (resolvedParams?.urgency as 'ALL' | 'URGENT' | 'ROUTINE') || 'ALL';

  const [ecgRecords, xrayRecords, stats, clinicSettings] = await Promise.all([
    getEcgRecordsAction({ query, urgency, limit: 50 }),
    getXrayRecordsAction({ query, urgency, limit: 50 }),
    getDiagnosticsStatsAction(),
    db.query.clinicSettings.findFirst(),
  ]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50/70 via-background to-teal-50/40 print:bg-white">
      {/* Top Navbar */}
      <nav className="bg-white/95 backdrop-blur-md border-b shadow-xs sticky top-0 z-10">
        <div className="h-1 w-full bg-gradient-to-r from-cyan-500 via-sky-500 to-indigo-600" />
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-2 text-slate-600 hover:text-slate-900 transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </Link>
            <Link href="/" className="flex items-center gap-2.5 group">
              <MedScriptSymbol size="sm" variant="brand" />
              <div className="w-8 h-8 bg-gradient-to-br from-sky-500 to-blue-600 rounded-xl flex items-center justify-center shadow-xs">
                <ScanLine className="w-4 h-4 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-bold text-slate-900 tracking-tight whitespace-nowrap">
                    ECG &amp; Radiology
                  </span>
                  <span className="hidden 2xl:inline-flex text-xs bg-sky-50 text-sky-700 px-2 py-0.5 rounded-full font-semibold border border-sky-200">
                    Diagnostics
                  </span>
                </div>
                {clinicSettings?.clinicName && (
                  <div className="text-[11px] text-slate-500 font-medium leading-none">
                    {clinicSettings.clinicName}
                  </div>
                )}
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            <UserProfileMenu user={currentUser} role={role} securityEnabled={securityEnabled} />
            <PrivacyShield />
            <SecurityAlertBell initialStats={securityAlertsData} />

            <div className="hidden 2xl:flex items-center gap-1.5">
              <Link href="/appointments">
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600">
                  <CalendarCheck className="w-4 h-4 text-blue-600" /> Queue
                </Button>
              </Link>
              <Link href="/patients">
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600">
                  <Users className="w-4 h-4" /> Patients
                </Button>
              </Link>
              <Link href="/labs">
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600">
                  <FlaskConical className="w-4 h-4 text-indigo-600" /> Labs
                </Button>
              </Link>
              <Link href="/ipd">
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600">
                  <Bed className="w-4 h-4 text-purple-600" /> IPD
                </Button>
              </Link>
              <Link href="/billing">
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600">
                  <Receipt className="w-4 h-4 text-emerald-600" /> Billing
                </Button>
              </Link>
              <Link href="/cctv">
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-indigo-700">
                  <Cctv className="w-4 h-4 text-indigo-600" /> CCTV
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Container */}
      <main className="container mx-auto px-4 py-6 max-w-7xl">
        <DiagnosticsDashboard
          initialTab={activeTab}
          ecgRecords={ecgRecords}
          xrayRecords={xrayRecords}
          stats={stats}
          clinicSettings={clinicSettings}
          userRole={role}
          initialQuery={query}
          initialUrgency={urgency}
        />
      </main>
    </div>
  );
}
