import type { ClinicSettings, SafeClinicSettings, UserRole } from "@/types";
import type { AuditLogItem } from "@/lib/audit";
import type { BackupItem } from "../backup-actions";

export interface SecurityConfigSummary {
  securityEnabled: boolean;
  pinConfigured: boolean;
  staffPinConfigured?: boolean;
  rbacEnabled?: boolean;
  mfaEnabled?: boolean;
  pinExpired?: boolean;
  daysSincePinUpdate?: number;
  rotationDays?: number;
  minPinLength?: number;
  enforceComplexity?: boolean;
  doctorName: string;
  clinicName: string;
  autoLockMinutes?: number;
}

export interface SettingsFormProps {
  settings: SafeClinicSettings | ClinicSettings | null;
  securityConfig: SecurityConfigSummary;
  initialBackups: BackupItem[];
  initialAuditLogs?: AuditLogItem[];
  currentRole?: UserRole;
}
