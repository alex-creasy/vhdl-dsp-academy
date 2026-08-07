@echo off
REM ============================================================
REM  run_test.bat  --  run any exercise without starting the helper
REM
REM  Double-click for a menu, or pass a key directly:
REM     run_test.bat coursework_m07
REM
REM  This is the no-server fallback. If you want RUN buttons inside
REM  the app instead, use start_waveform.bat.
REM ============================================================

cd /d "%~dp0"

REM ---- locate Vivado -------------------------------------------------
set VIVADO_SETTINGS=
where xvhdl >nul 2>&1
if %errorlevel%==0 goto have_vivado

for /d %%V in ("C:\Xilinx\Vivado\*") do set VIVADO_SETTINGS=%%V\settings64.bat
for /d %%V in ("D:\Xilinx\Vivado\*") do set VIVADO_SETTINGS=%%V\settings64.bat
for /d %%V in ("C:\Program Files\Xilinx\Vivado\*") do set VIVADO_SETTINGS=%%V\settings64.bat

if not defined VIVADO_SETTINGS (
  echo.
  echo   Could not find Vivado automatically.
  echo   Either run this from a shell that has already sourced settings64.bat,
  echo   or edit this file and set VIVADO_SETTINGS to its full path.
  echo.
  pause
  exit /b 1
)
echo Using %VIVADO_SETTINGS%
call "%VIVADO_SETTINGS%"
:have_vivado

if not "%~1"=="" goto run

REM ---- menu ----------------------------------------------------------
echo.
echo   ================ Waveform : run an exercise ================
echo.
echo    --- Module 01 ---
echo      1^) ex2_mux4to1                        mux4to1_tb
echo      2^) coursework_m01                     ripple_adder4_tb
echo    --- Module 02 ---
echo      3^) ex2_counter4bit                    counter4bit_tb
echo      4^) coursework_m02                     universal_shift_reg4_tb
echo    --- Module 03 ---
echo      5^) ex2_mealy_101                      mealy_101_detector_tb
echo      6^) coursework_m03                     moore_101_detector_tb
echo    --- Module 04 ---
echo      7^) ex1_comparator_exhaustive          comparator2_exhaustive_tb
echo      8^) ex2_comparator_function            comparator2_function_tb
echo      9^) coursework_m04                     priority_encoder4_tb
echo    --- Module 05 ---
echo     10^) ex2_fixed_mult_round               fixed_mult_round_tb
echo     11^) coursework_m05                     fixed_add_saturate_tb
echo    --- Module 06 ---
echo     12^) ex2_mac_pipelined                  mac_unit_pipelined_tb
echo     13^) coursework_m06                     mac_pipelined_valid_tb
echo    --- Module 07 ---
echo     14^) ex2_fir_generic                    fir_generic_tb
echo     15^) ex2_iq_pulse_shape                 iq_pulse_shape_tb
echo     16^) coursework_m07                     fir5_triangular_tb
echo    --- Module 08 ---
echo     17^) ex1_iir_leaky                      iir_leaky_integrator_tb
echo     18^) ex2_iir_unstable                   iir_unstable_accumulator_tb
echo     19^) coursework_m08                     iir_accum_saturate_tb
echo    --- Module 09 ---
echo     20^) coursework_m09                     cic_decimator_tb
echo    --- Module 10 ---
echo     21^) ex1_cordic_stage                   cordic_stage_tb
echo     22^) ex2_cordic_2stage                  cordic_2stage_tb
echo     23^) coursework_m10                     cordic_3stage_tb
echo    --- Module 11 ---
echo     24^) ex1_sync_2ff                       sync_2ff_tb
echo     25^) ex2_pulse_sync                     pulse_sync_tb
echo     26^) coursework_m11                     req_ack_handshake_tb
echo    --- Module 12 ---
echo     27^) ex1_axis_source                    axis_counter_source_tb
echo     28^) coursework_m12                     axis_pipeline_coursework_tb
echo    --- Module 13 ---
echo     29^) ex1_dds_sine                       dds_sine_gen_tb
echo     30^) ex2_lfsr4                          lfsr4_tb
echo     31^) coursework_m13                     noisy_sine_gen_tb
echo    --- Module 14 ---
echo     32^) ex1_qpsk_mapper                    qpsk_symbol_mapper_tb
echo     33^) coursework_m14                     qpsk_baseband_tb
echo    --- Module 15 ---
echo     34^) ex1_shared_mult                    shared_multiplier_tb
echo     35^) ex2_step_sequencer                 step_sequencer_tb
echo     36^) coursework_m15                     fsm_shared_mac_filter_tb
echo.
set /p CHOICE=  Enter a number (or blank to quit): 
if "%CHOICE%"=="" exit /b 0

if "%CHOICE%"=="1" set KEY=ex2_mux4to1
if "%CHOICE%"=="2" set KEY=coursework_m01
if "%CHOICE%"=="3" set KEY=ex2_counter4bit
if "%CHOICE%"=="4" set KEY=coursework_m02
if "%CHOICE%"=="5" set KEY=ex2_mealy_101
if "%CHOICE%"=="6" set KEY=coursework_m03
if "%CHOICE%"=="7" set KEY=ex1_comparator_exhaustive
if "%CHOICE%"=="8" set KEY=ex2_comparator_function
if "%CHOICE%"=="9" set KEY=coursework_m04
if "%CHOICE%"=="10" set KEY=ex2_fixed_mult_round
if "%CHOICE%"=="11" set KEY=coursework_m05
if "%CHOICE%"=="12" set KEY=ex2_mac_pipelined
if "%CHOICE%"=="13" set KEY=coursework_m06
if "%CHOICE%"=="14" set KEY=ex2_fir_generic
if "%CHOICE%"=="15" set KEY=ex2_iq_pulse_shape
if "%CHOICE%"=="16" set KEY=coursework_m07
if "%CHOICE%"=="17" set KEY=ex1_iir_leaky
if "%CHOICE%"=="18" set KEY=ex2_iir_unstable
if "%CHOICE%"=="19" set KEY=coursework_m08
if "%CHOICE%"=="20" set KEY=coursework_m09
if "%CHOICE%"=="21" set KEY=ex1_cordic_stage
if "%CHOICE%"=="22" set KEY=ex2_cordic_2stage
if "%CHOICE%"=="23" set KEY=coursework_m10
if "%CHOICE%"=="24" set KEY=ex1_sync_2ff
if "%CHOICE%"=="25" set KEY=ex2_pulse_sync
if "%CHOICE%"=="26" set KEY=coursework_m11
if "%CHOICE%"=="27" set KEY=ex1_axis_source
if "%CHOICE%"=="28" set KEY=coursework_m12
if "%CHOICE%"=="29" set KEY=ex1_dds_sine
if "%CHOICE%"=="30" set KEY=ex2_lfsr4
if "%CHOICE%"=="31" set KEY=coursework_m13
if "%CHOICE%"=="32" set KEY=ex1_qpsk_mapper
if "%CHOICE%"=="33" set KEY=coursework_m14
if "%CHOICE%"=="34" set KEY=ex1_shared_mult
if "%CHOICE%"=="35" set KEY=ex2_step_sequencer
if "%CHOICE%"=="36" set KEY=coursework_m15
goto dispatch

:run
set KEY=%~1

:dispatch
if not defined KEY (
  echo   Not a valid choice.
  pause
  exit /b 1
)

if not exist ".sim_work" mkdir ".sim_work"
pushd ".sim_work"
echo.
echo   Running %KEY% ...
echo   -----------------------------------------------------------

if "%KEY%"=="ex2_mux4to1" (
  call xvhdl --2008 "..\modules\01-combinational-logic\examples\ex2_mux4to1.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\01-combinational-logic\examples\ex2_mux4to1_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical mux4to1_tb -s mux4to1_sim
  if errorlevel 1 goto failed
  call xsim mux4to1_sim -runall
  goto done
)
if "%KEY%"=="coursework_m01" (
  call xvhdl --2008 "..\modules\01-combinational-logic\coursework\coursework_skeleton.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\01-combinational-logic\coursework\coursework_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical ripple_adder4_tb -s ripple_sim
  if errorlevel 1 goto failed
  call xsim ripple_sim -runall
  goto done
)
if "%KEY%"=="ex2_counter4bit" (
  call xvhdl --2008 "..\modules\02-sequential-logic\examples\ex2_counter4bit.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\02-sequential-logic\examples\ex2_counter4bit_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical counter4bit_tb -s counter4bit_sim
  if errorlevel 1 goto failed
  call xsim counter4bit_sim -runall
  goto done
)
if "%KEY%"=="coursework_m02" (
  call xvhdl --2008 "..\modules\02-sequential-logic\coursework\coursework_skeleton.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\02-sequential-logic\coursework\coursework_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical universal_shift_reg4_tb -s shiftreg_sim
  if errorlevel 1 goto failed
  call xsim shiftreg_sim -runall
  goto done
)
if "%KEY%"=="ex2_mealy_101" (
  call xvhdl --2008 "..\modules\03-finite-state-machines\examples\ex2_mealy_101_detector.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\03-finite-state-machines\examples\ex2_mealy_101_detector_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical mealy_101_detector_tb -s mealy_sim
  if errorlevel 1 goto failed
  call xsim mealy_sim -runall
  goto done
)
if "%KEY%"=="coursework_m03" (
  call xvhdl --2008 "..\modules\03-finite-state-machines\coursework\coursework_skeleton.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\03-finite-state-machines\coursework\coursework_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical moore_101_detector_tb -s moore_sim
  if errorlevel 1 goto failed
  call xsim moore_sim -runall
  goto done
)
if "%KEY%"=="ex1_comparator_exhaustive" (
  call xvhdl --2008 "..\modules\04-testbenches-verification\examples\comparator2.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\04-testbenches-verification\examples\ex1_comparator2_exhaustive_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical comparator2_exhaustive_tb -s comp_exhaustive_sim
  if errorlevel 1 goto failed
  call xsim comp_exhaustive_sim -runall
  goto done
)
if "%KEY%"=="ex2_comparator_function" (
  call xvhdl --2008 "..\modules\04-testbenches-verification\examples\comparator2.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\04-testbenches-verification\examples\ex2_comparator2_function_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical comparator2_function_tb -s comp_function_sim
  if errorlevel 1 goto failed
  call xsim comp_function_sim -runall
  goto done
)
if "%KEY%"=="coursework_m04" (
  call xvhdl --2008 "..\modules\04-testbenches-verification\coursework\priority_encoder4.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\04-testbenches-verification\coursework\coursework_tb_skeleton.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical priority_encoder4_tb -s priority_enc_sim
  if errorlevel 1 goto failed
  call xsim priority_enc_sim -runall
  goto done
)
if "%KEY%"=="ex2_fixed_mult_round" (
  call xvhdl --2008 "..\modules\05-fixed-point\examples\ex2_fixed_mult_round.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\05-fixed-point\examples\ex2_fixed_mult_round_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical fixed_mult_round_tb -s mult_round_sim
  if errorlevel 1 goto failed
  call xsim mult_round_sim -runall
  goto done
)
if "%KEY%"=="coursework_m05" (
  call xvhdl --2008 "..\modules\05-fixed-point\coursework\coursework_skeleton.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\05-fixed-point\coursework\coursework_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical fixed_add_saturate_tb -s sat_add_sim
  if errorlevel 1 goto failed
  call xsim sat_add_sim -runall
  goto done
)
if "%KEY%"=="ex2_mac_pipelined" (
  call xvhdl --2008 "..\modules\06-mac-pipelining\examples\ex2_mac_unit_pipelined.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\06-mac-pipelining\examples\ex2_mac_unit_pipelined_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical mac_unit_pipelined_tb -s mac_pipe_sim
  if errorlevel 1 goto failed
  call xsim mac_pipe_sim -runall
  goto done
)
if "%KEY%"=="coursework_m06" (
  call xvhdl --2008 "..\modules\06-mac-pipelining\coursework\coursework_skeleton.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\06-mac-pipelining\coursework\coursework_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical mac_pipelined_valid_tb -s mac_valid_sim
  if errorlevel 1 goto failed
  call xsim mac_valid_sim -runall
  goto done
)
if "%KEY%"=="ex2_fir_generic" (
  call xvhdl --2008 "..\modules\07-fir-filters\examples\ex2_fir_generic.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\07-fir-filters\examples\ex2_fir_generic_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical fir_generic_tb -s fir_generic_sim
  if errorlevel 1 goto failed
  call xsim fir_generic_sim -runall
  goto done
)
if "%KEY%"=="ex2_iq_pulse_shape" (
  call xvhdl --2008 "..\modules\07-fir-filters\examples\ex2_fir_generic.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\14-qpsk-modulation\examples\ex2_iq_pulse_shape_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical iq_pulse_shape_tb -s iq_shape_sim
  if errorlevel 1 goto failed
  call xsim iq_shape_sim -runall
  goto done
)
if "%KEY%"=="coursework_m07" (
  call xvhdl --2008 "..\modules\07-fir-filters\coursework\coursework_skeleton.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\07-fir-filters\coursework\coursework_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical fir5_triangular_tb -s fir5_sim
  if errorlevel 1 goto failed
  call xsim fir5_sim -runall
  goto done
)
if "%KEY%"=="ex1_iir_leaky" (
  call xvhdl --2008 "..\modules\08-iir-filters\examples\ex1_iir_leaky_integrator.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\08-iir-filters\examples\ex1_iir_leaky_integrator_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical iir_leaky_integrator_tb -s leaky_sim
  if errorlevel 1 goto failed
  call xsim leaky_sim -runall
  goto done
)
if "%KEY%"=="ex2_iir_unstable" (
  call xvhdl --2008 "..\modules\08-iir-filters\examples\ex2_iir_unstable_accumulator.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\08-iir-filters\examples\ex2_iir_unstable_accumulator_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical iir_unstable_accumulator_tb -s unstable_sim
  if errorlevel 1 goto failed
  call xsim unstable_sim -runall
  goto done
)
if "%KEY%"=="coursework_m08" (
  call xvhdl --2008 "..\modules\08-iir-filters\coursework\coursework_skeleton.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\08-iir-filters\coursework\coursework_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical iir_accum_saturate_tb -s iir_sat_sim
  if errorlevel 1 goto failed
  call xsim iir_sat_sim -runall
  goto done
)
if "%KEY%"=="coursework_m09" (
  call xvhdl --2008 "..\modules\09-cic-filters\coursework\coursework_skeleton.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\09-cic-filters\coursework\coursework_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical cic_decimator_tb -s cic_sim
  if errorlevel 1 goto failed
  call xsim cic_sim -runall
  goto done
)
if "%KEY%"=="ex1_cordic_stage" (
  call xvhdl --2008 "..\modules\10-cordic-fft\examples\ex1_cordic_stage.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\10-cordic-fft\examples\ex1_cordic_stage_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical cordic_stage_tb -s cordic1_sim
  if errorlevel 1 goto failed
  call xsim cordic1_sim -runall
  goto done
)
if "%KEY%"=="ex2_cordic_2stage" (
  call xvhdl --2008 "..\modules\10-cordic-fft\examples\ex1_cordic_stage.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\10-cordic-fft\examples\ex2_cordic_2stage.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\10-cordic-fft\examples\ex2_cordic_2stage_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical cordic_2stage_tb -s cordic2_sim
  if errorlevel 1 goto failed
  call xsim cordic2_sim -runall
  goto done
)
if "%KEY%"=="coursework_m10" (
  call xvhdl --2008 "..\modules\10-cordic-fft\examples\ex1_cordic_stage.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\10-cordic-fft\coursework\coursework_skeleton.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\10-cordic-fft\coursework\coursework_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical cordic_3stage_tb -s cordic3_sim
  if errorlevel 1 goto failed
  call xsim cordic3_sim -runall
  goto done
)
if "%KEY%"=="ex1_sync_2ff" (
  call xvhdl --2008 "..\modules\11-clock-domain-crossing\examples\ex1_sync_2ff.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\11-clock-domain-crossing\examples\ex1_sync_2ff_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical sync_2ff_tb -s sync2ff_sim
  if errorlevel 1 goto failed
  call xsim sync2ff_sim -runall
  goto done
)
if "%KEY%"=="ex2_pulse_sync" (
  call xvhdl --2008 "..\modules\11-clock-domain-crossing\examples\ex2_pulse_sync.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\11-clock-domain-crossing\examples\ex2_pulse_sync_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical pulse_sync_tb -s pulsesync_sim
  if errorlevel 1 goto failed
  call xsim pulsesync_sim -runall
  goto done
)
if "%KEY%"=="coursework_m11" (
  call xvhdl --2008 "..\modules\11-clock-domain-crossing\examples\ex1_sync_2ff.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\11-clock-domain-crossing\coursework\coursework_skeleton.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\11-clock-domain-crossing\coursework\coursework_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical req_ack_handshake_tb -s reqack_sim
  if errorlevel 1 goto failed
  call xsim reqack_sim -runall
  goto done
)
if "%KEY%"=="ex1_axis_source" (
  call xvhdl --2008 "..\modules\12-axi4-stream\examples\ex1_axis_counter_source.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\12-axi4-stream\examples\ex1_axis_counter_source_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical axis_counter_source_tb -s axis_source_sim
  if errorlevel 1 goto failed
  call xsim axis_source_sim -runall
  goto done
)
if "%KEY%"=="coursework_m12" (
  call xvhdl --2008 "..\modules\12-axi4-stream\examples\ex1_axis_counter_source.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\12-axi4-stream\examples\ex2_axis_sink_accumulate.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\12-axi4-stream\coursework\coursework_skeleton.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\12-axi4-stream\coursework\coursework_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical axis_pipeline_coursework_tb -s axis_pipeline_sim
  if errorlevel 1 goto failed
  call xsim axis_pipeline_sim -runall
  goto done
)
if "%KEY%"=="ex1_dds_sine" (
  call xvhdl --2008 "..\modules\13-stimulus-generation\examples\ex1_dds_sine_gen.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\13-stimulus-generation\examples\ex1_dds_sine_gen_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical dds_sine_gen_tb -s dds_sim
  if errorlevel 1 goto failed
  call xsim dds_sim -runall
  goto done
)
if "%KEY%"=="ex2_lfsr4" (
  call xvhdl --2008 "..\modules\13-stimulus-generation\examples\ex2_lfsr4.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\13-stimulus-generation\examples\ex2_lfsr4_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical lfsr4_tb -s lfsr_sim
  if errorlevel 1 goto failed
  call xsim lfsr_sim -runall
  goto done
)
if "%KEY%"=="coursework_m13" (
  call xvhdl --2008 "..\modules\13-stimulus-generation\examples\ex1_dds_sine_gen.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\13-stimulus-generation\examples\ex2_lfsr4.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\13-stimulus-generation\coursework\coursework_skeleton.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\13-stimulus-generation\coursework\coursework_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical noisy_sine_gen_tb -s noisy_sine_sim
  if errorlevel 1 goto failed
  call xsim noisy_sine_sim -runall
  goto done
)
if "%KEY%"=="ex1_qpsk_mapper" (
  call xvhdl --2008 "..\modules\14-qpsk-modulation\examples\ex1_qpsk_symbol_mapper.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\14-qpsk-modulation\examples\ex1_qpsk_symbol_mapper_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical qpsk_symbol_mapper_tb -s qpsk_mapper_sim
  if errorlevel 1 goto failed
  call xsim qpsk_mapper_sim -runall
  goto done
)
if "%KEY%"=="coursework_m14" (
  call xvhdl --2008 "..\modules\14-qpsk-modulation\examples\ex1_qpsk_symbol_mapper.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\07-fir-filters\examples\ex2_fir_generic.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\14-qpsk-modulation\coursework\coursework_skeleton.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\14-qpsk-modulation\coursework\coursework_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical qpsk_baseband_tb -s qpsk_baseband_sim
  if errorlevel 1 goto failed
  call xsim qpsk_baseband_sim -runall
  goto done
)
if "%KEY%"=="ex1_shared_mult" (
  call xvhdl --2008 "..\modules\15-resource-shared-filter\examples\ex1_shared_multiplier.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\15-resource-shared-filter\examples\ex1_shared_multiplier_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical shared_multiplier_tb -s shared_mult_sim
  if errorlevel 1 goto failed
  call xsim shared_mult_sim -runall
  goto done
)
if "%KEY%"=="ex2_step_sequencer" (
  call xvhdl --2008 "..\modules\15-resource-shared-filter\examples\ex2_step_sequencer.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\15-resource-shared-filter\examples\ex2_step_sequencer_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical step_sequencer_tb -s sequencer_sim
  if errorlevel 1 goto failed
  call xsim sequencer_sim -runall
  goto done
)
if "%KEY%"=="coursework_m15" (
  call xvhdl --2008 "..\modules\15-resource-shared-filter\coursework\coursework_skeleton.vhd"
  if errorlevel 1 goto failed
  call xvhdl --2008 "..\modules\15-resource-shared-filter\coursework\coursework_tb.vhd"
  if errorlevel 1 goto failed
  call xelab --debug typical fsm_shared_mac_filter_tb -s shared_filter_sim
  if errorlevel 1 goto failed
  call xsim shared_filter_sim -runall
  goto done
)

echo   Unknown exercise key: %KEY%
popd
pause
exit /b 1

:failed
echo.
echo   -----------------------------------------------------------
echo   Compilation or elaboration FAILED - see the messages above.
popd
pause
exit /b 1

:done
echo.
echo   -----------------------------------------------------------
echo   Finished. Read the transcript above for PASS/FAIL lines.
popd
pause
