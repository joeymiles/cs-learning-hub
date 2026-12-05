@echo off
rem CS Learning Hub (Cryptographic Services Learning Hub) - double-click launcher.
rem Starts start.ps1 with no console window; this .cmd window closes straight away.
start "" /b powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0start.ps1"
exit /b 0
