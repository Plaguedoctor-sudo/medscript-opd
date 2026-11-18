import { NextRequest, NextResponse } from 'next/server';
import { getClientIp, checkApkDownloadRateLimit } from '@/lib/rate-limiter';
import { logAuditEvent } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const clientIp = await getClientIp();

  const rateLimit = checkApkDownloadRateLimit(clientIp);
  if (!rateLimit.allowed) {
    return new NextResponse('Rate limit exceeded', { status: 429 });
  }

  const rawHost = req.headers.get('host') || '';
  // Sanitize and strictly validate host header to prevent Batch/PowerShell injection (CWE-94 / CWE-116)
  const hostMatch = rawHost.trim().match(/^[a-zA-Z0-9.-]+(:[0-9]{1,5})?$/);
  const host = hostMatch ? hostMatch[0] : 'localhost:3000';

  const scriptContent = `@echo off
:: MedScript OPD - 1-Click Clinic SSL Certificate Installer for Windows
title MedScript OPD - Trust Clinic Certificate
color 0B
echo =================================================================
echo   MEDSCRIPT OPD - 1-CLICK TRUSTED SSL CERTIFICATE INSTALLER
echo =================================================================
echo.
echo Target Server: https://${host}
echo.
echo Step 1: Downloading MedScript Clinic Root CA...
powershell -Command "[Net.ServicePointManager]::ServerCertificateValidationCallback = {$true}; try { (New-Object Net.WebClient).DownloadFile('https://${host}/MedScript-Clinic-Root-CA.crt', '$env:TEMP\\MedScript-Clinic-Root-CA.crt'); Write-Host 'Download complete.' } catch { Write-Host 'Download failed: ' $_.Exception.Message; exit 1 }"
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Could not download certificate from https://${host}/MedScript-Clinic-Root-CA.crt
    echo Please make sure MedScript server is running and accessible on this network.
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
