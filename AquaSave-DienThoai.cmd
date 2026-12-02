@echo off
chcp 65001 >nul
cd /d "%~dp0"
setlocal
where node.exe >nul 2>nul
if not errorlevel 1 (
  node.exe scripts\phone.mjs
  goto finish
)
for /d %%I in ("%LOCALAPPDATA%\Programs\video-shotcraft-tools\node-v*-win-x64") do (
  if exist "%%~fI\node.exe" (
    "%%~fI\node.exe" scripts\phone.mjs
    goto finish
  )
)
echo Can cai Node.js 24 de mo game qua Wi-Fi tren may nay.
:finish
pause
