import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import { sqlite } from '@/db';
import { logAuditEvent } from '@/lib/audit';
import { safeCompare } from '@/lib/auth';
import { clinicFetch } from '@/lib/clinic-tls';

const SQLITE_MAGIC = Buffer.from('SQLite format 3\0');

export type LanMirrorRole = 'PRIMARY_MASTER' | 'STANDBY_REPLICA' | 'STANDALONE';
export type LanClusterHealth = 'HEALTHY' | 'SYNCING' | 'LAGGING' | 'PEER_UNREACHABLE' | 'DEGRADED' | 'STANDALONE';

export const HA_TOKEN_HEADER = 'x-medscript-ha-token';
export const HA_SIGNATURE_HEADER = 'x-medscript-ha-signature';

export interface LanMirrorConfig {
  role: LanMirrorRole;
  nodeName: string;
  peerUrl: string;
  clusterSecret: string;
  autoFailover: boolean;
  heartbeatIntervalSec: number;
  lastSyncAt: Date | null;
  lastSyncStatus: string;
  lastSyncHash: string | null;
}

export interface LanMirrorStatus {
  configured: boolean;
  role: LanMirrorRole;
  nodeName: string;
  peerUrl: string;
  autoFailover: boolean;
  heartbeatIntervalSec: number;
  health: LanClusterHealth;
  lastSyncAt: Date | null;
  lastSyncStatus: string;
  lastSyncHash: string | null;
  currentLocalHash: string;
  peerReachable?: boolean;
  peerRole?: LanMirrorRole;
  peerNodeName?: string;
  peerDatabaseHash?: string;
  peerLatencyMs?: number;
  lastError?: string;
}

/**
 * Constant-time token verification using SHA-256 pre-hashed safeCompare.
 * Eliminates timing side-channels and token length oracle leakage (CWE-208 / NIST SP 800-218).
 */
export function verifyClusterToken(clientToken?: string | null, expectedSecret?: string | null): boolean {
  if (!clientToken || !expectedSecret) return false;
  return safeCompare(clientToken.trim(), expectedSecret.trim());
}

/**
 * Validates a peer endpoint URL to prevent Server-Side Request Forgery (SSRF - CWE-918).
 * Strictly blocks cloud metadata services (AWS, GCP, Azure, Oracle), broadcast addresses,
 * link-local subnets, and non-HTTP/HTTPS protocols.
 */
export function validatePeerEndpointUrl(endpointUrl?: string | null): { valid: boolean; error?: string } {
  if (!endpointUrl || typeof endpointUrl !== 'string') {
    return { valid: false, error: 'Peer endpoint URL is required.' };
  }

  const clean = endpointUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(clean);
  } catch {
    return { valid: false, error: 'Malformed peer endpoint URL provided.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, error: 'Peer endpoint URL must use HTTP or HTTPS protocol.' };
  }

  const hostname = parsed.hostname.toLowerCase();

  // Cloud metadata services & dangerous non-routable targets (CWE-918)
  const blockedHosts = [
    '169.254.169.254', // AWS/GCP/Azure/OpenStack metadata service
    'metadata.google.internal',
    'metadata.google.com',
    'instance-data',
    '100.100.100.200', // Tailscale / Cloud metadata
    '0.0.0.0',
    '255.255.255.255',
    '::',
  ];

  if (blockedHosts.includes(hostname)) {
    return { valid: false, error: `Invalid peer endpoint: prohibited cloud metadata/broadcast address '${hostname}'.` };
  }

  // IPv4 link-local range (169.254.0.0/16)
  if (/^169\.254\./.test(hostname)) {
    return { valid: false, error: 'Invalid peer endpoint: link-local addresses (169.254.0.0/16) are prohibited.' };
  }

  // IPv6 link-local (fe80::)
  if (hostname.startsWith('fe80:') || hostname.startsWith('[fe80:')) {
    return { valid: false, error: 'Invalid peer endpoint: IPv6 link-local addresses are prohibited.' };
  }

  const host = hostname.replace(/^\[|\]$/g, '');
  const privatePeerAllowed = process.env.MEDSCRIPT_ALLOW_PRIVATE_PEERS === 'true';
  const isPrivateOrLoopback =
    /^127\./.test(host) ||
    host === '::1' ||
    /^10\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host) ||
    /^f[cd][0-9a-f]{2}:/i.test(host) ||
    /^localhost$/i.test(host);
  if (isPrivateOrLoopback && !privatePeerAllowed) {
    return {
      valid: false,
      error: 'Invalid peer endpoint: loopback, private, and carrier-grade NAT ranges are prohibited by SSRF policy.',
    };
  }

  return { valid: true };
}

/**
 * Computes a deterministic SHA-256 seal of the current SQLite database file.
 */
export function computeDatabaseHash(): string {
  try {
    sqlite.pragma('wal_checkpoint(PASSIVE)');
  } catch {
    // Ignore checkpoint errors if another transaction is writing
  }

  const dbPath = process.env.DATABASE_PATH || path.resolve(/*turbopackIgnore: true*/ process.cwd(), 'sqlite.db');
  if (!fs.existsSync(/*turbopackIgnore: true*/ dbPath)) return '';

  const fileBuffer = fs.readFileSync(/*turbopackIgnore: true*/ dbPath);
  return crypto.createHash('sha256').update(fileBuffer).digest('hex');
}

/**
 * Retrieves the LAN Mirroring configuration from clinic_settings.
 * If clusterSecret is not yet set, automatically generates a secure 256-bit PSK.
 */
export function getLanMirrorConfig(): LanMirrorConfig {
  try {
    const row = sqlite
      .prepare(`
        SELECT 
          lan_mirror_role,
          lan_mirror_peer_url,
          lan_mirror_cluster_secret,
          lan_mirror_node_name,
          lan_mirror_auto_failover,
          lan_mirror_last_sync_at,
          lan_mirror_last_sync_status,
          lan_mirror_last_sync_hash,
          lan_mirror_heartbeat_interval_sec
        FROM clinic_settings 
        WHERE id = 1
      `)
      .get() as {
        lan_mirror_role?: string;
        lan_mirror_peer_url?: string;
        lan_mirror_cluster_secret?: string;
        lan_mirror_node_name?: string;
        lan_mirror_auto_failover?: number;
        lan_mirror_last_sync_at?: number;
        lan_mirror_last_sync_status?: string;
        lan_mirror_last_sync_hash?: string;
        lan_mirror_heartbeat_interval_sec?: number;
      } | undefined;

    let secret = row?.lan_mirror_cluster_secret;
    if (!secret || secret.trim().length < 16) {
      secret = crypto.randomBytes(32).toString('hex');
      try {
        sqlite
          .prepare('UPDATE clinic_settings SET lan_mirror_cluster_secret = ? WHERE id = 1')
          .run(secret);
      } catch {
        // Fallback in memory
      }
    }

    return {
      role: (row?.lan_mirror_role as LanMirrorRole) || 'STANDALONE',
      nodeName: row?.lan_mirror_node_name || 'Doctor Desk (Primary)',
      peerUrl: row?.lan_mirror_peer_url || '',
      clusterSecret: secret,
      autoFailover: Boolean(row?.lan_mirror_auto_failover),
      heartbeatIntervalSec: row?.lan_mirror_heartbeat_interval_sec || 15,
      lastSyncAt: row?.lan_mirror_last_sync_at ? new Date(row.lan_mirror_last_sync_at) : null,
      lastSyncStatus: row?.lan_mirror_last_sync_status || 'IDLE',
      lastSyncHash: row?.lan_mirror_last_sync_hash || null,
    };
  } catch (err) {
    console.error('Failed to get LAN mirror config:', err);
    return {
      role: 'STANDALONE',
      nodeName: 'Doctor Desk (Primary)',
      peerUrl: '',
      clusterSecret: crypto.randomBytes(32).toString('hex'),
      autoFailover: false,
      heartbeatIntervalSec: 15,
      lastSyncAt: null,
      lastSyncStatus: 'IDLE',
      lastSyncHash: null,
    };
  }
}

/**
 * Saves updated LAN Mirroring configuration to clinic_settings.
 */
export async function saveLanMirrorConfig(
  config: Partial<LanMirrorConfig>,
  actorRole: string = 'DOCTOR'
): Promise<void> {
  const current = getLanMirrorConfig();
  const role = config.role ?? current.role;
  const nodeName = config.nodeName ?? current.nodeName;
  const peerUrl = config.peerUrl !== undefined ? config.peerUrl.trim() : current.peerUrl;
  const clusterSecret = config.clusterSecret ? config.clusterSecret.trim() : current.clusterSecret;
  const autoFailover = config.autoFailover !== undefined ? (config.autoFailover ? 1 : 0) : (current.autoFailover ? 1 : 0);
  const heartbeatIntervalSec = config.heartbeatIntervalSec ?? current.heartbeatIntervalSec;

  if (peerUrl) {
    const validation = validatePeerEndpointUrl(peerUrl);
    if (!validation.valid) {
      throw new Error(validation.error || 'Invalid peer URL provided');
    }
  }

  sqlite
    .prepare(`
      UPDATE clinic_settings 
      SET 
        lan_mirror_role = ?,
        lan_mirror_node_name = ?,
        lan_mirror_peer_url = ?,
        lan_mirror_cluster_secret = ?,
        lan_mirror_auto_failover = ?,
        lan_mirror_heartbeat_interval_sec = ?
      WHERE id = 1
    `)
    .run(role, nodeName, peerUrl, clusterSecret, autoFailover, heartbeatIntervalSec);

  await logAuditEvent({
    action: 'SYSTEM_CONFIG_UPDATED',
    actorRole,
    details: `Updated High Availability LAN Mirroring config: Role=${role}, Node='${nodeName}', Peer='${peerUrl}', AutoFailover=${Boolean(autoFailover)}`,
    status: 'SUCCESS',
  });
}

export interface ReplayWindowState {
  lastSeq: number;
  floor: number;
  seen: number[];
}

export function loadReplayWindow(windowPath: string): ReplayWindowState {
  try {
    if (fs.existsSync(windowPath)) {
      const parsed = JSON.parse(fs.readFileSync(windowPath, 'utf8'));
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter((n): n is number => typeof n === 'number' && Number.isFinite(n));
        const maxVal = cleaned.length > 0 ? Math.max(...cleaned) : 0;
        return { lastSeq: maxVal, floor: 0, seen: cleaned.slice(-500) };
      }
      if (parsed && typeof parsed === 'object') {
        return {
          lastSeq: Number(parsed.lastSeq) || 0,
          floor: Number(parsed.floor) || 0,
          seen: Array.isArray(parsed.seen) ? parsed.seen.slice(-500) : [],
        };
      }
    }
  } catch {}
  return { lastSeq: 0, floor: 0, seen: [] };
}

export function saveReplayWindow(windowPath: string, state: ReplayWindowState): void {
  try {
    fs.mkdirSync(path.dirname(windowPath), { recursive: true, mode: 0o700 });
    fs.writeFileSync(windowPath, JSON.stringify(state), { mode: 0o600 });
  } catch {}
}

/**
 * Creates a signed snapshot package of the SQLite database for LAN peer replication.
 */
export async function createReplicationPackage(clusterSecret: string, seqNum?: number): Promise<{
  buffer: Buffer;
  sha256: string;
  signature: string;
  timestamp: number;
  seq: number;
}> {
  const tempDir = path.join(process.cwd(), 'backups', 'lan_temp');
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true, mode: 0o700 });
  }

  const replayWindowPath = path.join(process.cwd(), '.secure-channel', 'replay_window.json');
  const state = loadReplayWindow(replayWindowPath);

  let effectiveSeq = seqNum !== undefined ? seqNum : state.lastSeq + 1;
  if (effectiveSeq <= state.lastSeq || state.seen.includes(effectiveSeq)) {
    effectiveSeq = state.lastSeq + 1;
  }
  state.lastSeq = effectiveSeq;
  state.seen.push(effectiveSeq);
  if (state.seen.length > 500) {
    const evicted = state.seen.shift();
    if (typeof evicted === 'number' && evicted > state.floor) {
      state.floor = evicted;
    }
  }
  saveReplayWindow(replayWindowPath, state);

  const tempFile = path.join(tempDir, `snap-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.db`);

  try {
    await sqlite.backup(tempFile);
    const buffer = fs.readFileSync(tempFile);

    // Prepend 4-byte sequence number (big-endian) to the package
    const seqBuf = Buffer.alloc(4);
    seqBuf.writeUInt32BE(effectiveSeq, 0);
    const seqProtectedBuffer = Buffer.concat([seqBuf, buffer]);

    const sha256 = crypto.createHash('sha256').update(seqProtectedBuffer).digest('hex');
    const signature = crypto.createHmac('sha256', clusterSecret).update(seqProtectedBuffer).digest('hex');

    return {
      buffer: seqProtectedBuffer,
      sha256,
      signature,
      timestamp: Date.now(),
      seq: effectiveSeq,
    };
  } finally {
    try {
      if (fs.existsSync(tempFile)) {
        // Zero out temp file before deletion (NIST SP 800-88)
        fs.writeFileSync(tempFile, Buffer.alloc(fs.statSync(tempFile).size, 0));
        fs.unlinkSync(tempFile);
      }
    } catch {
      // Ignore cleanup error
    }
  }
}

/**
 * Validates HMAC signature and applies a replicated snapshot onto this node.
 * Implements pre-sync safety backup and automatic rollback on verification failure.
 */
export async function applyReplicationSnapshot(
  snapshotBuffer: Buffer,
  signature: string,
  clusterSecret: string,
  sourcePeerUrl: string = 'LAN_PEER',
  customDbPath?: string
): Promise<{ success: boolean; hash: string; error?: string }> {
  // 1. Verify HMAC signature using constant-time comparison
  const expectedSig = crypto.createHmac('sha256', clusterSecret).update(snapshotBuffer).digest('hex');
  const bufSig = Buffer.from(signature.trim());
  const bufExpected = Buffer.from(expectedSig);
  const sigMatch = bufSig.length === bufExpected.length && crypto.timingSafeEqual(bufSig, bufExpected);
  if (!sigMatch) {
    const errMsg = 'HMAC signature verification failed: Snapshot altered or incorrect cluster secret';
    try {
      sqlite.prepare(`
        INSERT INTO lan_mirror_audit (timestamp, event_type, peer_url, direction, status, bytes_transferred, error_message)
        VALUES (?, 'SNAPSHOT_PULL', ?, 'INBOUND', 'FAILURE', ?, ?)
      `).run(Date.now(), sourcePeerUrl, snapshotBuffer.length, errMsg);
    } catch {
      // Ignore audit db insert error
    }
    throw new Error(errMsg);
  }

  const newHash = crypto.createHash('sha256').update(snapshotBuffer).digest('hex');

  // Always strip the 4-byte sequence number prefix prepended by createReplicationPackage.
  const dbBuffer = snapshotBuffer.length > 4 ? snapshotBuffer.subarray(4) : snapshotBuffer;
  if (dbBuffer.length < SQLITE_MAGIC.length || !dbBuffer.subarray(0, SQLITE_MAGIC.length).equals(SQLITE_MAGIC)) {
    throw new Error('INVALID_SQLITE_SNAPSHOT: Snapshot payload is missing SQLite header after framing decode');
  }

  if (customDbPath) {
    fs.writeFileSync(customDbPath, dbBuffer, { mode: 0o600 });
    const tempDb = new Database(customDbPath, { readonly: true, fileMustExist: true });
    try {
      const check = tempDb.pragma('integrity_check') as Array<{ integrity_check: string }>;
      if (!check || !check[0] || check[0].integrity_check !== 'ok') {
        throw new Error(`Integrity check failed: ${check?.[0]?.integrity_check || 'Corrupted'}`);
      }
    } finally {
      tempDb.close();
    }
    return { success: true, hash: newHash };
  }

  const dbPath = process.env.DATABASE_PATH || path.resolve(process.cwd(), 'sqlite.db');
  const backupsDir = path.join(process.cwd(), 'backups');
  if (!fs.existsSync(backupsDir)) {
    fs.mkdirSync(backupsDir, { recursive: true, mode: 0o700 });
  }

  // 2. Pre-sync safety snapshot
  const preSyncFile = path.join(backupsDir, `medscript-backup-pre-sync-${Date.now()}.db`);
  try {
    await sqlite.backup(preSyncFile);
  } catch (backupErr) {
    console.warn('Failed to take pre-sync safety snapshot, proceeding with caution:', backupErr);
  }

  const stagedPath = path.join(
    path.dirname(dbPath),
    `${path.basename(dbPath)}.sync-stage-${process.pid}-${Date.now()}.db`
  );

  try {
    // 3. Stage and verify integrity BEFORE touching live database
    fs.writeFileSync(stagedPath, dbBuffer, { mode: 0o600 });
    const stagedDb = new Database(stagedPath, { readonly: true, fileMustExist: true });
    try {
      const check = stagedDb.pragma('integrity_check') as Array<{ integrity_check: string }>;
      if (!check || !check[0] || check[0].integrity_check !== 'ok') {
        throw new Error(`Staged integrity check failed: ${check?.[0]?.integrity_check || 'Corrupted'}`);
      }
    } finally {
      stagedDb.close();
    }

    // 4. Truncate WAL and atomically replace dbPath with verified staged snapshot
    try {
      sqlite.pragma('wal_checkpoint(TRUNCATE)');
    } catch {
      // Best-effort WAL truncation
    }

    fs.renameSync(stagedPath, dbPath);

    // Remove obsolete WAL/SHM files
    try {
      if (fs.existsSync(`${dbPath}-wal`)) fs.unlinkSync(`${dbPath}-wal`);
      if (fs.existsSync(`${dbPath}-shm`)) fs.unlinkSync(`${dbPath}-shm`);
    } catch {
      // Ignore
    }

    // Enforce POSIX 0600
    try {
      fs.chmodSync(dbPath, 0o600);
    } catch {
      // Ignore
    }

    // 5. Verify SQLite block integrity on the newly applied database
    const check = sqlite.pragma('integrity_check') as Array<{ integrity_check: string }>;
    if (!check || !check[0] || check[0].integrity_check !== 'ok') {
      const integrityErr = check?.[0]?.integrity_check || 'Database integrity corrupted';
      if (fs.existsSync(preSyncFile)) {
        fs.copyFileSync(preSyncFile, dbPath);
      }
      throw new Error(`Integrity check failed after applying snapshot: ${integrityErr}. Reverted to pre-sync backup.`);
    }

    // 5. Update sync metadata in database
    const now = Date.now();
    sqlite
      .prepare(`
        UPDATE clinic_settings 
        SET 
          lan_mirror_last_sync_at = ?,
          lan_mirror_last_sync_status = 'HEALTHY',
          lan_mirror_last_sync_hash = ?
        WHERE id = 1
      `)
      .run(now, newHash);

    // 6. Record replication audit entry
    sqlite.prepare(`
      INSERT INTO lan_mirror_audit (timestamp, event_type, peer_url, direction, status, bytes_transferred, checksum)
      VALUES (?, 'SNAPSHOT_PULL', ?, 'INBOUND', 'SUCCESS', ?, ?)
    `).run(now, sourcePeerUrl, snapshotBuffer.length, newHash);

    await logAuditEvent({
      action: 'SYSTEM_CONFIG_UPDATED',
      actorRole: 'SYSTEM',
      details: `High Availability database replication applied successfully from ${sourcePeerUrl}. Seal: ${newHash.slice(0, 16)}...`,
      status: 'SUCCESS',
    });

    return { success: true, hash: newHash };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : 'Unknown sync error';
    sqlite
      .prepare(`
        UPDATE clinic_settings 
        SET 
          lan_mirror_last_sync_status = 'FAILED'
        WHERE id = 1
      `)
      .run();

    sqlite.prepare(`
      INSERT INTO lan_mirror_audit (timestamp, event_type, peer_url, direction, status, bytes_transferred, error_message)
      VALUES (?, 'SNAPSHOT_PULL', ?, 'INBOUND', 'FAILURE', ?, ?)
    `).run(Date.now(), sourcePeerUrl, snapshotBuffer.length, errorMsg);

    throw err;
  }
}

/**
 * Pings a peer node to inspect health, role, db hash, and measure LAN latency.
 */
export async function checkPeerHeartbeat(
  peerUrl: string,
  clusterSecret: string
): Promise<{
  reachable: boolean;
  latencyMs: number;
  role?: LanMirrorRole;
  nodeName?: string;
  dbHash?: string;
  uptime?: number;
  error?: string;
}> {
  if (!peerUrl || !peerUrl.startsWith('http')) {
    return { reachable: false, latencyMs: 0, error: 'Invalid or missing Peer URL' };
  }

  const validation = validatePeerEndpointUrl(peerUrl);
  if (!validation.valid) {
    return { reachable: false, latencyMs: 0, error: validation.error || 'Prohibited peer URL (SSRF protection)' };
  }

  const cleanUrl = peerUrl.replace(/\/+$/, '');
  const start = Date.now();

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);

    const res = await clinicFetch(`${cleanUrl}/api/lan-mirror/heartbeat`, {
      method: 'GET',
      headers: {
        [HA_TOKEN_HEADER]: clusterSecret,
        Accept: 'application/json',
      },
      timeoutMs: 4000,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    const latencyMs = Date.now() - start;

    if (!res.ok) {
      return {
        reachable: false,
        latencyMs,
        error: `Peer returned HTTP ${res.status}: ${res.statusText}`,
      };
    }

    const data = await res.json<{
      role?: LanMirrorRole;
      nodeName?: string;
      dbHash?: string;
      uptime?: number;
    }>();
    return {
      reachable: true,
      latencyMs,
      role: data.role,
      nodeName: data.nodeName,
      dbHash: data.dbHash,
      uptime: data.uptime,
    };
  } catch (err: unknown) {
    const latencyMs = Date.now() - start;
    const msg = err instanceof Error ? err.message : 'Failed to reach peer';
    return {
      reachable: false,
      latencyMs,
      error: msg,
    };
  }
}

/**
 * Standby Replica pulls latest snapshot from Primary Master and applies it.
 */
export async function syncFromPeer(
  peerUrl: string,
  clusterSecret: string
): Promise<{ success: boolean; message: string; hash?: string }> {
  if (!peerUrl || !peerUrl.startsWith('http')) {
    return { success: false, message: 'Invalid peer URL configured.' };
  }

  const validation = validatePeerEndpointUrl(peerUrl);
  if (!validation.valid) {
    return { success: false, message: validation.error || 'Prohibited peer URL (SSRF protection)' };
  }

  const cleanUrl = peerUrl.replace(/\/+$/, '');

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000); // 15s max for snapshot transfer

    const res = await clinicFetch(`${cleanUrl}/api/lan-mirror/sync`, {
      method: 'GET',
      headers: {
        [HA_TOKEN_HEADER]: clusterSecret,
      },
      timeoutMs: 15000,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      return { success: false, message: `Peer returned HTTP ${res.status}: ${res.statusText}` };
    }

    const signature = res.headers.get(HA_SIGNATURE_HEADER);
    if (!signature) {
      return { success: false, message: 'Missing cryptographic seal header from peer.' };
    }

    const arrayBuffer = await res.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const result = await applyReplicationSnapshot(buffer, signature, clusterSecret, cleanUrl);
    return {
      success: true,
      message: `Database synchronized successfully. Verified SHA-256 seal: ${result.hash.slice(0, 16)}...`,
      hash: result.hash,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Sync failed';
    return { success: false, message: msg };
  }
}

/**
 * Promotes a Standby Replica node to Primary Master (Emergency Failover).
 */
export async function promoteToPrimary(
  actorRole: string = 'DOCTOR',
  reason: string = 'Manual failover promotion triggered by operator'
): Promise<{ success: boolean; message: string }> {
  try {
    sqlite
      .prepare(`
        UPDATE clinic_settings 
        SET 
          lan_mirror_role = 'PRIMARY_MASTER',
          lan_mirror_last_sync_status = 'HEALTHY'
        WHERE id = 1
      `)
      .run();

    sqlite.prepare(`
      INSERT INTO lan_mirror_audit (timestamp, event_type, status, error_message)
      VALUES (?, 'FAILOVER_PROMOTION', 'SUCCESS', ?)
    `).run(Date.now(), reason);

    await logAuditEvent({
      action: 'SYSTEM_CONFIG_UPDATED',
      actorRole,
      details: `HIGH AVAILABILITY EMERGENCY FAILOVER PROMOTION: Node promoted to PRIMARY_MASTER. Reason: ${reason}`,
      status: 'WARNING',
    });

    return {
      success: true,
      message: 'Node successfully promoted to PRIMARY_MASTER! All write operations are now authorized.',
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failover promotion failed';
    return { success: false, message: msg };
  }
}

/**
 * Assembles the full status of LAN Mirroring for this node and its peer.
 */
export async function getLanMirrorFullStatus(): Promise<LanMirrorStatus> {
  const config = getLanMirrorConfig();
  const currentLocalHash = computeDatabaseHash();

  if (config.role === 'STANDALONE') {
    return {
      configured: false,
      role: 'STANDALONE',
      nodeName: config.nodeName,
      peerUrl: config.peerUrl,
      autoFailover: config.autoFailover,
      heartbeatIntervalSec: config.heartbeatIntervalSec,
      health: 'STANDALONE',
      lastSyncAt: config.lastSyncAt,
      lastSyncStatus: config.lastSyncStatus,
      lastSyncHash: config.lastSyncHash,
      currentLocalHash,
    };
  }

  let peerReachable = false;
  let peerRole: LanMirrorRole | undefined;
  let peerNodeName: string | undefined;
  let peerDatabaseHash: string | undefined;
  let peerLatencyMs: number | undefined;
  let lastError: string | undefined;

  if (config.peerUrl) {
    const ping = await checkPeerHeartbeat(config.peerUrl, config.clusterSecret);
    peerReachable = ping.reachable;
    peerRole = ping.role;
    peerNodeName = ping.nodeName;
    peerDatabaseHash = ping.dbHash;
    peerLatencyMs = ping.latencyMs;
    lastError = ping.error;
  }

  let health: LanClusterHealth = 'HEALTHY';
  if (!config.peerUrl) {
    health = 'DEGRADED';
  } else if (!peerReachable) {
    health = 'PEER_UNREACHABLE';
  } else if (peerDatabaseHash && peerDatabaseHash !== currentLocalHash) {
    health = 'LAGGING';
  }

  return {
    configured: true,
    role: config.role,
    nodeName: config.nodeName,
    peerUrl: config.peerUrl,
    autoFailover: config.autoFailover,
    heartbeatIntervalSec: config.heartbeatIntervalSec,
    health,
    lastSyncAt: config.lastSyncAt,
    lastSyncStatus: config.lastSyncStatus,
    lastSyncHash: config.lastSyncHash,
    currentLocalHash,
    peerReachable,
    peerRole,
    peerNodeName,
    peerDatabaseHash,
    peerLatencyMs,
    lastError,
  };
}

/** mTLS authentication check for incoming requests.
 * Accepts ONLY:
 * 1) Gateway-verified mTLS client certificates whose HMAC signature matches `INTERNAL_GATEWAY_SECRET`, OR
 * 2) Constant-time PSK cluster secret via `x-medscript-ha-token`.
 * Never trusts spoofable raw `x-tls-established` headers.
 */
export function checkMtlsAuthentication(
  request: Request,
  expectedSecret?: string | null
): { authenticated: boolean; clientFingerprint: string | null; useMtls: boolean; certPem: string | null } {
  const incomingToken = request.headers.get('x-medscript-ha-token');
  const tlsVerified = request.headers.get('x-medscript-tls-verified') === 'true';
  const verifiedIp = request.headers.get('x-medscript-verified-ip') || '';
  const tlsFp = request.headers.get('x-medscript-client-cert-fp') || '';
  const tlsSig = request.headers.get('x-medscript-tls-sig') || '';
  const gatewaySecret = process.env.INTERNAL_GATEWAY_SECRET || '';

  if (tlsVerified && verifiedIp && tlsFp && tlsSig && gatewaySecret) {
    const expectedTlsSig = crypto
      .createHmac('sha256', gatewaySecret)
      .update(`mtls:${verifiedIp}:${tlsFp}`)
      .digest('hex');
    if (safeCompare(tlsSig, expectedTlsSig)) {
      return { authenticated: true, clientFingerprint: tlsFp, useMtls: true, certPem: null };
    }
  }

  // Fallback: PSK token authentication
  if (incomingToken && expectedSecret && verifyClusterToken(incomingToken, expectedSecret)) {
    return { authenticated: true, clientFingerprint: incomingToken, useMtls: false, certPem: null };
  }

  return { authenticated: false, clientFingerprint: null, useMtls: false, certPem: null };
}

/** Production-grade error types for LAN mirroring subsystem */
export class MtlsAuthenticationError extends Error {
  constructor(public readonly context: 'tls_fingerprint_mismatch' | 'token_invalid' | 'header_missing' = 'token_invalid') {
    super(`mTLS authentication failed: ${context}`);
    this.name = 'MtlsAuthenticationError';
  }
}

export class ReplayAttackError extends Error {
  constructor(public readonly seqNum: number) {
    super(`Replay attack detected: sequence number ${seqNum}`);
    this.name = 'ReplayAttackError';
  }
}

export class DeviceIdentityError extends Error {
  constructor(public readonly cause: 'persist_failed' | 'load_failed' | 'mismatch' = 'load_failed') {
    super(`Device identity error: ${cause}`);
    this.name = 'DeviceIdentityError';
  }
}
