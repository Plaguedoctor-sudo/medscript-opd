import { requirePermission, getCurrentUserRole, getSecurityConfig, getCurrentUser } from "@/lib/auth";
import { getDailyOperationsReport } from "@/app/actions/daybook-actions";
import { DaybookView } from "./DaybookView";
import { getSecurityAlerts } from "@/lib/security-engine";
import Link from "next/link";
import {
  Layers,
  ChevronLeft,
  PackagePlus,
  Receipt,
  Pill,
} from "lucide-react";
import { UserProfileMenu } from "@/components/UserProfileMenu";
import { SecurityAlertBell } from "@/components/SecurityAlertBell";
import { LockDeskButton } from "@/components/LockDeskButton";
import { PrivacyShield } from "@/components/PrivacyShield";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function DaybookPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  await requirePermission('inventory:view', '/daybook');

  const [{ securityEnabled }, role, currentUser, resolvedParams, securityAlertsData] = await Promise.all([
    getSecurityConfig(),
    getCurrentUserRole(),
    getCurrentUser(),
    searchParams,
    getSecurityAlerts({ unacknowledgedOnly: false, limit: 30 }),
  ]);

  const report = await getDailyOperationsReport(resolvedParams?.date);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Top Navigation Bar */}
      <nav className="bg-white dark:bg-slate-900 border-b dark:border-slate-800 shadow-2xs sticky top-0 z-10">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href={role === 'manager' ? '/manager' : '/'}
              className="flex items-center gap-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 transition-colors text-xs font-medium"
              title={role === 'manager' ? 'Return to Manager Portal' : 'Return to Dashboard'}
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{role === 'manager' ? 'Manager Portal' : 'Dashboard'}</span>
            </Link>
            <div className="h-4 w-px bg-slate-200 dark:bg-slate-700" />
            <Link href="/daybook" className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-emerald-600 rounded-lg flex items-center justify-center shadow-xs">
                <Layers className="text-white w-5 h-5" />
              </div>
              <div>
                <span className="font-bold text-base text-slate-900 dark:text-white tracking-tight block leading-none">
                  Operations & Audit Daybook
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium block mt-0.5">
                  General Flow, Gains & Losses, Cashbook Audit
                </span>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/requisitions"
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors"
            >
              <PackagePlus className="w-3.5 h-3.5 text-emerald-600" />
              <span>Material Requests</span>
            </Link>
            <Link
              href="/billing"
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors"
            >
              <Receipt className="w-3.5 h-3.5 text-blue-600" />
              <span>Billing & Invoices</span>
            </Link>
            <Link
              href="/inventory"
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors"
            >
              <Pill className="w-3.5 h-3.5 text-purple-600" />
              <span>Pharmacy Stock</span>
            </Link>
            <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 hidden sm:block" />
            <UserProfileMenu user={currentUser} role={role} securityEnabled={securityEnabled} />
            <PrivacyShield />
            <SecurityAlertBell initialStats={securityAlertsData} />
            <LockDeskButton />
          </div>
        </div>
      </nav>

      {/* Main Daybook Content */}
      <main className="container mx-auto px-4 py-6">
        <DaybookView
          initialReport={report}
          userRole={role}
          currentUserName={currentUser?.name}
        />
      </main>
    </div>
  );
}
