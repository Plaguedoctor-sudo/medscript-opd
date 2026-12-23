@echo off
title MedScript OPD - 1-Click Clinic Installation
color 0B

echo =================================================================
echo         MEDSCRIPT OPD - 1-CLICK CLINIC INSTALLATION
echo =================================================================
echo Private, Offline-First Outpatient Prescription ^& EMR System
echo.

:: 1. Check Node.js
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js was not detected on this system!
    echo Please download and install Node.js (version 20+ LTS recommended) from:
    echo https://nodejs.org/
    echo.
    pause
    exit /b 1
)

echo [✓] Node.js detected:
node -v
npm -v
echo.

:: 2. Install dependencies
if not exist "node_modules\" (
    echo [1/5] Installing clinic dependencies...
    call npm install
    if %errorlevel% neq 0 (
        echo [ERROR] Failed to install dependencies. Check your network connection.
        pause
        exit /b 1
    )
) else (
    echo [✓] Dependencies already installed.
)

:: 3. Initialize clean clinic database schema if brand new (without demo patients)
if not exist "sqlite.db" (
    echo [2/5] Initializing clean clinic database schema...
    call npx --no-install tsx -e "import('./src/db/index.js').then(() => process.exit(0))"
) else (
    echo [✓] Database already initialized.
)

:: 4. Build for production
if not exist ".next\" (
    echo [3/5] Building production bundle for maximum speed...
    call npm run build
    if %errorlevel% neq 0 (
        echo [ERROR] Production build failed.
        pause
        exit /b 1
    )
) else (
    echo [✓] Production build already present.
)

:: 5. Install Windows Startup Service Task
echo [4/5] Configuring automatic startup on Windows boot...
call install-windows-service.bat

:: 6. Create Desktop Shortcut
echo [5/5] Creating Desktop Shortcut...
set "SCRIPT_DIR=%~dp0"
set "DESKTOP_DIR=%USERPROFILE%\Desktop"
powershell -NoProfile -Command "$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut('%DESKTOP_DIR%\MedScript OPD.lnk'); $s.TargetPath = '%SCRIPT_DIR%start-windows.bat'; $s.WorkingDirectory = '%SCRIPT_DIR%'; $s.Description = 'MedScript OPD Clinic System'; $s.Save()" 2>nul
if exist "%DESKTOP_DIR%\MedScript OPD.lnk" (
    echo [✓] Desktop shortcut created: %DESKTOP_DIR%\MedScript OPD.lnk
)

echo.
echo =================================================================
echo  SUCCESS! 1-Click Installation is Complete!
echo  MedScript OPD is configured and starting automatically.
echo  Consultation Desk: https://localhost:3000
echo =================================================================
echo.

:: Launch UI immediately in standalone window
start "" cmd /c "timeout /t 2 /nobreak >nul & if exist \"%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe\" (start \"\" \"%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe\" --app=https://localhost:3000) else if exist \"%ProgramFiles%\Microsoft\Edge\Application\msedge.exe\" (start \"\" \"%ProgramFiles%\Microsoft\Edge\Application\msedge.exe\" --app=https://localhost:3000) else if exist \"%ProgramFiles%\Google\Chrome\Application\chrome.exe\" (start \"\" \"%ProgramFiles%\Google\Chrome\Application\chrome.exe\" --app=https://localhost:3000) else (start https://localhost:3000)"

pause
