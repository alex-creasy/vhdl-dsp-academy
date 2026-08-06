# ============================================================
# run_sim.tcl — generic headless simulation driver for Vivado's
# built-in simulator (xsim), used via the command-line tools
# xvhdl / xelab / xsim rather than the Vivado GUI.
#
# This is a TEMPLATE. For each exercise, Claude Code will normally
# generate a small shell/batch wrapper that calls these three steps
# with the right file list and top-level entity name — you shouldn't
# need to hand-edit this file directly. It's included so you can see
# exactly what's happening under the hood, and so you can run it
# yourself if you'd rather not use Claude Code for a given session.
#
# USAGE (from a shell, with Vivado's bin directory on PATH):
#
#   xvhdl --2008 <file1.vhd> <file2.vhd> ... <testbench.vhd>
#   xelab --debug typical <testbench_entity_name> -s sim_snapshot
#   xsim sim_snapshot -runall
#
# Example, for the Module 1 coursework:
#
#   xvhdl --2008 modules/01-combinational-logic/coursework/coursework_skeleton.vhd
#   xvhdl --2008 modules/01-combinational-logic/coursework/coursework_tb.vhd
#   xelab --debug typical ripple_adder4_tb -s ripple_adder4_sim
#   xsim ripple_adder4_sim -runall
#
# xsim prints every `report` statement from the testbench straight to
# the terminal, including the PASS/FAIL lines and the final summary —
# read that transcript, you don't need to open any GUI for this.
#
# If you DO want to inspect signals visually (recommended once a
# testbench fails and you need to see *why*), add -gui to the xsim
# line instead of -runall, which opens Vivado's waveform viewer
# against the same compiled snapshot.
#
#   xsim ripple_adder4_sim -gui
#
# ============================================================

# --- Below: a TCL version of the same flow, runnable as
#     `vivado -mode batch -source common/run_sim.tcl -tclargs <top_entity> <file1.vhd> <file2.vhd> ...`

if { $argc < 2 } {
    puts "Usage: vivado -mode batch -source run_sim.tcl -tclargs <top_entity> <file1.vhd> [file2.vhd ...]"
    exit 1
}

set top_entity [lindex $argv 0]
set src_files  [lrange $argv 1 end]

foreach f $src_files {
    exec xvhdl --2008 $f
}

exec xelab --debug typical $top_entity -s sim_snapshot
exec xsim sim_snapshot -runall
