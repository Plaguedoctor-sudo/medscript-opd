/**
 * Single source of truth for the /settings sub-partitions.
 *
 * Every settings capability is explicitly classified into exactly one section so
 * staff can find it without scrolling one long page. This module is deliberately
 * free of server-only imports (db/crypto) and can be used by Server and Client
 * Components alike.
 */

export const SETTINGS_SECTION_IDS = [
  'doctor',
  'updates',
  'data',
  'security',
  'backup',
  'other',
] as const;

export type SettingsSectionId = (typeof SETTINGS_SECTION_IDS)[number];

export type SettingsSectionIcon =
  | 'stethoscope'
  | 'refresh'
  | 'database'
  | 'shield'
  | 'archive'
  | 'layout';

export interface SettingsSectionDefinition {
  id: SettingsSectionId;
  label: string;
  description: string;
  icon: SettingsSectionIcon;
  /** Explicit feature classification shown in the settings navigation. */
  classifiedFeatures: readonly string[];
}

export const SETTINGS_SECTIONS: readonly SettingsSectionDefinition[] = [
  {
    id: 'doctor',
    label: 'Doctor & Clinic',
    description: 'Doctor details, clinic identity and individual staff access.',
    icon: 'stethoscope',
    classifiedFeatures: [
      'Clinic legal profile & consultation settings',
      'Staff profiles & individual logins',
      'Admin Doctor (CMO) authority elevation',
    ],
  },
  {
    id: 'updates',
    label: 'Updates',
    description: 'Application components and native OS security updates.',
    icon: 'refresh',
    classifiedFeatures: [
      'System Component Upgrade Center',
      'Native Linux OS & security updates',
      'Integrity seals & pre-upgrade snapshots',
    ],
  },
  {
    id: 'data',
    label: 'Data & Standards',
    description: 'Clinical data exchange standards and coding systems.',
    icon: 'database',
    classifiedFeatures: [
      'HL7 FHIR R4 REST endpoints',
      'ABDM milestones & ABHA verification',
      'WHO ICD-10 clinical coding catalog',
    ],
  },
  {
    id: 'security',
    label: 'Security',
    description: 'Credential policy, device trust and session hardening.',
    icon: 'shield',
    classifiedFeatures: [
      'PIN & multi-factor authentication policy',
      'Session auto-lock & step-up verification',
      'TLS Root CA trust & certificate install',
      'Opt-in threat monitoring console',
    ],
  },
  {
    id: 'backup',
    label: 'Backup & Recovery',
    description: 'Encrypted snapshots, offsite copies and restoration.',
    icon: 'archive',
    classifiedFeatures: [
      'Local encrypted database snapshots',
      'Google Drive backup configuration',
      'Restore, retention & secure shredding',
    ],
  },
  {
    id: 'other',
    label: 'Audit & Advanced',
    description: 'Immutable audit trail and opt-in advanced integrations.',
    icon: 'layout',
    classifiedFeatures: [
      'Append-only clinical audit trail',
      'Opt-in LAN mirroring',
      'Opt-in multi-branch mesh replication',
    ],
  },
] as const;

export function parseSettingsSection(
  value: string | string[] | undefined
): SettingsSectionId {
  const raw = Array.isArray(value) ? value[0] : value;
  return SETTINGS_SECTION_IDS.includes(raw as SettingsSectionId)
    ? (raw as SettingsSectionId)
    : 'doctor';
}
