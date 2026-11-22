import { db } from "@/db";
import { prescriptions, patients, ipdAdmissions, labReports, appointments, pharmacyInventory, ecgRecords, xrayRecords } from "@/db/schema";
import { desc, eq, or, like } from "drizzle-orm";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import Link from "next/link";
import {
  PlusCircle,
  Settings,
  Users,
  FileText,
  AlertCircle,
  Edit,
  ExternalLink,
  Calendar,
  BarChart3,
  Receipt,
  MessageCircle,
  Bed,
  FlaskConical,
  CalendarCheck,
  Pill,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  Activity,
  Wrench,
  Cctv,
  PackagePlus,
  Layers,
  ScanLine,
  Sparkles,
  Stethoscope,
  Building2,
  Phone,
  User,
  ArrowUpRight,
  Clock,
} from "lucide-react";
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
  let hyphenated = clean;
  if (/^\d{9,}$/.test(clean)) {
    hyphenated = `${clean.slice(0, 8)}-${clean.slice(8)}`;
  }
  const digitsOnly = clean.replace(/\D/g, "");

  // Fetch prescriptions with patient data, filtered by search query if present
  const results = await db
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
      },
    })
    .from(prescriptions)
    .innerJoin(patients, eq(prescriptions.patientId, patients.id))
    .where(
      clean
        ? or(
            like(patients.name, `%${clean}%`),
            like(patients.phone, `%${clean}%`),
            digitsOnly.length >= 3 ? like(patients.phone, `%${digitsOnly}%`) : undefined,
            like(patients.regNo, `%${clean}%`),
            like(patients.regNo, `%${hyphenated}%`),
            like(prescriptions.diagnosis, `%${clean}%`)
          )
        : undefined
    )
    .orderBy(desc(prescriptions.createdAt))
    .limit(25);

  // If search query is present, also fetch matching patients directly from patients directory
  const matchingPatients = clean
    ? ((await db
        .select()
        .from(patients)
        .where(
          or(
            like(patients.name, `%${clean}%`),
            like(patients.phone, `%${clean}%`),
            digitsOnly.length >= 3 ? like(patients.phone, `%${digitsOnly}%`) : undefined,
            like(patients.regNo, `%${clean}%`),
            like(patients.regNo, `%${hyphenated}%`),
            like(patients.abhaId, `%${clean}%`)
          )
        )
        .orderBy(desc(patients.createdAt))
        .limit(12)) as Patient[])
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

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Navbar */}
      <nav className="bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-2xs sticky top-0 z-30 w-full overflow-hidden">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between max-w-[1440px] gap-2">
          <Link href="/" className="flex items-center gap-2.5 shrink-0 min-w-0 group">
            <div className="w-9 h-9 bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-500 rounded-xl flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0 text-white relative group-hover:scale-105 transition-transform">
              <FileText className="text-white w-5 h-5" />
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-400 border-2 border-white rounded-full animate-pulse" />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="text-lg sm:text-xl font-black text-slate-900 tracking-tight whitespace-nowrap">
                  MedScript <span className="text-blue-600">OPD</span>
                </span>
                <span className="hidden md:inline-flex items-center gap-1 text-[11px] bg-gradient-to-r from-blue-50 to-indigo-50 text-blue-700 border border-blue-200/80 px-2.5 py-0.5 rounded-full font-bold shadow-2xs whitespace-nowrap">
                  <ShieldCheck className="w-3 h-3 text-blue-600" /> Sovereign EMR
                </span>
              </div>
              {settings?.doctorName && (
                <div className="text-[11px] text-slate-500 font-medium leading-none truncate max-w-[180px] sm:max-w-xs flex items-center gap-1 mt-0.5">
                  <Stethoscope className="w-3 h-3 text-indigo-500 shrink-0" />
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
            <div className="hidden xl:flex items-center gap-1">
              <Link href="/appointments">
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-700 hover:text-blue-700 hover:bg-blue-50 border border-transparent hover:border-blue-200/60 rounded-xl h-8 px-2.5 font-medium transition-all">
                  <span className="w-5 h-5 rounded-md bg-blue-100 flex items-center justify-center text-blue-600"><CalendarCheck className="w-3.5 h-3.5" /></span> Queue
                </Button>
              </Link>
              <Link href="/patients">
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-700 hover:text-emerald-700 hover:bg-emerald-50 border border-transparent hover:border-emerald-200/60 rounded-xl h-8 px-2.5 font-medium transition-all">
                  <span className="w-5 h-5 rounded-md bg-emerald-100 flex items-center justify-center text-emerald-600"><Users className="w-3.5 h-3.5" /></span> Patients
                </Button>
              </Link>
              <Link href="/inventory">
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-700 hover:text-teal-700 hover:bg-teal-50 border border-transparent hover:border-teal-200/60 rounded-xl h-8 px-2.5 font-medium transition-all">
                  <span className="w-5 h-5 rounded-md bg-teal-100 flex items-center justify-center text-teal-600"><Pill className="w-3.5 h-3.5" /></span> Pharmacy
                </Button>
              </Link>
              {(role === 'admin_doctor' || role === 'doctor' || role === 'nurse' || role === 'receptionist') && (
                <Link href="/ipd">
                  <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-700 hover:text-purple-700 hover:bg-purple-50 border border-transparent hover:border-purple-200/60 rounded-xl h-8 px-2.5 font-medium transition-all">
                    <span className="w-5 h-5 rounded-md bg-purple-100 flex items-center justify-center text-purple-600"><Bed className="w-3.5 h-3.5" /></span> IPD
                  </Button>
                </Link>
              )}
              {(role === 'admin_doctor' || role === 'doctor' || role === 'nurse' || role === 'lab_technician') && (
                <Link href="/labs">
                  <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-700 hover:text-indigo-700 hover:bg-indigo-50 border border-transparent hover:border-indigo-200/60 rounded-xl h-8 px-2.5 font-medium transition-all">
                    <span className="w-5 h-5 rounded-md bg-indigo-100 flex items-center justify-center text-indigo-600"><FlaskConical className="w-3.5 h-3.5" /></span> Labs
                  </Button>
                </Link>
              )}
              {(role === 'admin_doctor' || role === 'doctor' || role === 'receptionist') && (
                <Link href="/billing">
                  <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-700 hover:text-amber-700 hover:bg-amber-50 border border-transparent hover:border-amber-200/60 rounded-xl h-8 px-2.5 font-medium transition-all">
                    <span className="w-5 h-5 rounded-md bg-amber-100 flex items-center justify-center text-amber-600"><Receipt className="w-3.5 h-3.5" /></span> Billing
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
                <Button size="sm" className="gap-1.5 text-xs bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:to-indigo-800 text-white shadow-md shadow-blue-500/25 font-bold rounded-xl h-8 px-3.5 transition-all hover:scale-[1.02]">
                  <PlusCircle className="w-3.5 h-3.5" /> <span className="hidden sm:inline">New Consultation</span><span className="sm:hidden">New Rx</span>
                </Button>
              </Link>
            ) : role === 'pharmacist' ? (
              <Link href="/pharmacy">
                <Button size="sm" variant="outline" className="gap-1.5 text-xs text-emerald-800 border-emerald-300 bg-emerald-50 hover:bg-emerald-100 font-bold shadow-xs h-8 px-3 rounded-xl">
                  <Pill className="w-3.5 h-3.5 text-emerald-600" /> <span className="hidden sm:inline">Pharmacy Dispense</span><span className="sm:hidden">Dispense</span>
                </Button>
              </Link>
            ) : role === 'manager' ? (
              <Link href="/manager">
                <Button size="sm" variant="outline" className="gap-1.5 text-xs text-blue-800 border-blue-300 bg-blue-50 hover:bg-blue-100 font-bold shadow-xs h-8 px-3 rounded-xl">
                  <Wrench className="w-3.5 h-3.5 text-blue-600" /> <span className="hidden sm:inline">Stores &amp; Assets</span><span className="sm:hidden">Stores</span>
                </Button>
              </Link>
            ) : role === 'nurse' ? (
              <Link href="/ipd">
                <Button size="sm" variant="outline" className="gap-1.5 text-xs text-purple-800 border-purple-300 bg-purple-50 hover:bg-purple-100 font-bold shadow-xs h-8 px-3 rounded-xl">
                  <Bed className="w-3.5 h-3.5 text-purple-600" /> <span className="hidden sm:inline">IPD Ward</span><span className="sm:hidden">Ward</span>
                </Button>
              </Link>
            ) : role === 'receptionist' ? (
              <Link href="/patients">
                <Button size="sm" variant="outline" className="gap-1.5 text-xs text-amber-800 border-amber-300 bg-amber-50 hover:bg-amber-100 font-bold shadow-xs h-8 px-3 rounded-xl">
                  <Users className="w-3.5 h-3.5 text-amber-600" /> <span className="hidden sm:inline">Patient Intake</span><span className="sm:hidden">Intake</span>
                </Button>
              </Link>
            ) : role === 'lab_technician' ? (
              <Link href="/labs">
                <Button size="sm" variant="outline" className="gap-1.5 text-xs text-indigo-800 border-indigo-300 bg-indigo-50 hover:bg-indigo-100 font-bold shadow-xs h-8 px-3 rounded-xl">
                  <FlaskConical className="w-3.5 h-3.5 text-indigo-600" /> <span className="hidden sm:inline">Lab Reports</span><span className="sm:hidden">Labs</span>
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
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-5 2xl:grid-cols-10 gap-3.5 mb-8">
          <Link href="/appointments" className="block group">
            <Card className="hover:border-blue-400 hover:shadow-lg hover:shadow-blue-500/10 hover:-translate-y-0.5 transition-all cursor-pointer h-full border-slate-200/90 bg-white rounded-2xl relative overflow-hidden">
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-blue-500 to-indigo-600" />
              <CardContent className="pt-4 pb-4 px-3.5 flex flex-col justify-between h-full">
                <div className="flex items-center justify-between mb-2">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                    <CalendarCheck className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200/80 px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                    QUEUE <ArrowUpRight className="w-3 h-3" />
                  </span>
                </div>
                <div className="flex-1 flex flex-col justify-end">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">OPD Queue</p>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <h3 className="text-xl font-black text-slate-900">{todayAppointments.length}</h3>
                    <span className="text-[10px] text-amber-800 bg-amber-100 border border-amber-200/80 font-bold px-1.5 py-0.2 rounded-md">
                      {waitingQueueCount} wait
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>

          <Link href="/patients" className="block group">
            <Card className="hover:border-emerald-400 hover:shadow-lg hover:shadow-emerald-500/10 hover:-translate-y-0.5 transition-all cursor-pointer h-full border-slate-200/90 bg-white rounded-2xl relative overflow-hidden">
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-600" />
              <CardContent className="pt-4 pb-4 px-3.5 flex flex-col justify-between h-full">
                <div className="flex items-center justify-between mb-2">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                    <Users className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                    REGISTRY <ArrowUpRight className="w-3 h-3" />
                  </span>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Patients</p>
                  <h3 className="text-xl font-black text-slate-900 mt-0.5">{totalPatients.length}</h3>
                </div>
              </CardContent>
            </Card>
          </Link>

          <Link href="/inventory" className="block group">
            <Card className="hover:border-teal-400 hover:shadow-lg hover:shadow-teal-500/10 hover:-translate-y-0.5 transition-all cursor-pointer h-full border-slate-200/90 bg-white rounded-2xl relative overflow-hidden">
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-teal-500 to-emerald-600" />
              <CardContent className="pt-4 pb-4 px-3.5 flex flex-col justify-between h-full">
                <div className="flex items-center justify-between mb-2">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                    <Pill className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-bold text-teal-700 bg-teal-50 border border-teal-200/80 px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                    STOCKS <ArrowUpRight className="w-3 h-3" />
                  </span>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Pharmacy</p>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <h3 className="text-xl font-black text-slate-900">{inventoryItems.length}</h3>
                    {lowStockCount > 0 ? (
                      <span className="text-[10px] font-bold text-rose-800 bg-rose-100 border border-rose-200 px-1.5 py-0.2 rounded-md animate-pulse">
                        {lowStockCount} low
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 border border-emerald-200 px-1.5 py-0.2 rounded-md">
                        OK
                      </span>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>

          <Link href="/ipd" className="block group">
            <Card className="hover:border-purple-400 hover:shadow-lg hover:shadow-purple-500/10 hover:-translate-y-0.5 transition-all cursor-pointer h-full border-slate-200/90 bg-white rounded-2xl relative overflow-hidden">
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-purple-500 to-violet-600" />
              <CardContent className="pt-4 pb-4 px-3.5 flex flex-col justify-between h-full">
                <div className="flex items-center justify-between mb-2">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-purple-500 to-violet-600 text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                    <Bed className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-bold text-purple-700 bg-purple-50 border border-purple-200/80 px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                    INPATIENT <ArrowUpRight className="w-3 h-3" />
                  </span>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Active IPD</p>
                  <h3 className="text-xl font-black text-purple-700 mt-0.5">{activeIpdAdmissions.length}</h3>
                </div>
              </CardContent>
            </Card>
          </Link>

          {/* ICU Devices Telemetry Card */}
          <Link href="/ipd/monitoring" className="block group">
            <Card className="hover:border-emerald-400 hover:shadow-lg hover:shadow-emerald-500/10 hover:-translate-y-0.5 transition-all cursor-pointer h-full border-slate-200/90 bg-white rounded-2xl relative overflow-hidden">
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-emerald-500 to-cyan-600" />
              <CardContent className="pt-4 pb-4 px-3.5 flex flex-col justify-between h-full">
                <div className="flex items-center justify-between mb-2">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-600 text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                    <Activity className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.5 rounded-full flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" /> LIVE
                  </span>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">ICU Telemetry</p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <h3 className="text-xl font-black text-emerald-700">6 Beds</h3>
                    <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 border border-emerald-200 px-1.5 py-0.2 rounded-md">
                      Active
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>

          <Link href="/labs" className="block group">
            <Card className="hover:border-indigo-400 hover:shadow-lg hover:shadow-indigo-500/10 hover:-translate-y-0.5 transition-all cursor-pointer h-full border-slate-200/90 bg-white rounded-2xl relative overflow-hidden">
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-indigo-500 to-purple-600" />
              <CardContent className="pt-4 pb-4 px-3.5 flex flex-col justify-between h-full">
                <div className="flex items-center justify-between mb-2">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                    <FlaskConical className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200/80 px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                    PATHOLOGY <ArrowUpRight className="w-3 h-3" />
                  </span>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Lab Reports</p>
                  <h3 className="text-xl font-black text-indigo-700 mt-0.5">{totalLabReports.length}</h3>
                </div>
              </CardContent>
            </Card>
          </Link>

          {/* ECG & X-Ray Diagnostics Card */}
          <Link href="/diagnostics" className="block group">
            <Card className="hover:border-sky-400 hover:shadow-lg hover:shadow-sky-500/10 hover:-translate-y-0.5 transition-all cursor-pointer h-full border-slate-200/90 bg-white rounded-2xl relative overflow-hidden">
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-sky-500 to-blue-600" />
              <CardContent className="pt-4 pb-4 px-3.5 flex flex-col justify-between h-full">
                <div className="flex items-center justify-between mb-2">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                    <ScanLine className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-bold text-sky-700 bg-sky-50 border border-sky-200/80 px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                    IMAGING / ECG <ArrowUpRight className="w-3 h-3" />
                  </span>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">ECG &amp; X-Ray</p>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <h3 className="text-xl font-black text-sky-700">{totalDiagnosticStudies}</h3>
                    <span className="text-[10px] font-bold text-sky-800 bg-sky-100 border border-sky-200 px-1.5 py-0.2 rounded-md">
                      {totalXrayRecords.length}X / {totalEcgRecords.length}E
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>

          <Link href="/reports" className="block group">
            <Card className="hover:border-blue-400 hover:shadow-lg hover:shadow-blue-500/10 hover:-translate-y-0.5 transition-all cursor-pointer h-full border-slate-200/90 bg-white rounded-2xl relative overflow-hidden">
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-blue-500 to-indigo-600" />
              <CardContent className="pt-4 pb-4 px-3.5 flex flex-col justify-between h-full">
                <div className="flex items-center justify-between mb-2">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                    <BarChart3 className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200/80 px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                    ANALYTICS <ArrowUpRight className="w-3 h-3" />
                  </span>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Prescriptions</p>
                  <h3 className="text-xl font-black text-slate-900 mt-0.5">{totalPrescriptions.length}</h3>
                </div>
              </CardContent>
            </Card>
          </Link>

          {/* CCTV Live Surveillance Card */}
          <Link href="/cctv" className="block group">
            <Card className="hover:border-slate-500 hover:shadow-lg hover:shadow-slate-500/10 hover:-translate-y-0.5 transition-all cursor-pointer h-full border-slate-200/90 bg-white rounded-2xl relative overflow-hidden">
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-slate-700 to-indigo-900" />
              <CardContent className="pt-4 pb-4 px-3.5 flex flex-col justify-between h-full">
                <div className="flex items-center justify-between mb-2">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-slate-700 to-indigo-900 text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                    <Cctv className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200/80 px-1.5 py-0.5 rounded-full flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> LIVE
                  </span>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">CCTV Safety</p>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <h3 className="text-xl font-black text-indigo-900">{cctvStats.onlineCameras} Live</h3>
                    {cctvStats.criticalAlerts > 0 ? (
                      <span className="text-[10px] font-bold text-rose-800 bg-rose-100 border border-rose-200 px-1.5 py-0.2 rounded-md animate-pulse">
                        {cctvStats.criticalAlerts} alerts
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold text-slate-500">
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
              <Card className="bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 text-white cursor-pointer hover:from-blue-700 hover:to-purple-700 hover:shadow-xl hover:shadow-indigo-500/25 hover:-translate-y-0.5 transition-all shadow-md h-full border-0 rounded-2xl relative overflow-hidden">
                <div className="absolute -right-3 -bottom-3 w-16 h-16 bg-white/10 rounded-full blur-xs pointer-events-none" />
                <CardContent className="pt-4 pb-4 px-3.5 flex flex-col justify-between h-full">
                  <div className="flex items-center justify-between mb-2">
                    <div className="w-8 h-8 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white border border-white/30 shadow-xs group-hover:scale-105 transition-transform">
                      <PlusCircle className="w-4 h-4 text-white" />
                    </div>
                    <span className="text-[10px] font-bold text-white bg-white/20 px-2 py-0.5 rounded-full flex items-center gap-0.5">
                      NEW RX <Sparkles className="w-2.5 h-2.5" />
                    </span>
                  </div>
                  <div>
                    <h3 className="text-sm font-black leading-tight text-white tracking-tight">New Consultation</h3>
                    <p className="text-blue-100 text-[10px] font-medium mt-0.5">Start OPD Visit</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ) : role === 'receptionist' ? (
            <Link href="/patients/register" className="block col-span-2 md:col-span-1 xl:col-span-1 h-full group">
              <Card className="bg-gradient-to-br from-amber-500 via-orange-500 to-amber-600 text-white cursor-pointer hover:from-amber-600 hover:to-orange-600 hover:shadow-xl hover:shadow-amber-500/25 hover:-translate-y-0.5 transition-all shadow-md h-full border-0 rounded-2xl relative overflow-hidden">
                <div className="absolute -right-3 -bottom-3 w-16 h-16 bg-white/10 rounded-full blur-xs pointer-events-none" />
                <CardContent className="pt-4 pb-4 px-3.5 flex flex-col justify-between h-full">
                  <div className="flex items-center justify-between mb-2">
                    <div className="w-8 h-8 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white border border-white/30 shadow-xs group-hover:scale-105 transition-transform">
                      <UserPlus className="w-4 h-4 text-white" />
                    </div>
                    <span className="text-[10px] font-bold text-white bg-white/20 px-2 py-0.5 rounded-full flex items-center gap-0.5">
                      INTAKE <ArrowUpRight className="w-2.5 h-2.5" />
                    </span>
                  </div>
                  <div>
                    <h3 className="text-sm font-black leading-tight text-white tracking-tight">Register Patient</h3>
                    <p className="text-amber-100 text-[10px] font-medium mt-0.5">New OPD Token</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ) : null}
        </div>

        {/* Fast Patient & Clinical Records Search Bar */}
        <div id="patient-search-section" className="mb-6">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 p-4 sm:p-5 bg-gradient-to-r from-blue-50/70 via-white to-indigo-50/60 rounded-2xl border border-blue-200/80 shadow-2xs">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">Patient &amp; Clinical Search Hub</h2>
                  <span className="text-[10px] font-bold text-blue-700 bg-blue-100/80 border border-blue-200 px-2 py-0.2 rounded-full">
                    Universal Lookup
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[11px] text-slate-500 font-medium">
                  <span className="text-slate-400">Search by:</span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-700 bg-blue-50 border border-blue-200/80 px-1.5 py-0.2 rounded-md">
                    <User className="w-2.5 h-2.5" /> Name
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.2 rounded-md">
                    <Phone className="w-2.5 h-2.5" /> Mobile
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-purple-700 bg-purple-50 border border-purple-200/80 px-1.5 py-0.2 rounded-md">
                    <FileText className="w-2.5 h-2.5" /> Reg No
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200/80 px-1.5 py-0.2 rounded-md">
                    <ShieldCheck className="w-2.5 h-2.5" /> ABHA ID
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-700 bg-rose-50 border border-rose-200/80 px-1.5 py-0.2 rounded-md">
                    <Stethoscope className="w-2.5 h-2.5" /> Diagnosis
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
            <Card className="border-blue-200 bg-white shadow-sm rounded-2xl overflow-hidden">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 gap-2 bg-gradient-to-r from-blue-50/50 to-indigo-50/30 border-b border-blue-100/60">
                <div>
                  <CardTitle className="text-base font-bold text-blue-900 flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-blue-600 text-white flex items-center justify-center text-xs">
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
                    <Button variant="outline" size="sm" className="text-xs h-8 rounded-xl border-blue-200 text-blue-700 hover:bg-blue-50">
                      View in Patients Directory
                    </Button>
                  </Link>
                  {canDo(role, 'patient:register') && (
                    <Link href="/patients/register">
                      <Button size="sm" className="text-xs h-8 bg-amber-600 hover:bg-amber-700 text-white gap-1 rounded-xl shadow-xs">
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
                    {matchingPatients.map((p) => {
                      const isFemale = p.gender?.toLowerCase().startsWith('f');
                      return (
                        <div key={p.id} className="bg-white border border-slate-200/90 rounded-xl p-3.5 hover:border-blue-300 hover:shadow-md transition-all">
                          <div className="flex items-start gap-3">
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 shadow-2xs ${
                              isFemale ? 'bg-rose-100 text-rose-700 border border-rose-200' : 'bg-blue-100 text-blue-700 border border-blue-200'
                            }`}>
                              {p.name.charAt(0).toUpperCase()}
                            </div>
                            <div className="flex-1 min-w-0">
                              <Link href={`/patient/${p.id}`} className="font-bold text-slate-900 hover:text-blue-600 hover:underline text-sm block truncate">
                                {p.name}
                              </Link>
                              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                {p.regNo && (
                                  <span className="font-mono text-[10px] text-blue-700 font-bold bg-blue-50 border border-blue-200/80 px-1.5 py-0.2 rounded">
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
                                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-amber-800 font-semibold bg-amber-50 border border-amber-200/80 px-1.5 py-0.2 rounded mt-1">
                                  <ShieldCheck className="w-2.5 h-2.5 text-amber-600" /> ABHA: {p.abhaId}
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
                                <Button size="sm" className="w-full text-xs h-7.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold rounded-lg shadow-2xs gap-1">
                                  <PlusCircle className="w-3 h-3" /> Consult
                                </Button>
                              </Link>
                            )}
                            {canDo(role, 'appointment:manage') && (
                              <Link href="/appointments" className="flex-1">
                                <Button variant="ghost" size="sm" className="w-full text-xs h-7.5 text-indigo-700 hover:bg-indigo-50 rounded-lg">
                                  <CalendarCheck className="w-3 h-3 mr-1" /> Queue
                                </Button>
                              </Link>
                            )}
                          </div>
                        </div>
                      );
                    })}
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
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-blue-600" /> Hospital Manager Operations &amp; Stores Workspace
                </h2>
                <p className="text-xs text-slate-500">Material Procurement, Asset Maintenance, Stock Flow &amp; Daily Cash Audit</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <Link href="/requisitions" className="block group">
                <Card className="border-indigo-200 bg-indigo-50/70 hover:border-indigo-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-4 flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-indigo-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-white shadow-xs">
                      <PackagePlus className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-slate-900 text-sm">Material Requisitions</p>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-200 text-indigo-900">Procure</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">Request bulk drugs, IV fluids &amp; surgical materials</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/daybook" className="block group">
                <Card className="border-emerald-200 bg-emerald-50/70 hover:border-emerald-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-4 flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-emerald-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-white shadow-xs">
                      <Layers className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-slate-900 text-sm">Operations Daybook</p>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-200 text-emerald-900">Audit</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">Track stock flow, daily P&amp;L and cash reconciliation</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/manager" className="block group">
                <Card className="border-blue-200 bg-blue-50/70 hover:border-blue-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-4 flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-blue-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-white shadow-xs">
                      <Wrench className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-slate-900 text-sm">Stores &amp; Assets</p>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-200 text-blue-900">Assets</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">Surgical instruments, calibration &amp; maintenance</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/inventory" className="block group">
                <Card className="border-purple-200 bg-purple-50/70 hover:border-purple-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-4 flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-purple-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-white shadow-xs">
                      <Pill className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-slate-900 text-sm">Pharmacy Stock</p>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-200 text-purple-900">Stock</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">Live inventory, threshold limits &amp; expiring batches</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </div>
          </div>
        )}

        {/* 2. PHARMACIST WORKSPACE */}
        {role === 'pharmacist' && (
          <div className="mb-6 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Pill className="w-4 h-4 text-emerald-600" /> Central Pharmacy &amp; Dispensing Workspace
                </h2>
                <p className="text-xs text-slate-500">Prescription Dispensing, Live Stock Control, Supply Indents &amp; Usage Ledger</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <Link href="/pharmacy" className="block group">
                <Card className="border-emerald-200 bg-emerald-50/70 hover:border-emerald-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-4 flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-emerald-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-white shadow-xs">
                      <Pill className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-slate-900 text-sm">Dispense Station</p>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-200 text-emerald-900">Live Rx</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">Review doctor prescriptions &amp; dispense medicines</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/inventory" className="block group">
                <Card className="border-purple-200 bg-purple-50/70 hover:border-purple-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-4 flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-purple-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-white shadow-xs">
                      <Layers className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-slate-900 text-sm">Pharmacy Inventory</p>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-200 text-purple-900">Batches</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">Manage stock counts, batch numbers &amp; expiry dates</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/requisitions" className="block group">
                <Card className="border-indigo-200 bg-indigo-50/70 hover:border-indigo-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-4 flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-indigo-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-white shadow-xs">
                      <PackagePlus className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-slate-900 text-sm">Material Requisitions</p>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-200 text-indigo-900">Procure</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">Order bulk oral drugs, IV fluids &amp; injectables</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/daybook" className="block group">
                <Card className="border-teal-200 bg-teal-50/70 hover:border-teal-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-4 flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-teal-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-white shadow-xs">
                      <Receipt className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-slate-900 text-sm">Stock Flow &amp; Usage</p>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-teal-200 text-teal-900">Usage</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">Daily inward stock, patient usage &amp; expired losses</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </div>
          </div>
        )}

        {/* 3. DOCTOR WORKSPACE */}
        {role === 'doctor' && (
          <div className="mb-6 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <PlusCircle className="w-4 h-4 text-blue-600" /> Clinical Care &amp; Consultation Workspace
                </h2>
                <p className="text-xs text-slate-500">Digital Prescriptions, Inpatient Ward Rounds, ICU Telemetry &amp; OT Material Indents</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7 gap-3.5">
              <Link href="/prescription/new" className="block group">
                <Card className="border-blue-200 bg-blue-50/80 hover:border-blue-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-3.5 flex flex-col justify-between h-full">
                    <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white mb-2 group-hover:scale-105 transition-transform">
                      <PlusCircle className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 text-xs">New Consultation</p>
                      <p className="text-[11px] text-slate-600 mt-0.5">Prescribe with drug safety &amp; seal</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/appointments/queue" className="block group">
                <Card className="border-indigo-200 bg-indigo-50/80 hover:border-indigo-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-3.5 flex flex-col justify-between h-full">
                    <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center text-white mb-2 group-hover:scale-105 transition-transform">
                      <CalendarCheck className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center justify-between">
                        <p className="font-bold text-slate-900 text-xs">OPD Queue</p>
                        <span className="text-[10px] font-bold text-indigo-700 bg-indigo-100 px-1 rounded">{waitingQueueCount} wait</span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5">Triage status &amp; patient vitals</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/ipd" className="block group">
                <Card className="border-purple-200 bg-purple-50/80 hover:border-purple-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-3.5 flex flex-col justify-between h-full">
                    <div className="w-9 h-9 rounded-lg bg-purple-600 flex items-center justify-center text-white mb-2 group-hover:scale-105 transition-transform">
                      <Bed className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center justify-between">
                        <p className="font-bold text-slate-900 text-xs">Inpatient Wards</p>
                        <span className="text-[10px] font-bold text-purple-700 bg-purple-100 px-1 rounded">{activeIpdAdmissions.length} beds</span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5">Ward rounds &amp; discharge</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/ipd/monitoring" className="block group">
                <Card className="border-emerald-200 bg-emerald-50/80 hover:border-emerald-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-3.5 flex flex-col justify-between h-full">
                    <div className="w-9 h-9 rounded-lg bg-emerald-600 flex items-center justify-center text-white mb-2 group-hover:scale-105 transition-transform">
                      <Activity className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 text-xs">ICU Telemetry</p>
                      <p className="text-[11px] text-slate-600 mt-0.5">Live waveforms &amp; alarms</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/labs" className="block group">
                <Card className="border-amber-200 bg-amber-50/80 hover:border-amber-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-3.5 flex flex-col justify-between h-full">
                    <div className="w-9 h-9 rounded-lg bg-amber-600 flex items-center justify-center text-white mb-2 group-hover:scale-105 transition-transform">
                      <FlaskConical className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 text-xs">Diagnostic Labs</p>
                      <p className="text-[11px] text-slate-600 mt-0.5">Blood, pathology &amp; scans</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/diagnostics" className="block group">
                <Card className="border-sky-200 bg-sky-50/80 hover:border-sky-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-3.5 flex flex-col justify-between h-full">
                    <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center text-white mb-2 group-hover:scale-105 transition-transform shadow-xs">
                      <ScanLine className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 text-xs">ECG &amp; X-Ray</p>
                      <p className="text-[11px] text-slate-600 mt-0.5">PACS imaging &amp; 12-lead ECG</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/requisitions" className="block group">
                <Card className="border-rose-200 bg-rose-50/80 hover:border-rose-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-3.5 flex flex-col justify-between h-full">
                    <div className="w-9 h-9 rounded-lg bg-rose-600 flex items-center justify-center text-white mb-2 group-hover:scale-105 transition-transform">
                      <PackagePlus className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 text-xs">OT &amp; Drug Indents</p>
                      <p className="text-[11px] text-slate-600 mt-0.5">Order surgical items &amp; IVs</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </div>
          </div>
        )}

        {/* 4. ADMIN DOCTOR WORKSPACE */}
        {role === 'admin_doctor' && (
          <div className="mb-6 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" /> Hospital Executive &amp; Clinical Administration Desk
                </h2>
                <p className="text-xs text-slate-500">Executive Command: Consultations, Bulk Material Indents, Daybook Financial Audit &amp; Stores</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7 gap-3.5">
              <Link href="/prescription/new" className="block group">
                <Card className="border-blue-200 bg-blue-50/70 hover:border-blue-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-3.5 flex flex-col justify-between h-full">
                    <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white mb-2 group-hover:scale-105 transition-transform">
                      <PlusCircle className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 text-xs">Consultation Desk</p>
                      <p className="text-[11px] text-slate-600 mt-0.5">New prescription &amp; visits</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/requisitions" className="block group">
                <Card className="border-indigo-200 bg-indigo-50/70 hover:border-indigo-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-3.5 flex flex-col justify-between h-full">
                    <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center text-white mb-2 group-hover:scale-105 transition-transform">
                      <PackagePlus className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 text-xs">Material Requisitions</p>
                      <p className="text-[11px] text-slate-600 mt-0.5">Bulk procurement &amp; indents</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/daybook" className="block group">
                <Card className="border-emerald-200 bg-emerald-50/70 hover:border-emerald-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-3.5 flex flex-col justify-between h-full">
                    <div className="w-9 h-9 rounded-lg bg-emerald-600 flex items-center justify-center text-white mb-2 group-hover:scale-105 transition-transform">
                      <Layers className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 text-xs">Daybook Audit</p>
                      <p className="text-[11px] text-slate-600 mt-0.5">Daily P&amp;L &amp; cash drawer</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/manager" className="block group">
                <Card className="border-slate-300 bg-slate-100/70 hover:border-slate-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-3.5 flex flex-col justify-between h-full">
                    <div className="w-9 h-9 rounded-lg bg-slate-700 flex items-center justify-center text-white mb-2 group-hover:scale-105 transition-transform">
                      <Wrench className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 text-xs">Hospital Assets</p>
                      <p className="text-[11px] text-slate-600 mt-0.5">Equipment &amp; calibration</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/reports" className="block group">
                <Card className="border-purple-200 bg-purple-50/70 hover:border-purple-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-3.5 flex flex-col justify-between h-full">
                    <div className="w-9 h-9 rounded-lg bg-purple-600 flex items-center justify-center text-white mb-2 group-hover:scale-105 transition-transform">
                      <BarChart3 className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 text-xs">Analytics &amp; IDSP</p>
                      <p className="text-[11px] text-slate-600 mt-0.5">Disease reporting &amp; ledger</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/diagnostics" className="block group">
                <Card className="border-sky-200 bg-sky-50/70 hover:border-sky-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-3.5 flex flex-col justify-between h-full">
                    <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center text-white mb-2 group-hover:scale-105 transition-transform shadow-xs">
                      <ScanLine className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 text-xs">ECG &amp; X-Ray</p>
                      <p className="text-[11px] text-slate-600 mt-0.5">Imaging &amp; cardiology</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/settings" className="block group">
                <Card className="border-amber-200 bg-amber-50/70 hover:border-amber-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-3.5 flex flex-col justify-between h-full">
                    <div className="w-9 h-9 rounded-lg bg-amber-600 flex items-center justify-center text-white mb-2 group-hover:scale-105 transition-transform">
                      <Settings className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 text-xs">Clinic Security</p>
                      <p className="text-[11px] text-slate-600 mt-0.5">Master passcode &amp; profiles</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </div>
          </div>
        )}

        {/* 5. NURSE WORKSPACE */}
        {role === 'nurse' && (
          <div className="mb-6 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-600" /> Nursing Care &amp; Inpatient Ward Workspace
                </h2>
                <p className="text-xs text-slate-500">Inpatient Bed Care, Bedside Telemetry Monitoring, OPD Triage &amp; Specimen Access</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <Link href="/ipd" className="block group">
                <Card className="border-purple-200 bg-purple-50/70 hover:border-purple-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-4 flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-purple-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-white shadow-xs">
                      <Bed className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-slate-900 text-sm">Inpatient Wards</p>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-200 text-purple-900">{activeIpdAdmissions.length} Active</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">Nursing care, patient vitals &amp; medication schedules</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/ipd/monitoring" className="block group">
                <Card className="border-emerald-200 bg-emerald-50/70 hover:border-emerald-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-4 flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-emerald-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-white shadow-xs">
                      <Activity className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-slate-900 text-sm">ICU Telemetry</p>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-200 text-emerald-900">Live Waveforms</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">Monitor multi-parameter bedside monitors &amp; alarms</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/appointments/queue" className="block group">
                <Card className="border-blue-200 bg-blue-50/70 hover:border-blue-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-4 flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-blue-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-white shadow-xs">
                      <CalendarCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-slate-900 text-sm">OPD Triage</p>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-200 text-blue-900">{waitingQueueCount} Queue</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">Record patient vitals (BP, SpO2, Pulse, Temp)</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/labs" className="block group">
                <Card className="border-indigo-200 bg-indigo-50/70 hover:border-indigo-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-4 flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-indigo-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-white shadow-xs">
                      <FlaskConical className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-slate-900 text-sm">Lab Specimens</p>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-200 text-indigo-900">Tests</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">Review prescribed tests &amp; specimen collection</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/diagnostics" className="block group">
                <Card className="border-sky-200 bg-sky-50/70 hover:border-sky-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-4 flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-white shadow-xs">
                      <ScanLine className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-slate-900 text-sm">ECG &amp; X-Ray</p>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-200 text-sky-900">Imaging</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">View patient radiographs &amp; 12-lead ECGs</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </div>
          </div>
        )}

        {/* 6. RECEPTIONIST WORKSPACE */}
        {role === 'receptionist' && (
          <div className="mb-6 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-amber-600" /> Front Desk &amp; Patient Registration Workspace
                </h2>
                <p className="text-xs text-slate-500">Patient Intake, OPD Tokens, Cash/UPI Invoicing &amp; Facility Surveillance</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Link href="/patients/register" className="block group">
                <Card className="border-amber-200 bg-amber-50 hover:border-amber-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="pt-4 pb-4 px-5 flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-amber-500 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-white shadow-xs">
                      <UserPlus className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-bold text-amber-900 text-sm">Register New Patient</p>
                      <p className="text-xs text-amber-700 mt-0.5">Add name, age, phone, ABHA ID</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/appointments" className="block group">
                <Card className="border-blue-200 bg-blue-50 hover:border-blue-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="pt-4 pb-4 px-5 flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-blue-500 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-white shadow-xs">
                      <CalendarCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-bold text-blue-900 text-sm">OPD Queue &amp; Tokens</p>
                      <p className="text-xs text-blue-700 mt-0.5">{waitingQueueCount} waiting · {todayAppointments.length} today</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/billing" className="block group">
                <Card className="border-emerald-200 bg-emerald-50 hover:border-emerald-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="pt-4 pb-4 px-5 flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-emerald-500 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-white shadow-xs">
                      <Receipt className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-bold text-emerald-900 text-sm">Billing &amp; Invoices</p>
                      <p className="text-xs text-emerald-700 mt-0.5">Create invoices &amp; collect payments</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/patients" className="block group">
                <Card className="border-indigo-200 bg-indigo-50 hover:border-indigo-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="pt-4 pb-4 px-5 flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-indigo-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-white shadow-xs">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-bold text-indigo-900 text-sm">Patient Directory</p>
                      <p className="text-xs text-indigo-700 mt-0.5">Search patient records &amp; history</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </div>
          </div>
        )}

        {/* 7. LAB TECHNICIAN WORKSPACE */}
        {role === 'lab_technician' && (
          <div className="mb-6 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FlaskConical className="w-4 h-4 text-indigo-600" /> Diagnostic Pathology &amp; Laboratory Workspace
                </h2>
                <p className="text-xs text-slate-500">Sample Accessioning, Investigation Entry, Report Generation &amp; Security</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Link href="/labs" className="block group">
                <Card className="border-indigo-200 bg-indigo-50/70 hover:border-indigo-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-4 flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-indigo-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-white shadow-xs">
                      <FlaskConical className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-slate-900 text-sm">Lab Workbench</p>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-200 text-indigo-900">{totalLabReports.length} Reports</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">Enter lab findings, blood tests &amp; authorize reports</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/diagnostics" className="block group">
                <Card className="border-sky-200 bg-sky-50/70 hover:border-sky-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-4 flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-white shadow-xs">
                      <ScanLine className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-slate-900 text-sm">ECG &amp; X-Ray Station</p>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-200 text-sky-900">{totalDiagnosticStudies} Studies</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">Upload radiograph scans, record ECG tracings &amp; intervals</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/patients" className="block group">
                <Card className="border-blue-200 bg-blue-50/70 hover:border-blue-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-4 flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-blue-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-white shadow-xs">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-slate-900 text-sm">Patient Files</p>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-200 text-blue-900">Lookup</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">Search patient files &amp; doctor investigation orders</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>

              <Link href="/cctv" className="block group">
                <Card className="border-slate-300 bg-slate-50 hover:border-slate-400 hover:shadow-md transition-all cursor-pointer h-full">
                  <CardContent className="p-4 flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-slate-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform text-white shadow-xs">
                      <Cctv className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-slate-900 text-sm">Facility Safety</p>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-200 text-slate-800">CCTV</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">Monitor laboratory access doors &amp; perimeter feeds</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </div>
          </div>
        )}

        {/* Recent Records — only shown for clinical roles */}
        {role !== 'receptionist' && role !== 'lab_technician' && (
        <Card className="border-slate-200/90 bg-white rounded-2xl shadow-xs overflow-hidden">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-50/80 to-blue-50/40 border-b border-slate-200/80 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shadow-xs shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <CardTitle className="text-base sm:text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
                  <span>{query ? `Matching Consultations for "${query}"` : "Recent Patient Consultations"}</span>
                  <span className="text-[11px] font-bold text-blue-700 bg-blue-100/80 border border-blue-200 px-2 py-0.2 rounded-full">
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
                <FileText className="w-12 h-12 mx-auto mb-3 opacity-20 text-blue-500" />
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
                    <Button size="sm" className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold rounded-xl shadow-xs">
                      Start First Consultation
                    </Button>
                  </Link>
                ) : (
                  <Link href="/patients/register">
                    <Button size="sm" className="bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl shadow-xs">
                      Register New Patient
                    </Button>
                  </Link>
                )}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/50 hover:bg-slate-50/50">
                    <TableHead className="font-bold text-slate-700"><span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5 text-blue-600" /> Date</span></TableHead>
                    <TableHead className="font-bold text-slate-700"><span className="flex items-center gap-1.5"><User className="w-3.5 h-3.5 text-emerald-600" /> Patient Name</span></TableHead>
                    <TableHead className="font-bold text-slate-700"><span className="flex items-center gap-1.5"><Users className="w-3.5 h-3.5 text-purple-600" /> Age / Gender</span></TableHead>
                    <TableHead className="font-bold text-slate-700"><span className="flex items-center gap-1.5"><Stethoscope className="w-3.5 h-3.5 text-rose-600" /> Clinical Diagnosis</span></TableHead>
                    <TableHead className="text-right font-bold text-slate-700"><span className="flex items-center justify-end gap-1.5"><Sparkles className="w-3.5 h-3.5 text-amber-500" /> Actions</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {typedResults.map((px) => {
                    const isFemale = px.patient.gender?.toLowerCase().startsWith('f');
                    return (
                      <TableRow key={px.id} className="hover:bg-blue-50/30 transition-colors">
                        <TableCell className="font-medium text-slate-700 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-100/80 px-2.5 py-1 rounded-lg border border-slate-200/80">
                            <Clock className="w-3 h-3 text-blue-500" />
                            {px.createdAt ? formatDate(px.createdAt) : "N/A"}
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs ${
                              isFemale ? 'bg-rose-100 text-rose-700 border border-rose-200' : 'bg-blue-100 text-blue-700 border border-blue-200'
                            }`}>
                              {px.patient.name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <Link href={`/patient/${px.patientId}`} className="text-blue-700 hover:text-blue-900 hover:underline font-bold text-xs block">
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
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                            isFemale ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-blue-50 text-blue-700 border-blue-200'
                          }`}>
                            {px.patient.age}y &bull; {px.patient.gender}
                          </span>
                        </TableCell>
                        <TableCell className="max-w-xs">
                          {px.diagnosis ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50/80 text-blue-900 border border-blue-200/70 max-w-xs truncate">
                              <Stethoscope className="w-3 h-3 text-blue-600 shrink-0" />
                              <span className="truncate">{px.diagnosis}</span>
                            </span>
                          ) : (
                            <span className="text-slate-400 text-xs italic">Routine Consultation</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5 pr-2">
                            <Link href={`/prescription/${px.id}?send=whatsapp`}>
                              <Button size="sm" className="h-8 gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs" title="Send Prescription to Patient via WhatsApp">
                                <MessageCircle className="w-3.5 h-3.5 text-white" /> WhatsApp
                              </Button>
                            </Link>
                            <Link href={`/prescription/${px.id}/edit`}>
                              <Button variant="outline" size="sm" className="h-8 px-2.5 text-blue-700 bg-blue-50/80 hover:bg-blue-100 border border-blue-200/80 font-semibold text-xs rounded-xl gap-1" title="Edit Prescription">
                                <Edit className="w-3.5 h-3.5 text-blue-600" /> Edit
                              </Button>
                            </Link>
                            <Link href={`/prescription/${px.id}`}>
                              <Button variant="outline" size="sm" className="h-8 gap-1.5 text-slate-700 bg-white hover:bg-slate-50 border border-slate-200/90 font-semibold text-xs rounded-xl shadow-2xs">
                                <ExternalLink className="w-3.5 h-3.5 text-indigo-600" /> View/Print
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
