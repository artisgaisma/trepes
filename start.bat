@echo off
REM Loft stair (classic) — double-click to open in Chrome
if "%~1"=="__hidden" goto :run
powershell -WindowStyle Hidden -Command "Start-Process -FilePath '%~f0' -ArgumentList '__hidden' -WindowStyle Hidden"
exit /b

:run
cd /d "%~dp0"
set "PORT=8765"
set "URL=http://127.0.0.1:%PORT%/"

where node >nul 2>&1
if errorlevel 1 (
  powershell -WindowStyle Hidden -Command "Add-Type -AssemblyName PresentationFramework; [System.Windows.MessageBox]::Show('Node.js is required to run this app. Install Node from https://nodejs.org and try again.','Loft stair','OK','Error')"
  exit /b 1
)

REM If something already answers on the port, skip starting a second server
powershell -NoProfile -Command "try { $c = New-Object System.Net.Sockets.TcpClient; $c.Connect('127.0.0.1', %PORT%); $c.Close(); exit 0 } catch { exit 1 }" >nul 2>&1
if errorlevel 1 (
  start "" /b node -e "const http=require('http'),fs=require('fs'),path=require('path'),root=process.cwd(),port=process.env.PORT||8765,types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.gif':'image/gif','.svg':'image/svg+xml','.ico':'image/x-icon','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.map':'application/json'};http.createServer((req,res)=>{try{let u=decodeURIComponent((req.url||'/').split('?')[0]);if(u==='/')u='/index.html';const f=path.normalize(path.join(root,u));if(!f.startsWith(root)){res.writeHead(403);return res.end('Forbidden')}fs.readFile(f,(e,d)=>{if(e){res.writeHead(404);return res.end('Not found')}res.writeHead(200,{'Content-Type':types[path.extname(f).toLowerCase()]||'application/octet-stream'});res.end(d)})}catch(e){res.writeHead(500);res.end('Error')}}).listen(port,'127.0.0.1')"
)

REM Wait briefly for the port to accept connections (up to ~10s)
powershell -NoProfile -Command "$deadline=(Get-Date).AddSeconds(10); while((Get-Date) -lt $deadline){ try { $c=New-Object System.Net.Sockets.TcpClient; $c.Connect('127.0.0.1',%PORT%); $c.Close(); exit 0 } catch { Start-Sleep -Milliseconds 200 } }; exit 1" >nul 2>&1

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
