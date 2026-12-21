@echo off
:: MedScript OPD - Trust Local Clinic Root CA on Windows
title MedScript OPD - Trust Localhost Certificate
color 0B
echo =================================================================
echo   MEDSCRIPT OPD - TRUST LOCAL CLINIC ROOT CA ON WINDOWS
echo =================================================================
echo.
set CERT_PATH=%~dp0certificates\MedScript-Clinic-Root-CA.crt

if not exist "%CERT_PATH%" (
    echo [ERROR] Certificate file not found at:
    echo "%CERT_PATH%"
    echo Please make sure the MedScript server has been launched at least once.
    pause
    exit /b 1
)

echo Installing MedScript Clinic Root CA into Windows Trusted Root Store...
certutil -addstore -f "ROOT" "%CERT_PATH%"
if %ERRORLEVEL% EQU 0 (
    echo.
    echo =================================================================
    echo [SUCCESS] MedScript Clinic Root CA is now installed and trusted!
    echo.
    echo 1. Restart Google Chrome, Microsoft Edge, or Brave.
    echo 2. Navigate to https://localhost:3000
    echo 3. The address bar will now display a 100%% green secure padlock!
    echo =================================================================
) else (
    echo.
    echo [NOTE] Installation failed or requires elevated Administrator privileges.
    echo Please right click "trust-certificate.bat" and select "Run as administrator".
)

echo.
pause
