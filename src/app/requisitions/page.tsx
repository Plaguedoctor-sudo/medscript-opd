import { db } from "@/db";
import { requirePermission, getCurrentUserRole, getSecurityConfig, getCurrentUser } from "@/lib/auth";
import { getMaterialRequisitions } from "@/app/actions/requisition-actions";
import { RequisitionsView } from "./RequisitionsView";
import { getSecurityAlerts } from "@/lib/security-engine";
import Link from "next/link";
import {
  PackagePlus,
  ChevronLeft,
  Wrench,
  Pill,
} from "lucide-react";
import { UserProfileMenu } from "@/components/UserProfileMenu";
import { SecurityAlertBell } from "@/components/SecurityAlertBell";
import { LockDeskButton } from "@/components/LockDeskButton";
import { PrivacyShield } from "@/components/PrivacyShield";
import { MedScriptSymbol } from "@/components/MedScriptSymbol";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function RequisitionsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; category?: string; priority?: string }>;
}) {
  await requirePermission('inventory:view', '/requisitions');

  const [{ securityEnabled }, role, currentUser, resolvedParams, securityAlertsData] = await Promise.all([
    getSecurityConfig(),
    getCurrentUserRole(),
    getCurrentUser(),
    searchParams,
    getSecurityAlerts({ unacknowledgedOnly: false, limit: 30 }),
  ]);

  const { requisitions, stats } = await getMaterialRequisitions({
    search: resolvedParams?.q,
    status: resolvedParams?.status,
    category: resolvedParams?.category,
    priority: resolvedParams?.priority,
  });

  const clinicSettings = await db.query.clinicSettings.findFirst();

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50/70 via-background to-teal-50/40 print:bg-white">
      {/* Top Navbar */}
      <nav className="bg-white/95 backdrop-blur-md border-b shadow-2xs sticky top-0 z-10">
        <div className="h-1 w-full bg-gradient-to-r from-orange-500 via-amber-500 to-teal-500" />
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href={role === 'manager' ? '/manager' : role === 'pharmacist' ? '/pharmacy' : '/'}
              className="flex items-center gap-1.5 text-slate-500 hover:text-slate-900 transition-colors text-xs font-medium"
              title={role === 'manager' ? 'Return to Manager Portal' : role === 'pharmacist' ? 'Return to Pharmacy Station' : 'Return to Dashboard'}
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{role === 'manager' ? 'Manager Portal' : role === 'pharmacist' ? 'Pharmacy' : 'Dashboard'}</span>
            </Link>
            <div className="h-4 w-px bg-slate-200" />
            <Link href="/requisitions" className="flex items-center gap-2.5 group">
              <MedScriptSymbol size="sm" variant="warm" />
              <div className="w-8 h-8 bg-gradient-to-br from-orange-500 to-amber-600 rounded-lg flex items-center justify-center shadow-xs shrink-0">
                <PackagePlus className="text-white w-4 h-4" />
              </div>
              <div>
                <span className="font-bold text-base text-slate-900 tracking-tight block leading-none">
                  Material Requisitions
                </span>
                <span className="text-[10px] text-slate-500 font-medium block mt-0.5">
                  Bulk Drugs, IV Fluids & Surgical Procurement
                </span>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/inventory"
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-blue-600 hover:bg-blue-50 transition-colors"
            >
              <Pill className="w-3.5 h-3.5 text-emerald-600" />
              <span>Pharmacy Stock</span>
            </Link>
            <Link
              href="/manager"
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-blue-600 hover:bg-blue-50 transition-colors"
            >
              <Wrench className="w-3.5 h-3.5 text-blue-600" />
              <span>Hospital Assets</span>
            </Link>
            <div className="h-4 w-px bg-slate-200 hidden sm:block" />
            <UserProfileMenu user={currentUser} role={role} securityEnabled={securityEnabled} />
            <PrivacyShield />
            <SecurityAlertBell initialStats={securityAlertsData} />
            <LockDeskButton />
          </div>
        </div>
      </nav>

      {/* Main Content View */}
      <main className="container mx-auto px-4 py-6">
        <RequisitionsView
          initialRequisitions={requisitions}
          initialStats={stats}
          clinicSettings={clinicSettings}
          userRole={role}
          currentUserName={currentUser?.name}
        />
      </main>
    </div>
  );
}
