'use client';

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MfaSetupModal } from "@/components/MfaSetupModal";
import { ClinicProfileSection } from "./components/ClinicProfileSection";
import { SecurityGovernanceSection } from "./components/SecurityGovernanceSection";
import { BackupRecoverySection } from "./components/BackupRecoverySection";
import { AuditTrailSection } from "./components/AuditTrailSection";
import { InteroperabilitySection } from "./components/InteroperabilitySection";
import { ElevateAdminModal } from "./components/ElevateAdminModal";
import type { SettingsFormProps } from "./components/types";

export default function SettingsForm({
  settings,
  securityConfig,
  initialBackups,
  initialAuditLogs = [],
  currentRole,
  section,
}: SettingsFormProps) {
  const router = useRouter();
  const isAdmin = currentRole === "admin_doctor";

  const [mfaEnabled, setMfaEnabled] = useState<boolean>(Boolean(securityConfig.mfaEnabled));
  const [autoLockMinutes, setAutoLockMinutes] = useState<number>(securityConfig.autoLockMinutes ?? 15);
  const [stepUpMfa, setStepUpMfa] = useState("");
  const [isMfaModalOpen, setIsMfaModalOpen] = useState(false);
  const [isElevateModalOpen, setIsElevateModalOpen] = useState(false);

  const showDoctor = !section || section === "doctor";
  const showSecurity = !section || section === "security";
  const showBackup = !section || section === "backup";
  const showOther = !section || section === "other";
  const showData = !section || section === "data";

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      {showDoctor && (
        <ClinicProfileSection
          settings={settings}
          isAdmin={isAdmin}
          onOpenElevateModal={() => setIsElevateModalOpen(true)}
        />
      )}

      {showSecurity && (
        <SecurityGovernanceSection
          securityConfig={securityConfig}
          mfaEnabled={mfaEnabled}
          autoLockMinutes={autoLockMinutes}
          onAutoLockMinutesChange={setAutoLockMinutes}
          stepUpMfa={stepUpMfa}
          onStepUpMfaChange={setStepUpMfa}
          onOpenMfaModal={() => setIsMfaModalOpen(true)}
        />
      )}

      {showBackup && (
        <BackupRecoverySection
          initialBackups={initialBackups}
          stepUpMfa={stepUpMfa}
        />
      )}

      {showOther && (
        <AuditTrailSection
          initialAuditLogs={initialAuditLogs}
          autoLockMinutes={autoLockMinutes}
          stepUpMfa={stepUpMfa}
        />
      )}

      {showData && <InteroperabilitySection />}

      {showSecurity && (
        <MfaSetupModal
          isOpen={isMfaModalOpen}
          onClose={() => setIsMfaModalOpen(false)}
          mfaEnabled={mfaEnabled}
          pinRequired={Boolean(securityConfig.pinConfigured)}
          onStatusChange={(newStatus) => {
            setMfaEnabled(newStatus);
            router.refresh();
          }}
        />
      )}

      {showDoctor && (
        <ElevateAdminModal
          open={isElevateModalOpen}
          onOpenChange={setIsElevateModalOpen}
        />
      )}
    </div>
  );
}
