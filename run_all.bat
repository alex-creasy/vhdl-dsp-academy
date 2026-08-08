@echo off
REM ============================================================
REM  run_all.bat -- compile and run EVERY exercise, once.
REM
REM  npm run check verifies that every file, exercise, visual and
REM  checklist a module references actually resolves. It compiles no
REM  VHDL, because it has no simulator.
REM
REM  That gap was not theoretical: seventeen testbenches carried a
REM  character the analyser rejects and sat in the tree for months,
REM  because nobody had happened to run those particular exercises.
REM
REM  This runs all 45 non-skeleton exercises and prints a table, then
REM  the first 25 transcript lines of anything that failed.
REM
REM  Takes a few minutes. Worth doing after any batch of new modules,
REM  and worth doing once now.
REM ============================================================
setlocal
cd /d "%~dp0"

echo.
echo  Running every exercise. This takes a few minutes.
echo.

python tools\waveform_server.py --run-all %*
set RC=%ERRORLEVEL%

echo.
if "%RC%"=="0" (
  echo  All exercises passed.
) else (
  echo  Some exercises failed -- see the transcripts above.
)
echo.
pause
