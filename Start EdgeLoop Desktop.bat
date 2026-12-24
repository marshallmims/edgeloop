@echo off
cd /d "%~dp0"
title EdgeLoop Desktop
where node >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 22 or newer from https://nodejs.org
  echo Then double-click this file again.
  pause
  exit /b 1
)
node -e "process.exit(Number(process.versions.node.split('.')[0])>=22?0:1)"
if errorlevel 1 (
  echo This Node.js is too old. Install Node.js 22 or newer from https://nodejs.org
  pause
  exit /b 1
)
echo Starting EdgeLoop Desktop. Leave this window open.
echo Chrome or Edge will open. If it does not, go to http://127.0.0.1:17321/?shell=1
node desktop\host.mjs
pause
