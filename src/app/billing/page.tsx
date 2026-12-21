import { db } from '@/db';
import { patients, prescriptions } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { requirePermission, getCurrentUserRole, getSecurityConfig, getCurrentUser } from '@/lib/auth';
import { getBillingSummary } from './actions';
import { BillingDashboard } from './BillingDashboard';
import { getSecurityAlerts } from '@/lib/security-engine';
import Link from 'next/link';
import { FileText, Users, BarChart3, Settings, Receipt, ChevronLeft, Bed, FlaskConical, CalendarCheck, Pill, Layers } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { UserProfileMenu } from '@/components/UserProfileMenu';
import { SecurityAlertBell } from '@/components/SecurityAlertBell';
import { LockDeskButton } from '@/components/LockDeskButton';
import { PrivacyShield } from '@/components/PrivacyShield';
import { MedScriptSymbol } from '@/components/MedScriptSymbol';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ patientId?: string; prescriptionId?: string; admissionId?: string; q?: string; status?: string }>;
}) {
  await requirePermission('billing:view', '/billing');
  const [{ securityEnabled }, role, currentUser, resolvedParams, securityAlertsData] = await Promise.all([
    getSecurityConfig(),
    getCurrentUserRole(),
    getCurrentUser(),
    searchParams,
    getSecurityAlerts({ unacknowledgedOnly: false, limit: 30 }),
  ]);

  const patientIdNum = resolvedParams?.patientId ? parseInt(resolvedParams.patientId, 10) : null;
  const prescriptionIdNum = resolvedParams?.prescriptionId ? parseInt(resolvedParams.prescriptionId, 10) : null;
  const admissionIdNum = resolvedParams?.admissionId ? parseInt(resolvedParams.admissionId, 10) : null;

  let initialPatientData = null;
  if (patientIdNum) {
    const p = await db.query.patients.findFirst({
      where: eq(patients.id, patientIdNum),
    });
    if (p) {
      initialPatientData = p;
    }
  }

  let initialIpdBreakdown = null;
  if (admissionIdNum) {
    const { getIpdBillingSummaryAction } = await import('@/app/ipd/billing-actions');
    const ipdRes = await getIpdBillingSummaryAction(admissionIdNum);
    if (ipdRes.success && ipdRes.breakdown) {
      initialIpdBreakdown = ipdRes.breakdown;
      if (!initialPatientData && ipdRes.breakdown.patientId) {
        const p = await db.query.patients.findFirst({
          where: eq(patients.id, ipdRes.breakdown.patientId),
        });
        if (p) initialPatientData = p;
      }
    }
  }

  const summary = await getBillingSummary({
    query: resolvedParams?.q,
    status: resolvedParams?.status,
  });

  const clinicSettings = await db.query.clinicSettings.findFirst();

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50/70 via-background to-teal-50/40 print:bg-white">
      {/* Navbar */}
      <nav className="bg-white/95 backdrop-blur-md border-b shadow-xs sticky top-0 z-10">
        <div className="h-1 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500" />
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2 text-slate-600 hover:text-slate-900 transition-colors">
              <ChevronLeft className="w-5 h-5" />
            </Link>
            <Link href="/" className="flex items-center gap-2.5 group">
              <MedScriptSymbol size="sm" variant="emerald" />
              <div className="w-8 h-8 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg flex items-center justify-center shadow-xs shrink-0">
                <Receipt className="text-white w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-bold text-slate-900 tracking-tight whitespace-nowrap">MedScript OPD</span>
                  <span className="hidden 2xl:inline-flex text-xs bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full font-semibold border border-emerald-200">
                    OPD & IPD Billing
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
            <div className="hidden 2xl:flex items-center gap-2">
              <Link href="/appointments">
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600">
                  <CalendarCheck className="w-4 h-4 text-blue-600" /> Queue
                </Button>
              </Link>
              <Link href="/inventory">
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600">
                  <Pill className="w-4 h-4 text-emerald-600" /> Pharmacy
                </Button>
              </Link>
              <Link href="/patients">
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600">
                  <Users className="w-4 h-4" /> Patients
                </Button>
              </Link>
              <Link href="/ipd">
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600">
                  <Bed className="w-4 h-4 text-purple-600" /> IPD
                </Button>
              </Link>
              <Link href="/labs">
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600">
                  <FlaskConical className="w-4 h-4 text-indigo-600" /> Labs
                </Button>
              </Link>
              <Link href="/reports">
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600">
                  <BarChart3 className="w-4 h-4 text-blue-600" /> Reports
                </Button>
              </Link>
              <Link href="/daybook">
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-emerald-700 hover:bg-emerald-50">
                  <Layers className="w-4 h-4 text-emerald-600" /> Daybook Audit
                </Button>
              </Link>
              <Link href="/settings">
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600">
                  <Settings className="w-4 h-4" /> Settings
                </Button>
              </Link>
            </div>
            {securityEnabled && <LockDeskButton />}
          </div>
        </div>
      </nav>

      <main className="container mx-auto px-4 py-8 max-w-6xl">
        <BillingDashboard
          summary={summary}
          userRole={role}
          initialPatientId={patientIdNum}
          initialPrescriptionId={prescriptionIdNum}
          initialAdmissionId={admissionIdNum}
          initialIpdBreakdown={initialIpdBreakdown}
          initialPatientData={initialPatientData}
        />
      </main>
    </div>
  );
}
