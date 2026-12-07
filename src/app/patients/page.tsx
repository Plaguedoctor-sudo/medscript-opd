import { db } from "@/db";
import { patients, prescriptions } from "@/db/schema";
import { desc, like, or, count } from "drizzle-orm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import Link from "next/link";
import { Users, PlusCircle, UserPlus, ArrowLeft, Phone, Fingerprint, BarChart3, FileSpreadsheet, Receipt, Bed, FlaskConical, CalendarCheck, Pill, AlertTriangle, Edit } from "lucide-react";
import { DashboardSearch } from "@/components/DashboardSearch";
import { Patient } from "@/types";
import { requirePermission, getSecurityConfig, getCurrentUserRole, getCurrentUser, canDo } from "@/lib/auth";
import { LockDeskButton } from "@/components/LockDeskButton";
import { PrivacyShield } from "@/components/PrivacyShield";
import { UserProfileMenu } from "@/components/UserProfileMenu";
import { MaskedIdentifier } from "@/components/MaskedIdentifier";
import { SecurityAlertBell } from "@/components/SecurityAlertBell";
import { MedScriptSymbol } from "@/components/MedScriptSymbol";
import { EditPatientModal } from "@/app/patient/[id]/EditPatientModal";
import { PatientsImportButton } from "@/components/PatientsImportButton";
import { decryptPhi } from "@/lib/crypto-storage";

export const dynamic = 'force-dynamic';

export default async function PatientsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requirePermission('patient:view', '/patients');
  const [{ securityEnabled }, role, currentUser] = await Promise.all([
    getSecurityConfig(),
    getCurrentUserRole(),
    getCurrentUser(),
  ]);
  const query = (await searchParams)?.q;
  const clean = query ? query.trim() : "";
  let hyphenated = clean;
  if (/^\d{9,}$/.test(clean)) {
    hyphenated = `${clean.slice(0, 8)}-${clean.slice(8)}`;
  }
  const digitsOnly = clean.replace(/\D/g, "");

  // Fetch patients, optionally filtered by search
  const patientList = await db
    .select()
    .from(patients)
    .where(
      clean
        ? or(
            like(patients.name, `%${clean}%`),
            like(patients.phone, `%${clean}%`),
            digitsOnly.length >= 3 ? like(patients.phone, `%${digitsOnly}%`) : undefined,
            like(patients.abhaId, `%${clean}%`),
            like(patients.regNo, `%${clean}%`),
            like(patients.regNo, `%${hyphenated}%`)
          )
        : undefined
    )
    .orderBy(desc(patients.createdAt));

  const decryptedPatients = patientList.map(p => ({
    ...p,
    phone: decryptPhi(p.phone),
    abhaId: decryptPhi(p.abhaId),
    abhaAddress: decryptPhi(p.abhaAddress),
  }));

  // Get prescription counts per patient
  const prescriptionCounts = await db
    .select({
      patientId: prescriptions.patientId,
      count: count(prescriptions.id),
    })
    .from(prescriptions)
    .groupBy(prescriptions.patientId);

  const countMap = new Map<number, number>();
  for (const item of prescriptionCounts) {
    countMap.set(item.patientId, item.count);
  }

  const typedPatients = decryptedPatients as Patient[];

  return (
    <div className="min-h-screen bg-gradient-to-b from-violet-50/40 via-background to-teal-50/40 pb-12">
      {/* Top Navbar */}
      <nav className="bg-card/95 backdrop-blur-md border-b border-border shadow-2xs sticky top-0 z-10">
        <div className="h-1 w-full bg-gradient-to-r from-blue-600 via-violet-500 to-emerald-500" />
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/">
              <Button variant="ghost" size="icon" title="Dashboard">
                <ArrowLeft className="w-5 h-5" />
              </Button>
            </Link>
            <div className="flex items-center gap-2.5">
              <MedScriptSymbol size="sm" variant="vibrant" />
              <span className="text-xl font-extrabold bg-gradient-to-r from-violet-800 via-blue-700 to-teal-700 bg-clip-text text-transparent tracking-tight whitespace-nowrap">Patients Directory</span>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <UserProfileMenu user={currentUser} role={role} securityEnabled={securityEnabled} />
            <PrivacyShield />
            <SecurityAlertBell />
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
              <Link href="/ipd">
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600">
                  <Bed className="w-4 h-4 text-purple-600" /> IPD
                </Button>
              </Link>
              {canDo(role, 'lab:view') && (
                <Link href="/labs">
                  <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600">
                    <FlaskConical className="w-4 h-4 text-indigo-600" /> Labs
                  </Button>
                </Link>
              )}
              {canDo(role, 'billing:view') && (
                <Link href="/billing">
                  <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600">
                    <Receipt className="w-4 h-4 text-emerald-600" /> Billing
                  </Button>
                </Link>
              )}
              {canDo(role, 'reports:view') && (
                <Link href="/reports">
                  <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600">
                    <BarChart3 className="w-4 h-4 text-blue-600" /> Reports &amp; Export
                  </Button>
                </Link>
              )}
              <PatientsImportButton />
            </div>
            {(role === 'admin_doctor' || role === 'doctor') && (
              <Link href="/prescription/new">
                <Button size="sm" className="gap-1.5 text-xs shadow-xs">
                  <PlusCircle className="w-4 h-4" /> New Consultation
                </Button>
              </Link>
            )}
            {(role === 'nurse' || role === 'receptionist') && (
              <Link href="/patients/register">
                <Button size="sm" className="gap-1.5 text-xs shadow-xs bg-amber-600 hover:bg-amber-700 text-white">
                  <PlusCircle className="w-4 h-4" /> Register Patient
                </Button>
              </Link>
            )}
            {securityEnabled && <LockDeskButton />}
          </div>
        </div>
      </nav>

      <main className="container mx-auto px-4 py-8 space-y-6 max-w-6xl">
        <Card className="border-slate-200">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-xl">
                {query ? `Search Results for "${query}" (${typedPatients.length})` : `All Registered Patients (${typedPatients.length})`}
              </CardTitle>
              <p className="text-sm text-slate-500 mt-1">
                Browse patient health records, contact information, and prescription history.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <DashboardSearch />
              {canDo(role, 'reports:view') && (
                <Link href="/reports">
                  <Button variant="outline" size="sm" className="gap-1.5 text-xs h-9 text-slate-700">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-blue-600" /> Export CSV
                  </Button>
                </Link>
              )}
              {canDo(role, 'patient:register') && (
                <Link href="/patients/register">
                  <Button size="sm" className="gap-1.5 text-xs h-9 bg-amber-600 hover:bg-amber-700 text-white">
                    <UserPlus className="w-3.5 h-3.5" /> Register Patient
                  </Button>
                </Link>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {typedPatients.length === 0 ? (
              <div className="text-center py-16 text-slate-500">
                <Users className="w-12 h-12 mx-auto mb-3 opacity-25" />
                <p className="text-base font-medium mb-1">
                  {query ? "No patients matching your search." : "No patients registered yet."}
                </p>
                <p className="text-sm text-slate-400 mb-4">
                  {canDo(role, 'prescription:create')
                    ? "Patients are automatically registered when creating a new consultation."
                    : "Register a new patient to get started."}
                </p>
                {canDo(role, 'prescription:create') ? (
                  <Link href="/prescription/new">
                    <Button size="sm">Start New Consultation</Button>
                  </Link>
                ) : canDo(role, 'patient:register') ? (
                  <Link href="/patients/register">
                    <Button size="sm" className="bg-amber-600 hover:bg-amber-700 text-white gap-2">
                      <UserPlus className="w-4 h-4" /> Register New Patient
                    </Button>
                  </Link>
                ) : null}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reg. No.</TableHead>
                    <TableHead>Patient Name</TableHead>
                    <TableHead>Age / Gender</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>ABHA ID</TableHead>
                    <TableHead className="text-center">Consultations</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {typedPatients.map((patient) => {
                    const totalVisits = countMap.get(patient.id) || 0;
                    return (
                      <TableRow key={patient.id} className="hover:bg-slate-50/80">
                        <TableCell>
                          <span className="font-mono text-xs font-semibold bg-slate-100 text-slate-800 border border-slate-200 px-2 py-0.5 rounded">
                            {patient.regNo || `#${patient.id}`}
                          </span>
                        </TableCell>
                        <TableCell className="font-semibold text-slate-900">
                          <div className="flex flex-col gap-0.5">
                            <div className="flex items-center gap-1.5">
                              <Link href={`/patient/${patient.id}`} className="text-blue-600 hover:underline">
                                {patient.name}
                              </Link>
                              {patient.bloodGroup && (
                                <span className="font-mono text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 px-1.5 py-0.2 rounded">
                                  {patient.bloodGroup}
                                </span>
                              )}
                            </div>
                            {patient.allergies && (
                              <div className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded max-w-fit">
                                <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
                                <span className="truncate max-w-[200px]" title={patient.allergies}>
                                  {patient.allergies}
                                </span>
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-slate-700">
                          {patient.age}y / {patient.gender}
                        </TableCell>
                        <TableCell className="text-slate-600">
                          <MaskedIdentifier
                            value={patient.phone}
                            type="phone"
                            icon={<Phone className="w-3.5 h-3.5 text-slate-400" />}
                          />
                        </TableCell>
                        <TableCell className="text-slate-600">
                          <MaskedIdentifier
                            value={patient.abhaId}
                            type="abha"
                            icon={<Fingerprint className="w-3.5 h-3.5 text-slate-400" />}
                          />
                        </TableCell>
                        <TableCell className="text-center">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800">
                            {totalVisits} {totalVisits === 1 ? "visit" : "visits"}
                          </span>
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <EditPatientModal
                              patient={patient}
                              triggerButton={
                                <Button variant="ghost" size="sm" className="h-8 px-2 text-slate-600 hover:text-slate-900 gap-1 text-xs" title="Edit demographics & allergies">
                                  <Edit className="w-3.5 h-3.5" /> Edit
                                </Button>
                              }
                            />
                            <Link href={`/patient/${patient.id}`}>
                              <Button variant="outline" size="sm" className="h-8 text-xs">
                                History
                              </Button>
                            </Link>
                            {(role === 'admin_doctor' || role === 'doctor') && (
                              <Link href={`/prescription/new?patientId=${patient.id}`}>
                                <Button size="sm" className="h-8 gap-1 shadow-2xs text-xs">
                                  <PlusCircle className="w-3.5 h-3.5" /> Consult
                                </Button>
                              </Link>
                            )}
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
      </main>
    </div>
  );
}
