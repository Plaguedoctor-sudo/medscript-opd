import { getSettings, getGoogleDriveConfigAction, getSslCertificateInfoAction } from "./actions";
import SettingsForm from "./SettingsForm";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowLeft, BarChart3, Bed, FlaskConical, CalendarCheck, Pill, Users } from "lucide-react";
import { MedScriptSymbol } from "@/components/MedScriptSymbol";
import { requirePermission, getSecurityConfig, getCurrentUserRole, getCurrentUser, isDoctor } from "@/lib/auth";
import { getLocalBackupSnapshots } from "./backup-actions";
import { LockDeskButton } from "@/components/LockDeskButton";
import { getRecentAuditLogs } from "@/lib/audit";
import { PrivacyShield } from "@/components/PrivacyShield";
import { UserProfileMenu } from "@/components/UserProfileMenu";
import { SecurityAlertBell } from "@/components/SecurityAlertBell";
import { StaffManagementSection } from "./StaffManagementSection";
import { getStaffUsers } from "@/app/login/actions";
import { GoogleDriveBackupCard } from "@/components/GoogleDriveBackupCard";
import { MilitarySecurityCommandCenter } from "@/components/MilitarySecurityCommandCenter";
import { getMilitarySecurityDataAction } from "./military-actions";
import { LanMirroringCard } from "@/components/LanMirroringCard";
import { getLanMirrorStatusAction } from "./lan-mirror-actions";
import { getLanMirrorConfig } from "@/lib/lan-mirroring";
import { MeshReplicationCard } from "@/components/MeshReplicationCard";
import { getMeshClusterOverview } from "@/lib/mesh-replication";
import { SslCertificateTrustCard } from "@/components/SslCertificateTrustCard";
import { SystemComponentUpgradeCard } from "@/components/SystemComponentUpgradeCard";
import { getSystemComponents } from "@/lib/system-upgrade";
import {
  isCitadelModeEnabled,
  isExperimentalDefenseEnabled,
  isLanMirroringEnabled,
  isMeshReplicationEnabled,
} from "@/lib/feature-gates";
import { parseSettingsSection } from "./settings-sections";
import { SettingsSectionNav } from "./components/SettingsSectionNav";

export const dynamic = 'force-dynamic';

export default async function SettingsPage({
  searchParams,
}: {
  searchParams?: Promise<{ section?: string | string[] }>;
}) {
  await requirePermission('settings:clinic', '/settings');
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const activeSection = parseSettingsSection(resolvedSearchParams.section);

  const showMilitaryOps =
    activeSection === 'security' && (isExperimentalDefenseEnabled() || isCitadelModeEnabled());
  const showLanMirroring = activeSection === 'other' && isLanMirroringEnabled();
  const showMeshReplication = activeSection === 'other' && isMeshReplicationEnabled();

  const [
    settings,
    securityConfig,
    backupSnapshots,
    recentAuditLogs,
    role,
    currentUser,
    staffUsers,
    gdriveConfig,
    militaryData,
    lanMirrorStatus,
    lanMirrorConfig,
    meshOverview,
    sslInfo,
    systemComponents,
  ] = await Promise.all([
    getSettings(),
    getSecurityConfig(),
    activeSection === 'backup' ? getLocalBackupSnapshots() : Promise.resolve([]),
    activeSection === 'other' ? getRecentAuditLogs(30) : Promise.resolve([]),
    getCurrentUserRole(),
    getCurrentUser(),
    activeSection === 'doctor' ? getStaffUsers() : Promise.resolve([]),
    activeSection === 'backup' ? getGoogleDriveConfigAction() : Promise.resolve(null),
    showMilitaryOps ? getMilitarySecurityDataAction() : Promise.resolve(null),
    showLanMirroring ? getLanMirrorStatusAction() : Promise.resolve(null),
    showLanMirroring ? Promise.resolve(getLanMirrorConfig()) : Promise.resolve(null),
    showMeshReplication ? Promise.resolve(getMeshClusterOverview()) : Promise.resolve(null),
    activeSection === 'security' ? getSslCertificateInfoAction() : Promise.resolve(null),
    activeSection === 'updates' ? Promise.resolve(getSystemComponents()) : Promise.resolve([]),
  ]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-violet-50/50 via-background to-sky-50/40 pb-12">
      <nav className="bg-card/95 backdrop-blur-md border-b border-border shadow-2xs sticky top-0 z-10">
        <div className="h-1 w-full bg-gradient-to-r from-violet-600 via-blue-500 to-emerald-500" />
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/">
              <Button variant="ghost" size="icon" title="Dashboard">
                <ArrowLeft className="w-5 h-5" />
              </Button>
            </Link>
            <div className="flex items-center gap-2.5">
              <MedScriptSymbol size="sm" variant="indigo" />
              <span className="text-xl font-extrabold bg-gradient-to-r from-violet-800 via-indigo-700 to-cyan-700 bg-clip-text text-transparent tracking-tight">Clinic & Doctor Settings</span>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <UserProfileMenu
              user={currentUser}
              role={role}
              securityEnabled={securityConfig.securityEnabled}
            />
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
                  <BarChart3 className="w-4 h-4 text-blue-600" /> Reports & Audit
                </Button>
              </Link>
            </div>
            {securityConfig.securityEnabled && <LockDeskButton />}
          </div>
        </div>
      </nav>

      <SettingsSectionNav active={activeSection} />

      <main className="container mx-auto px-4 py-8 space-y-8">
        {activeSection === 'security' && militaryData && (
          <MilitarySecurityCommandCenter
            initialDefcon={militaryData.defcon}
            initialQuarantinedIps={militaryData.quarantinedIps}
            isAdmin={role === 'admin_doctor'}
          />
        )}
        {activeSection === 'updates' && (
          <SystemComponentUpgradeCard
            initialComponents={systemComponents}
            isDoctor={isDoctor(role)}
          />
        )}
        {activeSection === 'doctor' && (
          <StaffManagementSection
            initialStaffUsers={staffUsers}
            currentRole={role}
          />
        )}
        {activeSection === 'backup' && gdriveConfig && (
          <GoogleDriveBackupCard
            initialConfig={gdriveConfig}
          />
        )}
        {activeSection === 'security' && sslInfo && (
          <SslCertificateTrustCard
            initialInfo={sslInfo}
            isAdmin={role === 'admin_doctor'}
          />
        )}
        {activeSection === 'other' && lanMirrorStatus && lanMirrorConfig && (
          <LanMirroringCard
            initialStatus={lanMirrorStatus}
            initialConfig={lanMirrorConfig}
            isDoctor={isDoctor(role)}
          />
        )}
        {activeSection === 'other' && meshOverview && (
          <MeshReplicationCard
            initialOverview={meshOverview}
            isDoctor={isDoctor(role)}
          />
        )}
        {activeSection !== 'updates' && (
          <SettingsForm
            settings={settings}
            securityConfig={securityConfig}
            initialBackups={backupSnapshots}
            initialAuditLogs={recentAuditLogs}
            currentRole={role}
            section={activeSection}
          />
        )}
      </main>
    </div>
  );
}
