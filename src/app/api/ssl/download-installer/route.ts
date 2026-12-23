import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { getClientIp, checkApkDownloadRateLimit, recordApkDownloadAttempt } from '@/lib/rate-limiter';
import { logAuditEvent } from '@/lib/audit';

export const dynamic = 'force-dynamic';

function resolvePinnedCaHash(): string | null {
  for (const candidate of [
    path.join(process.cwd(), 'certificates', 'MedScript-Clinic-Root-CA.crt'),
    path.join(process.cwd(), 'public', 'MedScript-Clinic-Root-CA.crt'),
  ]) {
    if (fs.existsSync(candidate)) {
      const buf = fs.readFileSync(candidate);
      return crypto.createHash('sha256').update(buf).digest('hex').toUpperCase();
    }
  }
  return null;
}

export async function GET(req: NextRequest) {
  const clientIp = await getClientIp();

  const rateKey = `ssl-installer:${clientIp}`;
  const rateLimit = checkApkDownloadRateLimit(rateKey);
  if (!rateLimit.allowed) {
    return new NextResponse('Rate limit exceeded', { status: 429 });
  }
  recordApkDownloadAttempt(rateKey);

  const rawHost = req.headers.get('host') || '';
  const trimmedHost = rawHost.trim();
  const hostOnly = trimmedHost.replace(/:\d+$/, '').toLowerCase();
  const isLocalOrPrivateHost =
    hostOnly === 'localhost' ||
    hostOnly === '127.0.0.1' ||
    hostOnly.endsWith('.local') ||
    /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)\d+/.test(hostOnly);
  // Sanitize and restrict host header to local/LAN hosts to prevent external CA phishing & command injection
  const hostMatch =
    isLocalOrPrivateHost ? trimmedHost.match(/^[a-zA-Z0-9.-]+(:[0-9]{1,5})?$/) : null;
  const host = hostMatch ? hostMatch[0] : 'localhost:3000';

  const pinnedCaSha256 = resolvePinnedCaHash();
  if (!pinnedCaSha256) {
    return new NextResponse('MedScript Root CA certificate not found on server.', { status: 404 });
  }

  const scriptContent = `@echo off
:: MedScript OPD - 1-Click Clinic SSL Certificate Installer for Windows
title MedScript OPD - Trust Clinic Certificate
color 0B
echo =================================================================
echo   MEDSCRIPT OPD - 1-CLICK TRUSTED SSL CERTIFICATE INSTALLER
echo =================================================================
echo.
echo Target Server: https://${host}
echo Expected Root CA SHA-256: ${pinnedCaSha256}
echo.
echo Step 1: Downloading MedScript Clinic Root CA...
powershell -Command "try { Invoke-WebRequest -UseBasicParsing -Uri 'http://${host}/api/ssl/download-ca' -OutFile '$env:TEMP\\MedScript-Clinic-Root-CA.crt'; $actual = (Get-FileHash -Algorithm SHA256 '$env:TEMP\\MedScript-Clinic-Root-CA.crt').Hash.ToUpper(); if ($actual -ne '${pinnedCaSha256}') { Remove-Item -Force '$env:TEMP\\MedScript-Clinic-Root-CA.crt'; Write-Error ('SHA-256 mismatch: ' + $actual); exit 2 }; Write-Host 'Download and SHA-256 verification complete.' } catch { Write-Host 'Download/Verification failed: ' $_.Exception.Message; exit 1 }"
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Could not download or verify Root CA from ${host}
    echo Expected SHA-256: ${pinnedCaSha256}
    pause
    exit /b 1
)

echo Step 2: Installing Root CA into Windows Trusted Root Store...
certutil -addstore -f "ROOT" "%TEMP%\\MedScript-Clinic-Root-CA.crt"
if %ERRORLEVEL% EQU 0 (
    echo.
    echo =================================================================
    echo [SUCCESS] MedScript Clinic Root CA is now trusted on this PC!
    echo.
    echo 1. Close and reopen your browser (Chrome, Edge, Brave).
    echo 2. Navigate to: https://${host}
    echo 3. The address bar will now show a 100%% green secure padlock!
    echo =================================================================
) else (
    echo.
    echo [NOTE] Administrator privileges required.
    echo Please right-click this .bat file and choose "Run as administrator".
)

del "%TEMP%\\MedScript-Clinic-Root-CA.crt" 2>nul
echo.
pause
`;

  await logAuditEvent({
    action: 'SSL_CERTIFICATE_DOWNLOADED',
    actorRole: 'SYSTEM',
    details: `Windows 1-Click SSL Certificate installer script downloaded for host ${host}`,
    status: 'SUCCESS',
    ipAddress: clientIp,
  });

  return new NextResponse(scriptContent, {
    status: 200,
    headers: {
      'Content-Type': 'application/x-bat',
      'Content-Disposition': 'attachment; filename="install-medscript-ca.bat"',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
    },
  });
}
