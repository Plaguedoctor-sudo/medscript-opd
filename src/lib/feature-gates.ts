/**
 * Explicit opt-in gates for experimental enterprise modules
 * (protected-patient enclave, multi-branch mesh replication, LAN mirroring, and
 * advanced security operations UI). Single-clinic OPD deployments keep these
 * surfaces disabled by default unless audited and enabled.
 */

function envEnabled(name: string): boolean {
  return process.env[name]?.trim().toLowerCase() === 'true';
}

export function isExperimentalDefenseEnabled(): boolean {
  return (
    envEnabled('ENABLE_EXPERIMENTAL_DEFENSE_MODULES') ||
    envEnabled('MEDSCRIPT_EXPERIMENTAL_MODULES')
  );
}

export function isMeshReplicationEnabled(): boolean {
  return envEnabled('ENABLE_MESH_REPLICATION') || isExperimentalDefenseEnabled();
}

export function isLanMirroringEnabled(): boolean {
  return envEnabled('ENABLE_LAN_MIRRORING') || isExperimentalDefenseEnabled();
}

export function isStateEnclaveEnabled(): boolean {
  return (
    envEnabled('ENABLE_STATE_ACTOR_ENCLAVE') ||
    Boolean(process.env.STATE_ENCLAVE_KEY?.trim()) ||
    isExperimentalDefenseEnabled()
  );
}

export function isCitadelModeEnabled(): boolean {
  return (
    envEnabled('ENABLE_CITADEL_MODE') ||
    envEnabled('ENABLE_SECURITY_OPERATIONS') ||
    isExperimentalDefenseEnabled()
  );
}
