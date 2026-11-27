@echo off
REM ============================================================
REM  make_desktop_shortcut.bat -- one double-click puts a
REM  "Waveform" icon on your Desktop and in the Start menu.
REM
REM  The shortcut runs start_waveform.bat from THIS folder, so if
REM  you move the folder, run this again. Safe to run repeatedly:
REM  it just replaces the shortcuts. No administrator rights needed.
REM ============================================================
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\make_shortcuts.ps1" -StartMenu
if errorlevel 1 (
  echo.
  echo Could not create the shortcut. The message above says why.
  pause
  exit /b 1
)
echo.
echo Done. Double-click "Waveform - VHDL and DSP Academy" on your Desktop to start.
pause
