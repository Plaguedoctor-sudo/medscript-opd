import { db } from "@/db";
import { prescriptions, patients, ipdAdmissions, labReports, appointments, pharmacyInventory, ecgRecords, xrayRecords } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { IconBadge } from "@/components/ui/icon-badge";
import { MedScriptSymbol } from "@/components/MedScriptSymbol";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import Link from "next/link";
import { PlusCircle, Settings, Users, FileText, AlertCircle, Edit, ExternalLink, BarChart3, Receipt, MessageCircle, Bed, FlaskConical, CalendarCheck, Pill, ShieldAlert, ShieldCheck, UserPlus, Activity, Wrench, Cctv, PackagePlus, Layers, ScanLine, Stethoscope, Building2, Phone, User, ArrowUpRight, Clock }  from "lucide-react";
import { DashboardSearch } from "@/components/DashboardSearch";
import { formatDate } from "@/lib/utils";
import { requireAuth, getSecurityConfig, getCurrentUserRole, getCurrentUser, canDo } from "@/lib/auth";
import { Patient } from "@/types";
import { LockDeskButton } from "@/components/LockDeskButton";
import { PrivacyShield } from "@/components/PrivacyShield";
import { UserProfileMenu } from "@/components/UserProfileMenu";
import { SecurityAlertBell } from "@/components/SecurityAlertBell";
import { DoctorSecurityBanner } from "@/components/DoctorSecurityBanner";
import { LockdownBanner } from "@/components/LockdownBanner";
import { getSecurityAlerts, getLockdownStatus } from "@/lib/security-engine";
import { getCctvStats } from "@/app/cctv/actions";
import { decryptPhi } from "@/lib/crypto-storage";
import { decryptPatientFields, matchesPatientQuery } from "@/lib/patient-phi";

interface ConsultationRow {
  id: number;
  patientId: number;
  createdAt: Date | null;
  diagnosis: string | null;
  patient: {
    name: string;
    age: number;
    gender: string;
    regNo?: string | null;
  };
}

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; unauthorized?: string }>;
}) {
  await requireAuth('/');
  const [{ securityEnabled }, role, currentUser, resolvedParams, securityAlertsData, lockdownStatus] = await Promise.all([
    getSecurityConfig(),
    getCurrentUserRole(),
    getCurrentUser(),
    searchParams,
    getSecurityAlerts({ unacknowledgedOnly: false, limit: 30 }),
    getLockdownStatus(),
  ]);
  const query = resolvedParams?.q;
  const unauthorized = resolvedParams?.unauthorized;
  const clean = query ? query.trim() : "";

  // Fetch prescriptions with patient data and decrypt PHI before filtering so encrypted fields match
  const rawResults = await db
    .select({
      id: prescriptions.id,
      patientId: prescriptions.patientId,
      createdAt: prescriptions.createdAt,
      diagnosis: prescriptions.diagnosis,
      patient: {
        name: patients.name,
        age: patients.age,
        gender: patients.gender,
        regNo: patients.regNo,
        phone: patients.phone,
        abhaId: patients.abhaId,
      },
    })
    .from(prescriptions)
    .innerJoin(patients, eq(prescriptions.patientId, patients.id))
    .orderBy(desc(prescriptions.createdAt))
    .limit(clean ? 250 : 25);

  const decryptedResults = rawResults.map((row) => ({
    id: row.id,
    patientId: row.patientId,
    createdAt: row.createdAt,
    diagnosis: decryptPhi(row.diagnosis),
    patient: decryptPatientFields(row.patient),
  }));

  const results = (
    clean
      ? decryptedResults.filter((row) =>
          matchesPatientQuery(row.patient, clean, [row.diagnosis])
        )
      : decryptedResults
  ).slice(0, 25);

  // If search query is present, also fetch matching patients directly from patients directory
  const matchingPatients = clean
    ? ((await db
        .select()
        .from(patients)
        .orderBy(desc(patients.createdAt)))
        .map((p) => decryptPatientFields(p))
        .filter((p) => matchesPatientQuery(p, clean))
        .slice(0, 12) as Patient[])
    : [];

  const todayStr = new Date().toISOString().split('T')[0];

  const [totalPatients, totalPrescriptions, activeIpdAdmissions, totalLabReports, todayAppointments, inventoryItems, settings, cctvStats, totalEcgRecords, totalXrayRecords] = await Promise.all([
    db.select({ id: patients.id }).from(patients),
    db.select({ id: prescriptions.id }).from(prescriptions),
    db.select({ id: ipdAdmissions.id }).from(ipdAdmissions).where(eq(ipdAdmissions.status, 'ADMITTED')),
    db.select({ id: labReports.id }).from(labReports),
    db.select({ id: appointments.id, status: appointments.status }).from(appointments).where(eq(appointments.appointmentDate, todayStr)),
    db.select({ id: pharmacyInventory.id, currentStock: pharmacyInventory.quantityInStock, minStockLevel: pharmacyInventory.minThreshold }).from(pharmacyInventory),
    db.query.clinicSettings.findFirst(),
    getCctvStats(),
    db.select({ id: ecgRecords.id }).from(ecgRecords),
    db.select({ id: xrayRecords.id }).from(xrayRecords),
  ]);

  const waitingQueueCount = todayAppointments.filter((a) => a.status === 'WAITING' || a.status === 'BOOKED').length;
  const lowStockCount = inventoryItems.filter((i) => i.currentStock <= i.minStockLevel).length;
  const totalDiagnosticStudies = totalEcgRecords.length + totalXrayRecords.length;

  const typedResults = results as ConsultationRow[];
  const PHI_FAILED_MARKER = '[Encrypted PHI - Decryption Failed]';
  const phiDecryptionFailed = decryptedResults.some((r) =>
    r.diagnosis?.includes(PHI_FAILED_MARKER) ||
    JSON.stringify(r.patient).includes(PHI_FAILED_MARKER)
  );

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50/60 via-background to-emerald-50/40">
      {phiDecryptionFailed && (
        <div role="alert" className="bg-red-700 text-white px-4 py-3 text-xs font-semibold shadow-sm">
          <div className="container mx-auto max-w-[1440px] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>
              PHI KEY MISMATCH: some stored patient and prescription fields cannot be decrypted with
              the current key and display as &ldquo;{PHI_FAILED_MARKER}&rdquo;. Do not rely on those
              values — restore the original PHI key before clinical use
              (verify with <code>scripts/verify-phi-key.ts</code>).
            </span>
          </div>
        </div>
      )}
      {/* Navbar */}
      <nav className="bg-card/95 backdrop-blur-md border-b border-border shadow-2xs sticky top-0 z-30 w-full">
        <div className="h-1 w-full bg-gradient-to-r from-blue-600 via-cyan-500 via-emerald-500 to-amber-500" />
        <div className="container mx-auto px-4 h-16 flex items-center justify-between max-w-[1440px] gap-2">
          <Link href="/" className="flex items-center gap-2.5 shrink-0 min-w-0 group">
            <MedScriptSymbol size="md" variant="brand" />
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="text-lg sm:text-xl font-extrabold bg-gradient-to-r from-blue-800 via-teal-700 to-emerald-700 bg-clip-text text-transparent tracking-tight whitespace-nowrap">
                  MedScript <span className="font-bold">OPD</span>
                </span>
                <span className="hidden md:inline-flex items-center gap-1 text-[11px] bg-gradient-to-r from-emerald-50 to-teal-50 text-emerald-800 border border-emerald-300 px-2.5 py-0.5 rounded-full font-bold whitespace-nowrap shadow-2xs">
                  <ShieldCheck className="w-3 h-3 text-emerald-600" /> Sovereign EMR
                </span>
              </div>
              {settings?.doctorName && (
                <div className="text-[11px] text-slate-500 font-medium leading-none truncate max-w-[180px] sm:max-w-xs flex items-center gap-1 mt-0.5">
                  <Stethoscope className="w-3 h-3 text-slate-400 shrink-0" />
                  <span>{settings.doctorName}</span>
                  {settings.clinicName && (
                    <>
                      <span className="text-slate-300">•</span>
                      <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                      <span className="truncate">{settings.clinicName}</span>
                    </>
                  )}
                </div>
              )}
            </div>
          </Link>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Quick operational navigation shortcuts for wide screens */}
            <div className="hidden xl:flex items-center gap-0.5">
              <Link href="/appointments">
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600 hover:text-slate-950 hover:bg-slate-100 rounded-lg h-8 px-2.5 font-medium transition-colors">
                  <span className="w-5 h-5 rounded-md bg-sky-100 flex items-center justify-center text-sky-700"><CalendarCheck className="w-3.5 h-3.5" /></span> Queue
                </Button>
              </Link>
              <Link href="/patients">
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600 hover:text-slate-950 hover:bg-slate-100 rounded-lg h-8 px-2.5 font-medium transition-colors">
                  <span className="w-5 h-5 rounded-md bg-violet-100 flex items-center justify-center text-violet-700"><Users className="w-3.5 h-3.5" /></span> Patients
                </Button>
              </Link>
              <Link href="/inventory">
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600 hover:text-slate-950 hover:bg-slate-100 rounded-lg h-8 px-2.5 font-medium transition-colors">
                  <span className="w-5 h-5 rounded-md bg-emerald-100 flex items-center justify-center text-emerald-700"><Pill className="w-3.5 h-3.5" /></span> Pharmacy
                </Button>
              </Link>
              {(role === 'admin_doctor' || role === 'doctor' || role === 'nurse' || role === 'receptionist') && (
                <Link href="/ipd">
                  <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600 hover:text-slate-950 hover:bg-slate-100 rounded-lg h-8 px-2.5 font-medium transition-colors">
                    <span className="w-5 h-5 rounded-md bg-purple-100 flex items-center justify-center text-purple-700"><Bed className="w-3.5 h-3.5" /></span> IPD
                  </Button>
                </Link>
              )}
              {(role === 'admin_doctor' || role === 'doctor' || role === 'nurse' || role === 'lab_technician') && (
                <Link href="/labs">
                  <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600 hover:text-slate-950 hover:bg-slate-100 rounded-lg h-8 px-2.5 font-medium transition-colors">
                    <span className="w-5 h-5 rounded-md bg-amber-100 flex items-center justify-center text-amber-700"><FlaskConical className="w-3.5 h-3.5" /></span> Labs
                  </Button>
                </Link>
              )}
              {(role === 'admin_doctor' || role === 'doctor' || role === 'receptionist') && (
                <Link href="/billing">
                  <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600 hover:text-slate-950 hover:bg-slate-100 rounded-lg h-8 px-2.5 font-medium transition-colors">
                    <span className="w-5 h-5 rounded-md bg-indigo-100 flex items-center justify-center text-indigo-700"><Receipt className="w-3.5 h-3.5" /></span> Billing
                  </Button>
                </Link>
              )}
            </div>

            <UserProfileMenu user={currentUser} role={role} securityEnabled={securityEnabled} />
            <PrivacyShield />
            <SecurityAlertBell initialStats={securityAlertsData} />

            {/* Primary action button — role-contextual */}
            {(role === 'admin_doctor' || role === 'doctor') ? (
              <Link href="/prescription/new">
                <Button size="sm" className="gap-1.5 text-xs bg-gradient-to-r from-[#0b3c5d] to-[#0e7490] hover:from-[#0a3552] hover:to-[#0c637d] text-white shadow-sm font-semibold rounded-lg h-8 px-3.5 transition-all">
                  <PlusCircle className="w-3.5 h-3.5" /> <span className="hidden sm:inline">New Consultation</span><span className="sm:hidden">New Rx</span>
                </Button>
              </Link>
            ) : role === 'pharmacist' ? (
              <Link href="/pharmacy">
                <Button size="sm" variant="outline" className="gap-1.5 text-xs text-emerald-800 border-emerald-300 bg-emerald-50 hover:bg-emerald-100 font-semibold h-8 px-3 rounded-lg shadow-2xs">
                  <Pill className="w-3.5 h-3.5 text-emerald-600" /> <span className="hidden sm:inline">Pharmacy Dispense</span><span className="sm:hidden">Dispense</span>
                </Button>
              </Link>
            ) : role === 'manager' ? (
              <Link href="/manager">
                <Button size="sm" variant="outline" className="gap-1.5 text-xs text-orange-800 border-orange-300 bg-orange-50 hover:bg-orange-100 font-semibold h-8 px-3 rounded-lg shadow-2xs">
                  <Wrench className="w-3.5 h-3.5 text-orange-600" /> <span className="hidden sm:inline">Stores &amp; Assets</span><span className="sm:hidden">Stores</span>
                </Button>
              </Link>
            ) : role === 'nurse' ? (
              <Link href="/ipd">
                <Button size="sm" variant="outline" className="gap-1.5 text-xs text-rose-800 border-rose-300 bg-rose-50 hover:bg-rose-100 font-semibold h-8 px-3 rounded-lg shadow-2xs">
                  <Bed className="w-3.5 h-3.5 text-rose-600" /> <span className="hidden sm:inline">IPD Ward</span><span className="sm:hidden">Ward</span>
                </Button>
              </Link>
            ) : role === 'receptionist' ? (
              <Link href="/patients">
                <Button size="sm" variant="outline" className="gap-1.5 text-xs text-cyan-800 border-cyan-300 bg-cyan-50 hover:bg-cyan-100 font-semibold h-8 px-3 rounded-lg shadow-2xs">
                  <Users className="w-3.5 h-3.5 text-cyan-600" /> <span className="hidden sm:inline">Patient Intake</span><span className="sm:hidden">Intake</span>
                </Button>
              </Link>
            ) : role === 'lab_technician' ? (
              <Link href="/labs">
                <Button size="sm" variant="outline" className="gap-1.5 text-xs text-amber-800 border-amber-300 bg-amber-50 hover:bg-amber-100 font-semibold h-8 px-3 rounded-lg shadow-2xs">
                  <FlaskConical className="w-3.5 h-3.5 text-amber-600" /> <span className="hidden sm:inline">Lab Reports</span><span className="sm:hidden">Labs</span>
                </Button>
              </Link>
            ) : null}
            {securityEnabled && <LockDeskButton />}
          </div>
        </div>
      </nav>


      <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 max-w-[1440px]">
        {/* Breach Containment & Deception Lockdown Banner */}
        <LockdownBanner initialStatus={lockdownStatus} userRole={role} />

        {/* Doctor Threat & Security Anomaly Banner */}
        <DoctorSecurityBanner
          activeAlerts={securityAlertsData.alerts.filter((a) => a.acknowledgedAt === null)}
        />

        {/* Role Access Warning Banner */}
        {(unauthorized === 'clinical_doctor_required' || unauthorized?.startsWith('access_denied_role_')) && (
          <div className="mb-6 p-4 bg-amber-50 border border-amber-300 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-900 shadow-2xs animate-in fade-in">
            <Link
              href={`/login?switch=true&redirect=${encodeURIComponent('/prescription/new')}`}
              className="flex items-center gap-3 flex-1 group hover:opacity-90 transition-opacity"
              title="Click warning sign to sign in with doctor credentials"
            >
              <div className="p-2 bg-amber-100 rounded-lg shrink-0 text-amber-700 group-hover:bg-amber-200 transition-colors">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
              </div>
              <div>
                <p className="font-semibold text-sm flex items-center gap-2">
                  <span>Elevated Authorization Required</span>
                  <span className="text-[10px] bg-amber-200 text-amber-900 px-1.5 py-0.5 rounded font-mono font-bold">
                    Click to Unlock
                  </span>
                </p>
                <p className="text-xs text-amber-800 mt-0.5">
                  This clinical action is restricted for your active role ({role}). Admin Doctor or Consulting Physician credentials are required. Click here or use the button to switch accounts.
                </p>
              </div>
            </Link>
            <Link href={`/login?switch=true&redirect=${encodeURIComponent('/prescription/new')}`}>
              <Button size="sm" className="bg-amber-600 hover:bg-amber-700 text-white text-xs shrink-0">
                Switch Account
              </Button>
            </Link>
          </div>
        )}

        {/* Security Warning Banner if Desk Security is Inactive */}
        {!securityEnabled && (
          <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-rose-950 shadow-2xs">
            <div className="flex items-center gap-3">
              <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
              <div>
                <p className="font-semibold text-sm">Consultation Desk Security is Disabled</p>
                <p className="text-xs text-rose-800">
                  Anyone on your local network (LAN / Wi-Fi) has unauthenticated administrative access to all patient medical records. Configure a Master Passcode and enable Multi-Profile Security.
                </p>
              </div>
            </div>
            <Link href="/settings">
              <Button size="sm" className="bg-rose-600 hover:bg-rose-700 text-white text-xs shrink-0 gap-1.5">
                <ShieldCheck className="w-4 h-4" /> Secure Clinic Now
              </Button>
            </Link>
          </div>
        )}

        {/* Setup Banner if Settings are Empty */}
        {!settings && (
          <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-900">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
              <div>
                <p className="font-semibold text-sm">Clinic Details Not Configured</p>
                <p className="text-xs text-amber-800">
                  Set up your doctor name, registration number, clinic logo, and contact info so they appear on prescription headers.
                </p>
              </div>
            </div>
            <Link href="/settings">
              <Button size="sm" variant="outline" className="bg-white border-amber-300 hover:bg-amber-100 text-amber-900 shrink-0">
                Setup Clinic Profile
              </Button>
            </Link>
          </div>
        )}

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-5 2xl:grid-cols-10 gap-3 mb-7">
          <Link href="/appointments" className="block group">
            <Card className="bg-gradient-to-br from-sky-100/90 via-sky-50/70 to-white ring-sky-200/80 hover:ring-sky-300 hover:shadow-md transition-all cursor-pointer h-full rounded-xl">
              <CardContent className="pt-3.5 pb-3.5 px-3.5 flex flex-col justify-between h-full">
                <div className="flex items-center justify-between mb-2">
                  <IconBadge icon={CalendarCheck} tone="sky" size="sm" />
                  <span className="text-[10px] font-semibold text-slate-500 flex items-center gap-0.5 group-hover:text-slate-800">
                    QUEUE <ArrowUpRight className="w-3 h-3" />
                  </span>
                </div>
                <div className="flex-1 flex flex-col justify-end">
                  <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">OPD Queue</p>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <h3 className="text-xl font-bold text-slate-900">{todayAppointments.length}</h3>
                    <span className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 font-semibold px-1.5 py-0.2 rounded">
                      {waitingQueueCount} wait
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>

          <Link href="/patients" className="block group">
            <Card className="bg-gradient-to-br from-violet-100/90 via-violet-50/70 to-white ring-violet-200/80 hover:ring-violet-300 hover:shadow-md transition-all cursor-pointer h-full rounded-xl">
              <CardContent className="pt-3.5 pb-3.5 px-3.5 flex flex-col justify-between h-full">
                <div className="flex items-center justify-between mb-2">
                  <IconBadge icon={Users} tone="violet" size="sm" />
                  <span className="text-[10px] font-semibold text-slate-500 flex items-center gap-0.5 group-hover:text-slate-800">
                    REGISTRY <ArrowUpRight className="w-3 h-3" />
                  </span>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">Patients</p>
                  <h3 className="text-xl font-bold text-slate-900 mt-0.5">{totalPatients.length}</h3>
                </div>
              </CardContent>
            </Card>
          </Link>

          <Link href="/inventory" className="block group">
            <Card className="bg-gradient-to-br from-emerald-100/90 via-emerald-50/70 to-white ring-emerald-200/80 hover:ring-emerald-300 hover:shadow-md transition-all cursor-pointer h-full rounded-xl">
              <CardContent className="pt-3.5 pb-3.5 px-3.5 flex flex-col justify-between h-full">
                <div className="flex items-center justify-between mb-2">
                  <IconBadge icon={Pill} tone="emerald" size="sm" />
                  <span className="text-[10px] font-semibold text-slate-500 flex items-center gap-0.5 group-hover:text-slate-800">
                    STOCKS <ArrowUpRight className="w-3 h-3" />
                  </span>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">Pharmacy</p>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <h3 className="text-xl font-bold text-slate-900">{inventoryItems.length}</h3>
                    {lowStockCount > 0 ? (
                      <span className="text-[10px] font-semibold text-rose-800 bg-rose-50 border border-rose-200 px-1.5 py-0.2 rounded">
                        {lowStockCount} low
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded">
                        OK
                      </span>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>

          <Link href="/ipd" className="block group">
            <Card className="bg-gradient-to-br from-purple-100/90 via-purple-50/70 to-white ring-purple-200/80 hover:ring-purple-300 hover:shadow-md transition-all cursor-pointer h-full rounded-xl">
              <CardContent className="pt-3.5 pb-3.5 px-3.5 flex flex-col justify-between h-full">
                <div className="flex items-center justify-between mb-2">
                  <IconBadge icon={Bed} tone="purple" size="sm" />
                  <span className="text-[10px] font-semibold text-slate-500 flex items-center gap-0.5 group-hover:text-slate-800">
                    INPATIENT <ArrowUpRight className="w-3 h-3" />
                  </span>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">Active IPD</p>
                  <h3 className="text-xl font-bold text-slate-900 mt-0.5">{activeIpdAdmissions.length}</h3>
                </div>
              </CardContent>
            </Card>
          </Link>

          {/* ICU Devices Telemetry Card */}
          <Link href="/ipd/monitoring" className="block group">
            <Card className="bg-gradient-to-br from-rose-100/90 via-rose-50/70 to-white ring-rose-200/80 hover:ring-rose-300 hover:shadow-md transition-all cursor-pointer h-full rounded-xl">
              <CardContent className="pt-3.5 pb-3.5 px-3.5 flex flex-col justify-between h-full">
                <div className="flex items-center justify-between mb-2">
                  <IconBadge icon={Activity} tone="rose" size="sm" />
                  <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-full flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" /> LIVE
                  </span>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">ICU Telemetry</p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <h3 className="text-xl font-bold text-slate-900">6 Beds</h3>
                    <span className="text-[10px] font-medium text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.2 rounded">
                      Active
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>

          <Link href="/labs" className="block group">
            <Card className="bg-gradient-to-br from-amber-100/90 via-amber-50/70 to-white ring-amber-200/80 hover:ring-amber-300 hover:shadow-md transition-all cursor-pointer h-full rounded-xl">
              <CardContent className="pt-3.5 pb-3.5 px-3.5 flex flex-col justify-between h-full">
                <div className="flex items-center justify-between mb-2">
                  <IconBadge icon={FlaskConical} tone="amber" size="sm" />
                  <span className="text-[10px] font-semibold text-slate-500 flex items-center gap-0.5 group-hover:text-slate-800">
                    PATHOLOGY <ArrowUpRight className="w-3 h-3" />
                  </span>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">Lab Reports</p>
                  <h3 className="text-xl font-bold text-slate-900 mt-0.5">{totalLabReports.length}</h3>
                </div>
              </CardContent>
            </Card>
          </Link>

          {/* ECG & X-Ray Diagnostics Card */}
          <Link href="/diagnostics" className="block group">
            <Card className="bg-gradient-to-br from-cyan-100/90 via-cyan-50/70 to-white ring-cyan-200/80 hover:ring-cyan-300 hover:shadow-md transition-all cursor-pointer h-full rounded-xl">
              <CardContent className="pt-3.5 pb-3.5 px-3.5 flex flex-col justify-between h-full">
                <div className="flex items-center justify-between mb-2">
                  <IconBadge icon={ScanLine} tone="cyan" size="sm" />
                  <span className="text-[10px] font-semibold text-slate-500 flex items-center gap-0.5 group-hover:text-slate-800">
                    IMAGING / ECG <ArrowUpRight className="w-3 h-3" />
                  </span>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">ECG &amp; X-Ray</p>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <h3 className="text-xl font-bold text-slate-900">{totalDiagnosticStudies}</h3>
                    <span className="text-[10px] font-medium text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.2 rounded">
                      {totalXrayRecords.length}X / {totalEcgRecords.length}E
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>

          <Link href="/reports" className="block group">
            <Card className="bg-gradient-to-br from-indigo-100/90 via-indigo-50/70 to-white ring-indigo-200/80 hover:ring-indigo-300 hover:shadow-md transition-all cursor-pointer h-full rounded-xl">
              <CardContent className="pt-3.5 pb-3.5 px-3.5 flex flex-col justify-between h-full">
                <div className="flex items-center justify-between mb-2">
                  <IconBadge icon={BarChart3} tone="indigo" size="sm" />
                  <span className="text-[10px] font-semibold text-slate-500 flex items-center gap-0.5 group-hover:text-slate-800">
                    ANALYTICS <ArrowUpRight className="w-3 h-3" />
                  </span>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">Prescriptions</p>
                  <h3 className="text-xl font-bold text-slate-900 mt-0.5">{totalPrescriptions.length}</h3>
                </div>
              </CardContent>
            </Card>
          </Link>

          {/* CCTV Live Surveillance Card */}
          <Link href="/cctv" className="block group">
            <Card className="bg-gradient-to-br from-orange-100/90 via-orange-50/70 to-white ring-orange-200/80 hover:ring-orange-300 hover:shadow-md transition-all cursor-pointer h-full rounded-xl">
              <CardContent className="pt-3.5 pb-3.5 px-3.5 flex flex-col justify-between h-full">
                <div className="flex items-center justify-between mb-2">
                  <IconBadge icon={Cctv} tone="orange" size="sm" />
                  <span className="text-[10px] font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded-full flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" /> LIVE
                  </span>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">CCTV Safety</p>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <h3 className="text-xl font-bold text-slate-900">{cctvStats.onlineCameras} Live</h3>
                    {cctvStats.criticalAlerts > 0 ? (
                      <span className="text-[10px] font-semibold text-rose-800 bg-rose-50 border border-rose-200 px-1.5 py-0.2 rounded">
                        {cctvStats.criticalAlerts} alerts
                      </span>
                    ) : (
                      <span className="text-[10px] font-medium text-slate-500">
                        {cctvStats.totalCameras} cams
                      </span>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>

          {(role === 'admin_doctor' || role === 'doctor') ? (
            <Link href="/prescription/new" className="block col-span-2 sm:col-span-1 h-full group">
              <Card className="bg-gradient-to-br from-[#0b3c5d] via-[#0e7490] to-[#0f766e] text-white cursor-pointer hover:brightness-110 hover:shadow-md transition-all shadow-2xs h-full border-0 rounded-xl">
                <CardContent className="pt-3.5 pb-3.5 px-3.5 flex flex-col justify-between h-full">
                  <div className="flex items-center justify-between mb-2">
                    <IconBadge icon={PlusCircle} tone="teal" size="sm" />
                    <span className="text-[10px] font-semibold text-slate-200 bg-white/10 px-2 py-0.5 rounded-full flex items-center gap-0.5">
                      NEW RX <ArrowUpRight className="w-2.5 h-2.5" />
                    </span>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold leading-tight text-white tracking-tight">New Consultation</h3>
                    <p className="text-slate-300 text-[10px] font-medium mt-0.5">Start OPD Visit</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ) : role === 'receptionist' ? (
            <Link href="/patients/register" className="block col-span-2 md:col-span-1 xl:col-span-1 h-full group">
              <Card className="bg-gradient-to-br from-[#0b3c5d] via-[#0e7490] to-[#0f766e] text-white cursor-pointer hover:brightness-110 hover:shadow-md transition-all shadow-2xs h-full border-0 rounded-xl">
                <CardContent className="pt-3.5 pb-3.5 px-3.5 flex flex-col justify-between h-full">
                  <div className="flex items-center justify-between mb-2">
                    <IconBadge icon={UserPlus} tone="sky" size="sm" />
                    <span className="text-[10px] font-semibold text-slate-200 bg-white/10 px-2 py-0.5 rounded-full flex items-center gap-0.5">
                      INTAKE <ArrowUpRight className="w-2.5 h-2.5" />
                    </span>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold leading-tight text-white tracking-tight">Register Patient</h3>
                    <p className="text-slate-300 text-[10px] font-medium mt-0.5">New OPD Token</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ) : null}
        </div>

        {/* Fast Patient & Clinical Records Search Bar */}
        <div id="patient-search-section" className="mb-6">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 p-4 sm:p-5 bg-card rounded-xl border border-border shadow-2xs">
            <div className="flex items-center gap-3.5">
              <IconBadge icon={Users} tone="teal" size="md" />
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">Patient &amp; Clinical Search Hub</h2>
                  <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.2 rounded-full">
                    Universal Lookup
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[11px] text-slate-500 font-medium">
                  <span className="text-slate-400">Search by:</span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-sky-700 bg-sky-50 border border-sky-200 px-1.5 py-0.2 rounded">
                    <User className="w-2.5 h-2.5 text-slate-400" /> Name
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded">
                    <Phone className="w-2.5 h-2.5 text-slate-400" /> Mobile
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-violet-700 bg-violet-50 border border-violet-200 px-1.5 py-0.2 rounded">
                    <FileText className="w-2.5 h-2.5 text-slate-400" /> Reg No
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded">
                    <ShieldCheck className="w-2.5 h-2.5 text-slate-400" /> ABHA ID
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-teal-700 bg-teal-50 border border-teal-200 px-1.5 py-0.2 rounded">
                    <Stethoscope className="w-2.5 h-2.5 text-slate-400" /> Diagnosis
                  </span>
                </div>
              </div>
            </div>
            <div className="w-full lg:w-96 shrink-0">
              <DashboardSearch placeholder="Search name, phone, Reg No, ABHA ID, diagnosis..." className="w-full" />
            </div>
          </div>
        </div>

        {/* Matching Patients Results (Immediately under search bar when active) */}
        {clean && (
          <div className="mb-6">
            <Card className="border-border bg-card shadow-2xs rounded-xl overflow-hidden">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 gap-2 bg-slate-50/80 border-b border-border">
                <div>
                  <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <div className="w-6 h-6 rounded-md bg-gradient-to-br from-[#0b3c5d] to-[#0e7490] text-white flex items-center justify-center text-xs">
                      <Users className="w-3.5 h-3.5" />
                    </div>
                    Matching Patients ({matchingPatients.length})
                  </CardTitle>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Registered patient records matching &quot;{query}&quot;
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link href={`/patients?q=${encodeURIComponent(clean)}`}>
                    <Button variant="outline" size="sm" className="text-xs h-8 rounded-lg border-slate-200 text-slate-700 hover:bg-slate-100">
                      View in Patients Directory
                    </Button>
                  </Link>
                  {canDo(role, 'patient:register') && (
                    <Link href="/patients/register">
                      <Button size="sm" className="text-xs h-8 bg-slate-900 hover:bg-slate-800 text-white gap-1 rounded-lg shadow-2xs">
                        <UserPlus className="w-3.5 h-3.5" /> Register New
                      </Button>
                    </Link>
                  )}
                </div>
              </CardHeader>
              <CardContent className="pt-4">
                {matchingPatients.length === 0 ? (
                  <div className="text-center py-8 text-slate-500 border border-dashed rounded-xl bg-slate-50/60">
                    <Users className="w-9 h-9 mx-auto mb-2 opacity-30 text-slate-400" />
                    <p className="text-sm font-bold text-slate-700">No registered patients found matching &quot;{query}&quot;</p>
                    <p className="text-xs text-slate-400 mt-1">Check spelling or register a new patient file above.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {matchingPatients.map((p) => (
                      <div key={p.id} className="bg-card border border-border rounded-xl p-3.5 hover:border-slate-300 hover:shadow-sm transition-all">
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-sky-100 to-violet-100 text-[#0b3c5d] border border-sky-200 flex items-center justify-center font-bold text-sm shrink-0">
                            {p.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <Link href={`/patient/${p.id}`} className="font-bold text-slate-900 hover:text-primary hover:underline text-sm block truncate">
                              {p.name}
                            </Link>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              {p.regNo && (
                                <span className="font-mono text-[10px] text-slate-700 font-semibold bg-slate-100 border border-slate-200 px-1.5 py-0.2 rounded">
                                  Reg: {p.regNo}
                                </span>
                              )}
                              <span className="text-[11px] text-slate-600 font-medium">
                                {p.age}y / {p.gender}
                              </span>
                            </div>
                            {p.phone && (
                              <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-1 font-mono">
                                <Phone className="w-2.5 h-2.5 text-slate-400" /> {p.phone}
                              </p>
                            )}
                            {p.abhaId && (
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-700 font-medium bg-slate-100 border border-slate-200 px-1.5 py-0.2 rounded mt-1">
                                <ShieldCheck className="w-2.5 h-2.5 text-slate-500" /> ABHA: {p.abhaId}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 mt-3 pt-2.5 border-t border-slate-100">
                          <Link href={`/patient/${p.id}`} className="flex-1">
                            <Button variant="outline" size="sm" className="w-full text-xs h-7.5 rounded-lg border-slate-200 text-slate-700 hover:bg-slate-50">
                              Profile
                            </Button>
                          </Link>
                          {canDo(role, 'prescription:create') && (
                            <Link href={`/prescription/new?patientId=${p.id}`} className="flex-1">
                              <Button size="sm" className="w-full text-xs h-7.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg shadow-2xs gap-1">
                                <PlusCircle className="w-3 h-3" /> Consult
                              </Button>
                            </Link>
                          )}
                          {canDo(role, 'appointment:manage') && (
                            <Link href="/appointments" className="flex-1">
                              <Button variant="ghost" size="sm" className="w-full text-xs h-7.5 text-slate-700 hover:bg-slate-100 rounded-lg">
                                <CalendarCheck className="w-3 h-3 mr-1" /> Queue
                              </Button>
                            </Link>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* ======================================================== */}
        {/* ROLE-SPECIFIC WORKSPACE ACTION CARDS                     */}
        {/* Tailored for each staff member's specific daily function */}
        {/* ======================================================== */}

        {/* 1. HOSPITAL MANAGER WORKSPACE */}
        {role === 'manager' && (
          <div className="mb-6 space-y-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Wrench className="w-4 h-4 text-orange-600" /> Hospital Manager Operations &amp; Stores Workspace
              </h2>
              <p className="text-xs text-slate-500">Material Procurement, Asset Maintenance, Stock Flow &amp; Daily Cash Audit</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[
                { href: '/requisitions', title: 'Material Requisitions', tag: 'Procure', desc: 'Request bulk drugs, IV fluids & surgical materials', Icon: PackagePlus, tone: 'orange' as const, cardBg: 'from-orange-50/90 to-white border-orange-200/80', tagBg: 'bg-orange-100 text-orange-800 border-orange-200' },
                { href: '/daybook', title: 'Operations Daybook', tag: 'Audit', desc: 'Track stock flow, daily P&L and cash reconciliation', Icon: Layers, tone: 'indigo' as const, cardBg: 'from-indigo-50/90 to-white border-indigo-200/80', tagBg: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
                { href: '/manager', title: 'Stores & Assets', tag: 'Assets', desc: 'Surgical instruments, calibration & maintenance', Icon: Wrench, tone: 'amber' as const, cardBg: 'from-amber-50/90 to-white border-amber-200/80', tagBg: 'bg-amber-100 text-amber-800 border-amber-200' },
                { href: '/inventory', title: 'Pharmacy Stock', tag: 'Stock', desc: 'Live inventory, threshold limits & expiring batches', Icon: Pill, tone: 'emerald' as const, cardBg: 'from-emerald-50/90 to-white border-emerald-200/80', tagBg: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
              ].map(({ href, title, tag, desc, Icon, tone, cardBg, tagBg }) => (
                <Link key={href} href={href} className="block group">
                  <Card className={`med-card-interactive bg-gradient-to-br ${cardBg} hover:shadow-md transition-all cursor-pointer h-full rounded-xl`}>
                    <CardContent className="p-4 flex items-center gap-3.5">
                      <IconBadge icon={Icon} tone={tone} size="md" className="group-hover:scale-110 transition-transform" />
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="font-semibold text-slate-900 text-sm">{title}</p>
                          <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${tagBg}`}>{tag}</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* 2. PHARMACIST WORKSPACE */}
        {role === 'pharmacist' && (
          <div className="mb-6 space-y-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Pill className="w-4 h-4 text-emerald-600" /> Central Pharmacy &amp; Dispensing Workspace
              </h2>
              <p className="text-xs text-slate-500">Prescription Dispensing, Live Stock Control, Supply Indents &amp; Usage Ledger</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[
                { href: '/pharmacy', title: 'Dispense Station', tag: 'Live Rx', desc: 'Review doctor prescriptions & dispense medicines', Icon: Pill, tone: 'emerald' as const, cardBg: 'from-emerald-50/90 to-white border-emerald-200/80', tagBg: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
                { href: '/inventory', title: 'Pharmacy Inventory', tag: 'Batches', desc: 'Manage stock counts, batch numbers & expiry dates', Icon: Layers, tone: 'teal' as const, cardBg: 'from-teal-50/90 to-white border-teal-200/80', tagBg: 'bg-teal-100 text-teal-800 border-teal-200' },
                { href: '/requisitions', title: 'Material Requisitions', tag: 'Procure', desc: 'Order bulk oral drugs, IV fluids & injectables', Icon: PackagePlus, tone: 'orange' as const, cardBg: 'from-orange-50/90 to-white border-orange-200/80', tagBg: 'bg-orange-100 text-orange-800 border-orange-200' },
                { href: '/daybook', title: 'Stock Flow & Usage', tag: 'Usage', desc: 'Daily inward stock, patient usage & expired losses', Icon: Receipt, tone: 'amber' as const, cardBg: 'from-amber-50/90 to-white border-amber-200/80', tagBg: 'bg-amber-100 text-amber-800 border-amber-200' },
              ].map(({ href, title, tag, desc, Icon, tone, cardBg, tagBg }) => (
                <Link key={href} href={href} className="block group">
                  <Card className={`med-card-interactive bg-gradient-to-br ${cardBg} hover:shadow-md transition-all cursor-pointer h-full rounded-xl`}>
                    <CardContent className="p-4 flex items-center gap-3.5">
                      <IconBadge icon={Icon} tone={tone} size="md" className="group-hover:scale-110 transition-transform" />
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="font-semibold text-slate-900 text-sm">{title}</p>
                          <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${tagBg}`}>{tag}</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* 3. DOCTOR WORKSPACE */}
        {role === 'doctor' && (
          <div className="mb-6 space-y-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <PlusCircle className="w-4 h-4 text-sky-600" /> Clinical Care &amp; Consultation Workspace
              </h2>
              <p className="text-xs text-slate-500">Digital Prescriptions, Inpatient Ward Rounds, ICU Telemetry &amp; OT Material Indents</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7 gap-3">
              {[
                { href: '/prescription/new', title: 'New Consultation', desc: 'Prescribe with drug safety & seal', badge: undefined as string | undefined, Icon: PlusCircle, tone: 'sky' as const, cardBg: 'from-sky-50/90 to-white border-sky-200/80 hover:border-sky-300' },
                { href: '/appointments/queue', title: 'OPD Queue', desc: 'Triage status & patient vitals', badge: `${waitingQueueCount} wait`, Icon: CalendarCheck, tone: 'cyan' as const, cardBg: 'from-cyan-50/90 to-white border-cyan-200/80 hover:border-cyan-300' },
                { href: '/ipd', title: 'Inpatient Wards', desc: 'Ward rounds & discharge', badge: `${activeIpdAdmissions.length} beds`, Icon: Bed, tone: 'purple' as const, cardBg: 'from-purple-50/90 to-white border-purple-200/80 hover:border-purple-300' },
                { href: '/ipd/monitoring', title: 'ICU Telemetry', desc: 'Live waveforms & alarms', badge: undefined as string | undefined, Icon: Activity, tone: 'rose' as const, cardBg: 'from-rose-50/90 to-white border-rose-200/80 hover:border-rose-300' },
                { href: '/labs', title: 'Diagnostic Labs', desc: 'Blood, pathology & scans', badge: undefined as string | undefined, Icon: FlaskConical, tone: 'amber' as const, cardBg: 'from-amber-50/90 to-white border-amber-200/80 hover:border-amber-300' },
                { href: '/diagnostics', title: 'ECG & X-Ray', desc: 'PACS imaging & 12-lead ECG', badge: undefined as string | undefined, Icon: ScanLine, tone: 'indigo' as const, cardBg: 'from-indigo-50/90 to-white border-indigo-200/80 hover:border-indigo-300' },
                { href: '/requisitions', title: 'OT & Drug Indents', desc: 'Order surgical items & IVs', badge: undefined as string | undefined, Icon: PackagePlus, tone: 'orange' as const, cardBg: 'from-orange-50/90 to-white border-orange-200/80 hover:border-orange-300' },
              ].map(({ href, title, desc, badge, Icon, tone, cardBg }) => (
                <Link key={href} href={href} className="block group">
                  <Card className={`med-card-interactive bg-gradient-to-br ${cardBg} hover:shadow-md transition-all cursor-pointer h-full rounded-xl`}>
                    <CardContent className="p-3.5 flex flex-col justify-between h-full">
                      <IconBadge icon={Icon} tone={tone} size="sm" className="mb-2 group-hover:scale-110 transition-transform" />
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <p className="font-semibold text-slate-900 text-xs">{title}</p>
                          {badge && (
                            <span className="text-[10px] font-semibold text-cyan-800 bg-cyan-50 border border-cyan-200 px-1.5 rounded-full">
                              {badge}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">{desc}</p>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* 4. ADMIN DOCTOR WORKSPACE */}
        {role === 'admin_doctor' && (
          <div className="mb-6 space-y-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-violet-600" /> Hospital Executive &amp; Clinical Administration Desk
              </h2>
              <p className="text-xs text-slate-500">Executive Command: Consultations, Bulk Material Indents, Daybook Financial Audit &amp; Stores</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7 gap-3">
              {[
                { href: '/prescription/new', title: 'Consultation Desk', desc: 'New prescription & visits', Icon: PlusCircle, tone: 'sky' as const, cardBg: 'from-sky-50/90 to-white border-sky-200/80 hover:border-sky-300' },
                { href: '/requisitions', title: 'Material Requisitions', desc: 'Bulk procurement & indents', Icon: PackagePlus, tone: 'orange' as const, cardBg: 'from-orange-50/90 to-white border-orange-200/80 hover:border-orange-300' },
                { href: '/daybook', title: 'Daybook Audit', desc: 'Daily P&L & cash drawer', Icon: Layers, tone: 'amber' as const, cardBg: 'from-amber-50/90 to-white border-amber-200/80 hover:border-amber-300' },
                { href: '/manager', title: 'Hospital Assets', desc: 'Equipment & calibration', Icon: Wrench, tone: 'teal' as const, cardBg: 'from-teal-50/90 to-white border-teal-200/80 hover:border-teal-300' },
                { href: '/reports', title: 'Analytics & IDSP', desc: 'Disease reporting & ledger', Icon: BarChart3, tone: 'indigo' as const, cardBg: 'from-indigo-50/90 to-white border-indigo-200/80 hover:border-indigo-300' },
                { href: '/diagnostics', title: 'ECG & X-Ray', desc: 'Imaging & cardiology', Icon: ScanLine, tone: 'cyan' as const, cardBg: 'from-cyan-50/90 to-white border-cyan-200/80 hover:border-cyan-300' },
                { href: '/settings', title: 'Clinic Security', desc: 'Master passcode & profiles', Icon: Settings, tone: 'violet' as const, cardBg: 'from-violet-50/90 to-white border-violet-200/80 hover:border-violet-300' },
              ].map(({ href, title, desc, Icon, tone, cardBg }) => (
                <Link key={href} href={href} className="block group">
                  <Card className={`med-card-interactive bg-gradient-to-br ${cardBg} hover:shadow-md transition-all cursor-pointer h-full rounded-xl`}>
                    <CardContent className="p-3.5 flex flex-col justify-between h-full">
                      <IconBadge icon={Icon} tone={tone} size="sm" className="mb-2 group-hover:scale-110 transition-transform" />
                      <div>
                        <p className="font-semibold text-slate-900 text-xs">{title}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{desc}</p>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* 5. NURSE WORKSPACE */}
        {role === 'nurse' && (
          <div className="mb-6 space-y-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Activity className="w-4 h-4 text-rose-600" /> Nursing Care &amp; Inpatient Ward Workspace
              </h2>
              <p className="text-xs text-slate-500">Inpatient Bed Care, Bedside Telemetry Monitoring, OPD Triage &amp; Specimen Access</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              {[
                { href: '/ipd', title: 'Inpatient Wards', tag: `${activeIpdAdmissions.length} Active`, desc: 'Nursing care, patient vitals & medication schedules', Icon: Bed, tone: 'purple' as const, cardBg: 'from-purple-50/90 to-white border-purple-200/80 hover:border-purple-300', tagBg: 'bg-purple-100 text-purple-800 border-purple-200' },
                { href: '/ipd/monitoring', title: 'ICU Telemetry', tag: 'Live', desc: 'Monitor multi-parameter bedside monitors & alarms', Icon: Activity, tone: 'rose' as const, cardBg: 'from-rose-50/90 to-white border-rose-200/80 hover:border-rose-300', tagBg: 'bg-rose-100 text-rose-800 border-rose-200' },
                { href: '/appointments/queue', title: 'OPD Triage', tag: `${waitingQueueCount} Queue`, desc: 'Record patient vitals (BP, SpO2, Pulse, Temp)', Icon: CalendarCheck, tone: 'sky' as const, cardBg: 'from-sky-50/90 to-white border-sky-200/80 hover:border-sky-300', tagBg: 'bg-sky-100 text-sky-800 border-sky-200' },
                { href: '/labs', title: 'Lab Specimens', tag: 'Tests', desc: 'Review prescribed tests & specimen collection', Icon: FlaskConical, tone: 'amber' as const, cardBg: 'from-amber-50/90 to-white border-amber-200/80 hover:border-amber-300', tagBg: 'bg-amber-100 text-amber-800 border-amber-200' },
                { href: '/diagnostics', title: 'ECG & X-Ray', tag: 'Imaging', desc: 'View patient radiographs & 12-lead ECGs', Icon: ScanLine, tone: 'cyan' as const, cardBg: 'from-cyan-50/90 to-white border-cyan-200/80 hover:border-cyan-300', tagBg: 'bg-cyan-100 text-cyan-800 border-cyan-200' },
              ].map(({ href, title, tag, desc, Icon, tone, cardBg, tagBg }) => (
                <Link key={href} href={href} className="block group">
                  <Card className={`med-card-interactive bg-gradient-to-br ${cardBg} hover:shadow-md transition-all cursor-pointer h-full rounded-xl`}>
                    <CardContent className="p-4 flex items-center gap-3.5">
                      <IconBadge icon={Icon} tone={tone} size="md" className="group-hover:scale-110 transition-transform" />
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="font-semibold text-slate-900 text-sm">{title}</p>
                          <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${tagBg}`}>{tag}</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* 6. RECEPTIONIST WORKSPACE */}
        {role === 'receptionist' && (
          <div className="mb-6 space-y-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-cyan-600" /> Front Desk &amp; Patient Registration Workspace
              </h2>
              <p className="text-xs text-slate-500">Patient Intake, OPD Tokens, Cash/UPI Invoicing &amp; Facility Surveillance</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[
                { href: '/patients/register', title: 'Register New Patient', desc: 'Add name, age, phone, ABHA ID', Icon: UserPlus, tone: 'teal' as const, cardBg: 'from-teal-50/90 to-white border-teal-200/80 hover:border-teal-300' },
                { href: '/appointments', title: 'OPD Queue & Tokens', desc: `${waitingQueueCount} waiting · ${todayAppointments.length} today`, Icon: CalendarCheck, tone: 'sky' as const, cardBg: 'from-sky-50/90 to-white border-sky-200/80 hover:border-sky-300' },
                { href: '/billing', title: 'Billing & Invoices', desc: 'Create invoices & collect payments', Icon: Receipt, tone: 'emerald' as const, cardBg: 'from-emerald-50/90 to-white border-emerald-200/80 hover:border-emerald-300' },
                { href: '/patients', title: 'Patient Directory', desc: 'Search patient records & history', Icon: Users, tone: 'violet' as const, cardBg: 'from-violet-50/90 to-white border-violet-200/80 hover:border-violet-300' },
              ].map(({ href, title, desc, Icon, tone, cardBg }) => (
                <Link key={href} href={href} className="block group">
                  <Card className={`med-card-interactive bg-gradient-to-br ${cardBg} hover:shadow-md transition-all cursor-pointer h-full rounded-xl`}>
                    <CardContent className="p-4 flex items-center gap-3.5">
                      <IconBadge icon={Icon} tone={tone} size="md" className="group-hover:scale-110 transition-transform" />
                      <div>
                        <p className="font-semibold text-slate-900 text-sm">{title}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* 7. LAB TECHNICIAN WORKSPACE */}
        {role === 'lab_technician' && (
          <div className="mb-6 space-y-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-amber-600" /> Diagnostic Pathology &amp; Laboratory Workspace
              </h2>
              <p className="text-xs text-slate-500">Sample Accessioning, Investigation Entry, Report Generation &amp; Security</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[
                { href: '/labs', title: 'Lab Workbench', tag: `${totalLabReports.length} Reports`, desc: 'Enter lab findings, blood tests & authorize reports', Icon: FlaskConical, tone: 'amber' as const, cardBg: 'from-amber-50/90 to-white border-amber-200/80 hover:border-amber-300', tagBg: 'bg-amber-100 text-amber-800 border-amber-200' },
                { href: '/diagnostics', title: 'ECG & X-Ray Station', tag: `${totalDiagnosticStudies} Studies`, desc: 'Upload radiograph scans, record ECG tracings & intervals', Icon: ScanLine, tone: 'cyan' as const, cardBg: 'from-cyan-50/90 to-white border-cyan-200/80 hover:border-cyan-300', tagBg: 'bg-cyan-100 text-cyan-800 border-cyan-200' },
                { href: '/patients', title: 'Patient Files', tag: 'Lookup', desc: 'Search patient files & doctor investigation orders', Icon: Users, tone: 'violet' as const, cardBg: 'from-violet-50/90 to-white border-violet-200/80 hover:border-violet-300', tagBg: 'bg-violet-100 text-violet-800 border-violet-200' },
                { href: '/cctv', title: 'Facility Safety', tag: 'CCTV', desc: 'Monitor laboratory access doors & perimeter feeds', Icon: Cctv, tone: 'orange' as const, cardBg: 'from-orange-50/90 to-white border-orange-200/80 hover:border-orange-300', tagBg: 'bg-orange-100 text-orange-800 border-orange-200' },
              ].map(({ href, title, tag, desc, Icon, tone, cardBg, tagBg }) => (
                <Link key={href} href={href} className="block group">
                  <Card className={`med-card-interactive bg-gradient-to-br ${cardBg} hover:shadow-md transition-all cursor-pointer h-full rounded-xl`}>
                    <CardContent className="p-4 flex items-center gap-3.5">
                      <IconBadge icon={Icon} tone={tone} size="md" className="group-hover:scale-110 transition-transform" />
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="font-semibold text-slate-900 text-sm">{title}</p>
                          <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${tagBg}`}>{tag}</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Recent Records — only shown for clinical roles */}
        {role !== 'receptionist' && role !== 'lab_technician' && (
        <Card className="border-sky-200/70 bg-card rounded-2xl shadow-sm overflow-hidden">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-sky-50/90 via-teal-50/50 to-emerald-50/40 border-b border-sky-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 via-cyan-600 to-emerald-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <CardTitle className="text-base sm:text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
                  <span>{query ? `Matching Consultations for "${query}"` : "Recent Patient Consultations"}</span>
                  <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.2 rounded-full">
                    {typedResults.length} records
                  </span>
                </CardTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  {query ? `${typedResults.length} matching consultations found` : "Latest clinical consultations and issued digital prescriptions"}
                </p>
              </div>
            </div>
            <DashboardSearch />
          </CardHeader>
          <CardContent className="p-0">
            {typedResults.length === 0 ? (
              <div className="text-center py-16 text-slate-500 p-6">
                <FileText className="w-12 h-12 mx-auto mb-3 opacity-20 text-slate-400" />
                <p className="text-base font-bold text-slate-800">{query ? "No matching consultation records found." : "No prescriptions issued yet."}</p>
                <p className="text-xs text-slate-400 mt-1 mb-4">
                  {clean && matchingPatients.length > 0
                    ? "See matched registered patients above to start a new consultation."
                    : query
                    ? "Try searching for a different name, phone number, or diagnosis."
                    : "Create your first consultation to generate digital prescriptions."}
                </p>
                {canDo(role, 'prescription:create') ? (
                  <Link href="/prescription/new">
                    <Button size="sm" className="bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg shadow-2xs">
                      Start First Consultation
                    </Button>
                  </Link>
                ) : (
                  <Link href="/patients/register">
                    <Button size="sm" className="bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg shadow-2xs">
                      Register New Patient
                    </Button>
                  </Link>
                )}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
                    <TableHead className="font-semibold text-teal-700 text-xs uppercase tracking-wider">Date</TableHead>
                    <TableHead className="font-semibold text-teal-700 text-xs uppercase tracking-wider">Patient Name</TableHead>
                    <TableHead className="font-semibold text-teal-700 text-xs uppercase tracking-wider">Age / Gender</TableHead>
                    <TableHead className="font-semibold text-teal-700 text-xs uppercase tracking-wider">Clinical Diagnosis</TableHead>
                    <TableHead className="text-right font-semibold text-slate-600 text-xs uppercase tracking-wider">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {typedResults.map((px) => {
                    return (
                      <TableRow key={px.id} className="hover:bg-slate-50/80 transition-colors">
                        <TableCell className="font-medium text-slate-700 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-800 bg-sky-50 px-2.5 py-1 rounded-md border border-sky-200">
                            <Clock className="w-3 h-3 text-sky-500" />
                            {px.createdAt ? formatDate(px.createdAt) : "N/A"}
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-100 to-sky-100 text-[#0b3c5d] border border-violet-200 flex items-center justify-center font-semibold text-xs shrink-0">
                              {px.patient.name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <Link href={`/patient/${px.patientId}`} className="text-slate-900 hover:text-primary hover:underline font-semibold text-xs block">
                                {px.patient.name}
                              </Link>
                              {px.patient.regNo && (
                                <span className="inline-block font-mono text-[10px] text-slate-500 font-medium bg-slate-100 px-1.5 py-0.2 rounded mt-0.5">
                                  Reg: {px.patient.regNo}
                                </span>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                            {px.patient.age}y &bull; {px.patient.gender}
                          </span>
                        </TableCell>
                        <TableCell className="max-w-xs">
                          {px.diagnosis ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-teal-50 text-teal-900 border border-teal-200 max-w-xs truncate">
                              <Stethoscope className="w-3 h-3 text-teal-600 shrink-0" />
                              <span className="truncate">{px.diagnosis}</span>
                            </span>
                          ) : (
                            <span className="text-slate-400 text-xs italic">Routine Consultation</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5 pr-2">
                            <Link href={`/prescription/${px.id}?send=whatsapp`}>
                              <Button variant="outline" size="sm" className="h-7.5 gap-1.5 text-emerald-800 border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 font-medium text-xs rounded-lg" title="Send Prescription to Patient via WhatsApp">
                                <MessageCircle className="w-3.5 h-3.5 text-emerald-700" /> WhatsApp
                              </Button>
                            </Link>
                            <Link href={`/prescription/${px.id}/edit`}>
                              <Button variant="outline" size="sm" className="h-7.5 px-2.5 text-slate-700 hover:bg-slate-100 border-slate-200 font-medium text-xs rounded-lg gap-1" title="Edit Prescription">
                                <Edit className="w-3.5 h-3.5 text-slate-500" /> Edit
                              </Button>
                            </Link>
                            <Link href={`/prescription/${px.id}`}>
                              <Button variant="outline" size="sm" className="h-7.5 gap-1.5 text-[#0b3c5d] bg-sky-50 hover:bg-sky-100 border-sky-200 font-semibold text-xs rounded-lg">
                                <ExternalLink className="w-3.5 h-3.5 text-slate-600" /> View/Print
                              </Button>
                            </Link>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
        )}
      </main>
    </div>
  );
}
