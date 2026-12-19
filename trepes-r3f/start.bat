@echo off
REM Loft stair (React / Vite) — double-click to open in Chrome
if "%~1"=="__hidden" goto :run
powershell -WindowStyle Hidden -Command "Start-Process -FilePath '%~f0' -ArgumentList '__hidden' -WindowStyle Hidden"
exit /b

:run
cd /d "%~dp0"
set "PORT=5173"
set "URL=http://127.0.0.1:%PORT%/"

where node >nul 2>&1
if errorlevel 1 (
  powershell -WindowStyle Hidden -Command "Add-Type -AssemblyName PresentationFramework; [System.Windows.MessageBox]::Show('Node.js is required to run this app. Install Node from https://nodejs.org and try again.','Loft stair (React)','OK','Error')"
  exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
  powershell -WindowStyle Hidden -Command "Add-Type -AssemblyName PresentationFramework; [System.Windows.MessageBox]::Show('npm was not found. Reinstall Node.js (which includes npm) and try again.','Loft stair (React)','OK','Error')"
  exit /b 1
)

if not exist "node_modules\" (
  call npm install
  if errorlevel 1 (
    powershell -WindowStyle Hidden -Command "Add-Type -AssemblyName PresentationFramework; [System.Windows.MessageBox]::Show('npm install failed. Open a terminal in this folder and run: npm install','Loft stair (React)','OK','Error')"
    exit /b 1
  )
)

REM If Vite is already listening, skip starting another server
powershell -NoProfile -Command "try { $c = New-Object System.Net.Sockets.TcpClient; $c.Connect('127.0.0.1', %PORT%); $c.Close(); exit 0 } catch { exit 1 }" >nul 2>&1
if errorlevel 1 (
  REM Detached so Vite keeps running after this bat exits
  powershell -NoProfile -WindowStyle Hidden -Command "Start-Process -FilePath 'cmd.exe' -ArgumentList '/c','npm run dev -- --host 127.0.0.1 --port %PORT%' -WorkingDirectory '%~dp0' -WindowStyle Hidden"
)

REM Wait until the port answers (up to ~60s — covers first cold start)
powershell -NoProfile -Command "$deadline=(Get-Date).AddSeconds(60); while((Get-Date) -lt $deadline){ try { $c=New-Object System.Net.Sockets.TcpClient; $c.Connect('127.0.0.1',%PORT%); $c.Close(); exit 0 } catch { Start-Sleep -Milliseconds 300 } }; exit 1" >nul 2>&1

call :open_chrome "%URL%"
exit /b 0

:open_chrome
set "OPEN_URL=%~1"
start "" chrome "%OPEN_URL%" 2>nul && exit /b 0
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" "%OPEN_URL%"
  exit /b 0
)
if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" (
  start "" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" "%OPEN_URL%"
  exit /b 0
)
if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" (
  start "" "%LocalAppData%\Google\Chrome\Application\chrome.exe" "%OPEN_URL%"
  exit /b 0
)
start "" "%OPEN_URL%"
exit /b 0
