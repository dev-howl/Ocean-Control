@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Node.js 22.13 veya üzeri gerekli. / Node.js 22.13 or newer is required.
  echo Resmi kurulum / Official download: https://nodejs.org
  pause
  exit /b 1
)
node launch.mjs %*
if errorlevel 1 pause
