@echo off
REM ============================================================
REM  check_python.bat  --  diagnostic
REM
REM  If start_waveform.bat can't find a working Python, run this to see
REM  exactly what's on your machine and what each candidate actually does.
REM  Paste the output back to Claude if it still isn't obvious.
REM ============================================================

setlocal
cd /d "%~dp0"

echo.
echo   ================= Python detection report =================
echo.

echo   [1] What "where" claims exists (may include the Store stub):
echo   -----------------------------------------------------------
for %%C in (py python python3) do (
  echo     %%C:
  where %%C 2>nul || echo       ^(not found^)
)

echo.
echo   [2] What each candidate ACTUALLY does when executed:
echo   -----------------------------------------------------------
call :probe py
call :probe python
call :probe python3

echo.
echo   [3] Python bundled with Vivado:
echo   -----------------------------------------------------------
set FOUNDVIV=
for %%R in ("C:\Xilinx\Vivado" "D:\Xilinx\Vivado" "C:\Program Files\Xilinx\Vivado" "C:\Xilinx\Vitis\Vivado") do (
  if exist "%%~R\*" (
    for /f "delims=" %%V in ('dir /b /ad /o-n "%%~R" 2^>nul') do (
      for /f "delims=" %%P in ('dir /b /ad "%%~R\%%V\tps\win64\python*" 2^>nul') do (
        if exist "%%~R\%%V\tps\win64\%%P\python.exe" (
          set FOUNDVIV=1
          echo     found: "%%~R\%%V\tps\win64\%%P\python.exe"
          "%%~R\%%V\tps\win64\%%P\python.exe" -c "import sys; print('       -> works, version', sys.version.split()[0])" 2>nul || echo       -^> present but would not run
        )
      )
    )
  )
)
if not defined FOUNDVIV echo     ^(no Vivado-bundled Python found in the usual locations^)

echo.
echo   ===========================================================
echo    If section [2] shows a Microsoft Store message, that is
echo    Windows' placeholder, not Python. Turn it off under:
echo      Settings ^> Apps ^> Advanced app settings ^>
echo      App execution aliases ^> python.exe / python3.exe = OFF
echo.
echo    If section [3] found one that works, start_waveform.bat will
echo    use it automatically - you don't need to install anything.
echo   ===========================================================
echo.
pause
exit /b 0

:probe
echo     %~1 -c "print('hello')" :
%~1 -c "print('       -> REAL PYTHON, this one works')" 2>&1
if errorlevel 1 echo       -^> failed with errorlevel %errorlevel%
goto :eof
