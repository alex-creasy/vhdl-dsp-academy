@echo off
REM ============================================================
REM  start_waveform.bat  --  double-click this to launch the app
REM
REM  Starts the local helper (tools/waveform_server.py) and opens the
REM  app in your browser. The helper is what makes the in-app
REM  "RUN SIMULATION" buttons work -- a page opened straight off disk
REM  cannot launch Vivado, browsers block that deliberately.
REM
REM  Leave the console window this opens alone while you work; closing
REM  it stops the helper (the app still works, just without RUN buttons).
REM ============================================================

cd /d "%~dp0"

set PYEXE=
where py >nul 2>&1 && set PYEXE=py
if "%PYEXE%"=="" ( where python >nul 2>&1 && set PYEXE=python )
if "%PYEXE%"=="" ( where python3 >nul 2>&1 && set PYEXE=python3 )

if "%PYEXE%"=="" (
  echo.
  echo   Python was not found on your PATH.
  echo.
  echo   Vivado ships with one, so you can also try running this instead:
  echo     "C:\Xilinx\Vivado\2025.1\tps\win64\python-3.9.7\python.exe" tools\waveform_server.py
  echo   ^(adjust the version/path to match your install^)
  echo.
  echo   Or install Python from https://www.python.org/downloads/
  echo   ticking "Add python.exe to PATH" during setup.
  echo.
  echo   You can still use the app without this: just open index.html.
  echo   You will get copy-to-clipboard commands instead of RUN buttons.
  echo.
  pause
  exit /b 1
)

echo Starting the Waveform helper with %PYEXE% ...
%PYEXE% tools\waveform_server.py

if errorlevel 1 (
  echo.
  echo The helper exited with an error. See the message above.
  pause
)
