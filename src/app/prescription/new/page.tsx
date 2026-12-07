import NewPrescriptionForm from "./form";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ArrowLeft, Settings, KeyRound, AlertTriangle, Users, Home } from "lucide-react";
import { MedScriptSymbol } from "@/components/MedScriptSymbol";
import { db } from "@/db";
import { prescriptions, patients } from "@/db/schema";
import { eq } from "drizzle-orm";
import { Patient, Prescription, SafeClinicSettings } from "@/types";
import { getCurrentUserRole, isDoctor, getSecurityConfig } from "@/lib/auth";
import { LockDeskButton } from "@/components/LockDeskButton";
import { SecurityAlertBell } from "@/components/SecurityAlertBell";
import { LockdownBanner } from "@/components/LockdownBanner";

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function NewPrescriptionPage({
  searchParams,
}: {
  searchParams: Promise<{ patientId?: string; cloneFrom?: string }>;
}) {
  const { patientId, cloneFrom } = await searchParams;
  const redirectTarget = cloneFrom
    ? `/prescription/new?cloneFrom=${cloneFrom}`
    : patientId
    ? `/prescription/new?patientId=${patientId}`
    : '/prescription/new';

  const role = await getCurrentUserRole();
  const hasDoctorAuth = isDoctor(role);

  if (!hasDoctorAuth) {
    return (
      <div className="bg-slate-50 min-h-screen">
        <nav className="bg-white border-b shadow-sm sticky top-0 z-10">
          <div className="container mx-auto px-4 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Link href="/">
                <Button variant="ghost" size="icon" title="Go to Dashboard">
                  <ArrowLeft className="w-5 h-5" />
                </Button>
              </Link>
              <div className="flex items-center gap-2.5">
                <MedScriptSymbol size="sm" variant="brand" />
                <div>
                  <span className="text-xl font-bold text-slate-900 tracking-tight block leading-tight">
                    New Consultation Desk
                  </span>
                  <span className="text-[11px] text-slate-500 font-medium block leading-none mt-0.5">
                    Clinical Authorization Required
                  </span>
                </div>
              </div>
            </div>
            <Link href={`/login?switch=true&redirect=${encodeURIComponent(redirectTarget)}`}>
              <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5 text-xs">
                <KeyRound className="w-3.5 h-3.5" /> Switch to Doctor Account
              </Button>
            </Link>
          </div>
        </nav>

        <div className="container mx-auto px-4 py-12 max-w-lg">
          <Card className="border-amber-200 shadow-md bg-white overflow-hidden">
            <div className="h-2 bg-amber-500" />
            <CardHeader className="text-center pt-8 pb-3">
              <div className="w-16 h-16 bg-amber-100 text-amber-700 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-inner">
                <AlertTriangle className="w-8 h-8" />
              </div>
              <CardTitle className="text-xl font-bold text-slate-900">
                Doctor Authorization Required
              </CardTitle>
              <CardDescription className="text-xs text-slate-600 mt-1 max-w-sm mx-auto">
                Under NMC regulations and clinic security protocols, clinical prescriptions can only be created by licensed Medical Officers and Consulting Physicians.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 px-6 pb-8">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 flex items-center justify-between">
                <span>Active Signed-In Role:</span>
                <span className="font-bold uppercase px-2 py-0.5 rounded bg-slate-200 text-slate-800">
                  {role}
                </span>
              </div>

              <div className="space-y-2 pt-2">
                <Link href={`/login?switch=true&redirect=${encodeURIComponent(redirectTarget)}`} className="block">
                  <Button className="w-full bg-indigo-600 hover:bg-indigo-700 text-white gap-2 font-semibold text-xs h-11 shadow-sm">
                    <KeyRound className="w-4 h-4" /> Sign In as Doctor / Switch Account
                  </Button>
                </Link>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Link href="/patients" className="block">
                    <Button variant="outline" className="w-full text-xs h-9 text-slate-700 gap-1.5">
                      <Users className="w-3.5 h-3.5 text-emerald-600" /> Patient Directory
                    </Button>
                  </Link>
                  <Link href="/" className="block">
                    <Button variant="ghost" className="w-full text-xs h-9 text-slate-600 gap-1.5">
                      <Home className="w-3.5 h-3.5" /> Dashboard
                    </Button>
                  </Link>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const { securityEnabled } = await getSecurityConfig();
  const rawSettings = await db.query.clinicSettings.findFirst();
  const safeSettings: SafeClinicSettings | undefined = rawSettings
    ? {
        id: rawSettings.id,
        doctorName: rawSettings.doctorName,
        qualifications: rawSettings.qualifications,
        regNumber: rawSettings.regNumber,
        clinicName: rawSettings.clinicName,
        address: rawSettings.address,
        contact: rawSettings.contact,
        logoUrl: rawSettings.logoUrl,
        rbacEnabled: rawSettings.rbacEnabled,
        securityEnabled: rawSettings.securityEnabled,
        autoLockMinutes: rawSettings.autoLockMinutes,
        mfaEnabled: rawSettings.mfaEnabled,
        pinUpdatedAt: rawSettings.pinUpdatedAt,
        rotationDays: rawSettings.rotationDays,
        minPinLength: rawSettings.minPinLength,
        enforceComplexity: rawSettings.enforceComplexity,
        lockdownActive: rawSettings.lockdownActive,
        lockdownReason: rawSettings.lockdownReason,
        lockdownTriggeredAt: rawSettings.lockdownTriggeredAt,
        deceptionModeActive: rawSettings.deceptionModeActive,
      }
    : undefined;
  const backHref = patientId ? `/patient/${patientId}` : "/";

  let cloneData: (Prescription & { patient?: Patient }) | null = null;
  const cloneFromId = cloneFrom ? parseInt(cloneFrom, 10) : undefined;

  if (cloneFromId && !isNaN(cloneFromId)) {
    const rx = await db.query.prescriptions.findFirst({
      where: eq(prescriptions.id, cloneFromId),
    });
    if (rx) {
      const patient = await db.query.patients.findFirst({
        where: eq(patients.id, rx.patientId),
      });
      cloneData = {
        ...(rx as Prescription),
        id: 0, // 0 ensures createPrescription is called rather than update
        weight: null,
        bp: null,
        pulse: null,
        temp: null,
        spo2: null,
        followUpDate: null,
        patient: (patient as Patient) || undefined,
      };
    }
  }

  return (
    <div className="bg-gradient-to-b from-sky-50/60 via-background to-emerald-50/40 min-h-screen">
      <nav className="bg-card/95 backdrop-blur-md border-b border-border shadow-2xs sticky top-0 z-10">
        <div className="h-1 w-full bg-gradient-to-r from-blue-600 via-cyan-500 to-emerald-500" />
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href={backHref}>
              <Button variant="ghost" size="icon" title="Go Back">
                <ArrowLeft className="w-5 h-5" />
              </Button>
            </Link>
            <div className="flex items-center gap-2.5">
              <MedScriptSymbol size="sm" variant="brand" />
              <div>
                <span className="text-xl font-extrabold bg-gradient-to-r from-blue-800 via-teal-700 to-emerald-700 bg-clip-text text-transparent tracking-tight block leading-tight">
                  {cloneFromId ? `Repeat Consultation (from Rx #${cloneFromId})` : "New Consultation"}
                </span>
                {rawSettings?.doctorName && (
                  <span className="text-[11px] text-slate-500 font-medium block leading-none mt-0.5">
                    {rawSettings.doctorName} {rawSettings.clinicName ? `• ${rawSettings.clinicName}` : ''}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <SecurityAlertBell />
            <Link href="/settings">
              <Button variant="ghost" size="sm" className="gap-1.5 text-xs text-slate-600">
                <Settings className="w-3.5 h-3.5" /> Clinic Settings
              </Button>
            </Link>
            {securityEnabled && <LockDeskButton />}
          </div>
        </div>
      </nav>

      {safeSettings && (
        <LockdownBanner
          initialStatus={{
            lockdownActive: !!safeSettings.lockdownActive,
            lockdownReason: safeSettings.lockdownReason || null,
            lockdownTriggeredAt: safeSettings.lockdownTriggeredAt || null,
            deceptionModeActive: !!safeSettings.deceptionModeActive,
          }}
          userRole={role}
        />
      )}

      <div className="container mx-auto px-4 py-8">
        <NewPrescriptionForm
          initialPatientId={patientId || (cloneData?.patientId ? String(cloneData.patientId) : undefined)}
          initialData={cloneData}
          cloneFromId={cloneFromId}
          doctorSettings={safeSettings}
        />
      </div>
    </div>
  );
}

