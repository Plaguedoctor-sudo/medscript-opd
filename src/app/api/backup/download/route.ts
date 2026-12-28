import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getCurrentUserRole, SESSION_COOKIE_NAME, parseSessionToken }  from '@/lib/auth';
import { getBackupArchiveKey } from '@/lib/key-domains';
import { sqlite } from '@/db';
import { sanitizeErrorDetail } from '@/lib/phi-sanitizer';
import { logAuditEvent } from '@/lib/audit';
import { generateDecoyDatabaseBuffer } from '@/lib/decoy-engine';
import { encryptBufferAesGcm } from '@/lib/crypto-storage';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { getClientIp, checkBackupDownloadRateLimit, recordBackupDownloadAttempt } from '@/lib/rate-limiter';

async function processBackupDownload({
  isEncrypted,
  customPassphrase,
}: {
  isEncrypted: boolean;
  customPassphrase?: string | null;
}) {
  const role = await getCurrentUserRole();

  // Strict Zero-Trust Rule: An explicit verified session token belonging to admin_doctor is MANDATORY
  // before inspecting lockdown/deception state or generating any archive.
  const clientIp = await getClientIp();
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const parsed = parseSessionToken(sessionCookie, clientIp);

  if (!parsed.valid || parsed.role !== 'admin_doctor') {
    await logAuditEvent({
      action: 'SECURITY_ALERT_TRIGGERED',
      actorRole: role ? role.toUpperCase() : 'ANONYMOUS',
      details: 'Unauthorized raw database download attempt blocked: valid Admin Doctor cryptographic session required',
      status: 'FAILURE',
    });
    return new NextResponse('Forbidden: Only the Chief Medical Officer (Admin Doctor) with an active verified session has authority to export raw clinical database archives.', {
      status: 403,
    });
  }

  // Check if system is in breach containment or active deception mode
  let isLockdown = false;
  let isDeception = false;
  try {
    const settings = sqlite
      .prepare('SELECT lockdown_active, deception_mode_active FROM clinic_settings WHERE id = 1')
      .get() as { lockdown_active?: number; deception_mode_active?: number } | undefined;
    isLockdown = Boolean(settings?.lockdown_active);
    isDeception = Boolean(settings?.deception_mode_active);
  } catch {
    // Ignore schema mismatch
  }

  // If under breach containment or deception mode: feed false random synthetic data!
  if (isLockdown || isDeception) {
    const decoyBuffer = generateDecoyDatabaseBuffer();
    const today = new Date().toISOString().split('T')[0];
    let outputBuffer: Buffer = decoyBuffer;
    let filename = `medscript-backup-${today}.db`;
    let contentType = 'application/x-sqlite3';

    if (isEncrypted) {
      const passphrase = customPassphrase || getBackupArchiveKey();
      outputBuffer = encryptBufferAesGcm(decoyBuffer, passphrase);
      filename = `medscript-backup-${today}.enc.db`;
      contentType = 'application/octet-stream';
    }

    await logAuditEvent({
      action: 'DECEPTION_DATA_SERVED',
      actorRole: role ? role.toUpperCase() : 'RECEPTIONIST',
      details: `Database export intercepted during breach containment. Served ${(outputBuffer.length / 1024).toFixed(1)} KB of synthetic honeypot records with embedded canary tokens.`,
      status: 'WARNING',
    });

    return new NextResponse(new Uint8Array(outputBuffer), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${filename}"`,
        'X-Security-Sentinel': 'ACTIVE-DECEPTION-ENGAGED',
        'X-Encryption-Standard': isEncrypted ? 'AES-256-GCM-SCRYPT' : 'none',
      },
    });
  }

  const rateLimitKey = `${clientIp}_admin_${parsed.userId || 'root'}`;
  const rateLimit = checkBackupDownloadRateLimit(rateLimitKey);
  if (!rateLimit.allowed) {
    return new NextResponse(
      `Too Many Requests: Database export frequency limit exceeded. Please wait ${rateLimit.retryAfterSeconds} seconds before exporting another snapshot.`,
      {
        status: 429,
        headers: {
          'Retry-After': String(rateLimit.retryAfterSeconds),
        },
      }
    );
  }
  recordBackupDownloadAttempt(rateLimitKey);

  const tempBackupPath = path.join(
    process.cwd(),
    'backups',
    `medscript-temp-export-${Date.now()}.db`
  );

  try {
    const backupsDir = path.join(process.cwd(), 'backups');
    if (!fs.existsSync(backupsDir)) {
      fs.mkdirSync(backupsDir, { recursive: true, mode: 0o700 });
    }

    // Perform atomic snapshot using SQLite's backup API to ensure 0 corruption with WAL
    await sqlite.backup(tempBackupPath);
    fs.chmodSync(tempBackupPath, 0o600);

    const fileBuffer = fs.readFileSync(tempBackupPath);

    // Clean up temporary snapshot file with NIST SP 800-88 cryptographic shred
    try {
      fs.writeFileSync(tempBackupPath, crypto.randomBytes(fileBuffer.length));
      fs.unlinkSync(tempBackupPath);
    } catch (err) {
      console.warn('[BACKUP] Temporary plaintext snapshot shred failed:', (err as Error).message);
    }

    const today = new Date().toISOString().split('T')[0];
    let outputBuffer: Buffer = fileBuffer;
    let filename = `medscript-backup-${today}.db`;
    let contentType = 'application/x-sqlite3';

    if (isEncrypted) {
      const passphrase = customPassphrase || getBackupArchiveKey();
      outputBuffer = encryptBufferAesGcm(fileBuffer, passphrase);
      filename = `medscript-backup-${today}.enc.db`;
      contentType = 'application/octet-stream';
    }

    await logAuditEvent({
      action: 'BACKUP_SNAPSHOT_DOWNLOADED',
      details: isEncrypted
        ? `Encrypted live database backup downloaded (${(outputBuffer.length / 1024).toFixed(1)} KB, AES-256-GCM + scrypt derivation${customPassphrase ? ' [custom key provided]' : ''})`
        : `Live database backup downloaded (${(fileBuffer.length / 1024).toFixed(1)} KB, raw SQLite format)`,
      status: 'SUCCESS',
    });

    return new NextResponse(new Uint8Array(outputBuffer), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': outputBuffer.length.toString(),
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'X-Encryption-Standard': isEncrypted ? 'AES-256-GCM-SCRYPT' : 'none',
      },
    });
  } catch (err) {
    console.error('Backup download error:', sanitizeErrorDetail(err));
    return new NextResponse('Failed to generate backup file.', { status: 500 });
  }
}

/**
 * GET Handler for standard browser direct downloads.
 * Query string ?passphrase= is deprecated (CWE-598) to prevent sensitive key exposure in proxy logs.
 * Custom passphrases must be supplied via POST body.
 */
export async function GET(request?: Request) {
  let isEncrypted = false;

  if (request) {
    try {
      const url = new URL(request.url);
      isEncrypted = url.searchParams.get('encrypted') === 'true' || url.searchParams.get('encrypted') === '1';
      if (url.searchParams.has('passphrase')) {
        return new NextResponse(
          'Bad Request: Supplying passphrases via GET query parameter is prohibited (CWE-598). Use POST body instead.',
          { status: 400 }
        );
      }
    } catch {
      // Ignore URL parsing errors
    }
  }

  return processBackupDownload({ isEncrypted });
}

/**
 * POST Handler for secure backup downloads with custom passphrase transmitted in HTTP body (SEC-08).
 */
export async function POST(request: Request) {
  let isEncrypted = true;
  let customPassphrase: string | null = null;

  try {
    const body = await request.json();
    isEncrypted = body.encrypted !== false;
    customPassphrase = typeof body.passphrase === 'string' && body.passphrase.trim().length > 0
      ? body.passphrase.trim()
      : null;
  } catch {
    // If empty body, default to standard encrypted export
    isEncrypted = true;
  }

  return processBackupDownload({ isEncrypted, customPassphrase });
}
