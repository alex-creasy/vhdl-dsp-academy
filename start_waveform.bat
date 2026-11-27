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
REM
REM  FINDING PYTHON
REM  --------------
REM  Windows ships a placeholder "python"/"py" that does nothing except
REM  advertise the Microsoft Store, and it sits on PATH by default. So a
REM  name being findable proves nothing -- every candidate below is made
REM  to actually print something, and is only accepted if it does.
REM  Vivado also bundles its own Python, which we fall back to, so you
REM  usually don't need to install anything at all.
REM
REM  If auto-detection ever gets it wrong, hard-code it here:
REM     set PYEXE="C:\Path\To\python.exe"
REM  (keep the quotes) and add  goto found  on the next line.
REM ============================================================

setlocal
cd /d "%~dp0"

set "PYEXE="

REM ---- 1. the usual names, each genuinely executed ---------------------
call :try_cmd py
if defined PYEXE goto found
call :try_cmd python
if defined PYEXE goto found
call :try_cmd python3
if defined PYEXE goto found

REM ---- 2. Vivado's own bundled Python ----------------------------------
echo Checking for the Python bundled with Vivado...
for %%R in ("C:\Xilinx\Vivado" "D:\Xilinx\Vivado" "C:\Program Files\Xilinx\Vivado" "C:\Xilinx\Vitis\Vivado") do (
  if exist "%%~R\*" (
    for /f "delims=" %%V in ('dir /b /ad /o-n "%%~R" 2^>nul') do (
      for /f "delims=" %%P in ('dir /b /ad "%%~R\%%V\tps\win64\python*" 2^>nul') do (
        if not defined PYEXE call :try_path "%%~R\%%V\tps\win64\%%P\python.exe"
      )
    )
  )
)
if defined PYEXE goto found

REM Newer AMD installers put the version first: C:\AMDDesignTools\<ver>\Vivado
for %%R in ("C:\AMDDesignTools" "D:\AMDDesignTools") do (
  if exist "%%~R\*" (
    for /f "delims=" %%V in ('dir /b /ad /o-n "%%~R" 2^>nul') do (
      for /f "delims=" %%P in ('dir /b /ad "%%~R\%%V\Vivado\tps\win64\python*" 2^>nul') do (
        if not defined PYEXE call :try_path "%%~R\%%V\Vivado\tps\win64\%%P\python.exe"
      )
    )
  )
)
if defined PYEXE goto found

REM ---- 3. give up, with genuinely useful advice ------------------------
echo.
echo   ============================================================
echo    No working Python could be found.
echo   ============================================================
echo.
echo    If you saw a message about the Microsoft Store, that was
echo    Windows' placeholder stub, not a real Python. Easiest fixes:
echo.
echo      A^) Turn the stub off so it stops shadowing real installs:
echo         Settings ^> Apps ^> Advanced app settings ^>
echo         App execution aliases ^> switch OFF python.exe and python3.exe
echo.
echo      B^) Install Python from https://www.python.org/downloads/
echo         and TICK "Add python.exe to PATH" during setup.
echo.
echo      C^) Point this script at any python.exe you already have:
echo         edit the top of this file, see FINDING PYTHON.
echo.
echo    The app is served by this helper, so it needs Python to open.
echo    Without Python you can still run any testbench by
echo    double-clicking run_test.bat ^(that one needs Vivado^).
echo.
pause
exit /b 1

:found
REM  waveform_server.py starts with a #!/usr/bin/env python3 shebang (for
REM  Mac/Linux users who run it directly). The Windows "py" launcher --
REM  unlike plain python.exe -- actually reads that line when running a
REM  script and goes looking for a command literally named "python3" on
REM  PATH. On machines where that name is the Microsoft Store stub, this
REM  breaks even though "py" itself is a perfectly real, working Python.
REM  Passing -3 explicitly overrides shebang-based resolution, so we do
REM  that whenever PYEXE is the bare launcher.
set "PYARGS="
if /i "%PYEXE%"=="py" set "PYARGS=-3"

echo Starting the Waveform helper using: %PYEXE% %PYARGS%
echo.
%PYEXE% %PYARGS% "tools\waveform_server.py"
set RC=%errorlevel%
if not "%RC%"=="0" (
  echo.
  echo The helper exited with code %RC%. See the message above.
  pause
)
exit /b %RC%

REM ---------------------------------------------------------------------
REM  Candidate verification.
REM  The Store stub resolves as a name but cannot execute anything, so we
REM  demand real output. findstr returns 0 only on an exact match, which
REM  neither the stub nor a missing command can fake.
REM ---------------------------------------------------------------------
:try_cmd
%~1 -c "print('PYOK3')" 2>nul | findstr /b /c:"PYOK3" >nul 2>&1
if errorlevel 1 goto :eof
set PYEXE=%~1
goto :eof

:try_path
if not exist "%~1" goto :eof
"%~1" -c "print('PYOK3')" 2>nul | findstr /b /c:"PYOK3" >nul 2>&1
if errorlevel 1 goto :eof
set PYEXE="%~1"
goto :eof
