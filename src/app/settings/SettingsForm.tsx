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
}: SettingsFormProps) {
  const router = useRouter();
  const isAdmin = currentRole === "admin_doctor";

  const [mfaEnabled, setMfaEnabled] = useState<boolean>(Boolean(securityConfig.mfaEnabled));
  const [autoLockMinutes, setAutoLockMinutes] = useState<number>(securityConfig.autoLockMinutes ?? 15);
  const [stepUpMfa, setStepUpMfa] = useState("");
  const [isMfaModalOpen, setIsMfaModalOpen] = useState(false);
  const [isElevateModalOpen, setIsElevateModalOpen] = useState(false);

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <ClinicProfileSection
        settings={settings}
        isAdmin={isAdmin}
        onOpenElevateModal={() => setIsElevateModalOpen(true)}
      />

      <SecurityGovernanceSection
        securityConfig={securityConfig}
        mfaEnabled={mfaEnabled}
        autoLockMinutes={autoLockMinutes}
        onAutoLockMinutesChange={setAutoLockMinutes}
        stepUpMfa={stepUpMfa}
        onStepUpMfaChange={setStepUpMfa}
        onOpenMfaModal={() => setIsMfaModalOpen(true)}
      />

      <BackupRecoverySection
        initialBackups={initialBackups}
        stepUpMfa={stepUpMfa}
      />

      <AuditTrailSection
        initialAuditLogs={initialAuditLogs}
        autoLockMinutes={autoLockMinutes}
        stepUpMfa={stepUpMfa}
      />

      <InteroperabilitySection />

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

      <ElevateAdminModal
        open={isElevateModalOpen}
        onOpenChange={setIsElevateModalOpen}
      />
    </div>
  );
}
