# ============================================================
# new_vivado_project.tcl — scaffolds a Vivado project for one exercise
# in this course, so you don't have to repeat File > New Project and
# manually add sources every single module.
#
# USAGE (run from a terminal with Vivado's bin directory on PATH,
# with this repo's root folder as the current directory):
#
#   vivado -mode batch -source tools/new_vivado_project.tcl -tclargs <module_num> [target]
#
#   <module_num>  : 1-15 (or "01".."15")
#   [target]      : "coursework" (default) | "ex1" | "ex2" | "ex3" ...
#
# Examples:
#   vivado -mode batch -source tools/new_vivado_project.tcl -tclargs 7
#       -> Module 7 coursework: skeleton + its testbench
#   vivado -mode batch -source tools/new_vivado_project.tcl -tclargs 07 ex2
#       -> Module 7's Example 2 + its testbench
#   vivado -mode batch -source tools/new_vivado_project.tcl -tclargs 14
#       -> Module 14 coursework, automatically pulling in its two documented
#          cross-file dependencies (its own Example 1, plus Module 7's
#          Example 2 FIR generic) — see COURSEWORK_EXTRA_DEPS below,
#          compiled directly from what each module's own "file-ref" box
#          in the app says it needs.
#
# The project is created at vivado_projects/mNN_<target>/ inside this
# folder (created if it doesn't exist yet). Part defaults to a generic
# Zynq UltraScale+ part (xczu3eg-sbva484-1-e) — fine for simulation-only
# use, matching this course's scope; change PART_NAME below if you want
# to match a specific board you actually have.
#
# WHAT THIS SCRIPT DELIBERATELY DOES NOT DO: it does not force which
# testbench is the simulation top. Vivado usually guesses correctly when
# there's one obvious candidate; if it guesses wrong, right-click the
# correct testbench under the sim_1 sources tree and choose "Set as Top"
# (the same manual step the README's Option A workflow already describes)
# before running Run Behavioral Simulation.
#
# A NOTE ON VERIFICATION: this script was written carefully against
# Vivado's documented Tcl API (create_project / add_files / get_filesets /
# set_property file_type / update_compile_order are all standard, stable
# commands), but it has NOT been run against a real Vivado install — this
# environment doesn't have Vivado available to test against. Treat the
# first run per module as a trial, and if something doesn't behave as
# described above, that's useful to know about.
# ============================================================

set PART_NAME "xczu3eg-sbva484-1-e"

if { $argc < 1 } {
    puts "Usage: vivado -mode batch -source tools/new_vivado_project.tcl -tclargs <module_num> \[target\]"
    puts {  target defaults to "coursework"; or use "ex1", "ex2", etc.}
    exit 1
}

set mod_num_raw [lindex $argv 0]
if { $argc >= 2 } {
    set target [lindex $argv 1]
} else {
    set target "coursework"
}

# normalize module number to 2 digits ("7" or "07" -> "07")
set trimmed [string trimleft $mod_num_raw "0"]
if { $trimmed == "" } { set trimmed "0" }
set mod_num [format "%02d" $trimmed]

# repo root = the parent of this script's own folder (tools/)
set this_script [file normalize [info script]]
set root [file dirname [file dirname $this_script]]

set modules_dir [file join $root "modules"]
set mod_glob [glob -nocomplain -directory $modules_dir "${mod_num}-*"]
if { [llength $mod_glob] == 0 } {
    puts "ERROR: no folder found matching modules/${mod_num}-* under $modules_dir"
    puts "Check the module number and that you're running this from the repo root."
    exit 1
}
set mod_dir [lindex $mod_glob 0]
set mod_name [file tail $mod_dir]
puts "Module folder: $mod_name"
puts "Target: $target"

# Cross-module / cross-example coursework dependencies, as documented by each
# module's own "Also needed" file-ref box in app.js. Only modules with a real
# extra dependency appear here — everything else needs just its own skeleton + tb.
array set COURSEWORK_EXTRA_DEPS {
    10 {examples/ex1_cordic_stage.vhd}
    11 {examples/ex1_sync_2ff.vhd}
    12 {examples/ex1_axis_counter_source.vhd examples/ex2_axis_sink_accumulate.vhd}
    13 {examples/ex1_dds_sine_gen.vhd examples/ex2_lfsr4.vhd}
    14 {examples/ex1_qpsk_symbol_mapper.vhd ../07-fir-filters/examples/ex2_fir_generic.vhd}
}

set design_sources {}
set sim_sources {}

if { $target == "coursework" } {
    set skeleton [file join $mod_dir "coursework/coursework_skeleton.vhd"]
    set tb       [file join $mod_dir "coursework/coursework_tb.vhd"]
    if { ![file exists $skeleton] } { puts "ERROR: $skeleton not found"; exit 1 }
    if { ![file exists $tb] }       { puts "ERROR: $tb not found"; exit 1 }
    lappend design_sources $skeleton
    lappend sim_sources $tb
    if { [info exists COURSEWORK_EXTRA_DEPS($mod_num)] } {
        foreach relpath $COURSEWORK_EXTRA_DEPS($mod_num) {
            lappend design_sources [file normalize [file join $mod_dir $relpath]]
        }
    }
} else {
    # target is "exN" — pull in every file under examples/ starting with that prefix
    set examples_dir [file join $mod_dir "examples"]
    set matches [glob -nocomplain -directory $examples_dir "${target}_*"]
    if { [llength $matches] == 0 } {
        puts "ERROR: no files found matching modules/$mod_name/examples/${target}_*"
        exit 1
    }
    foreach f $matches {
        if { [string match "*_tb.vhd" $f] } {
            lappend sim_sources $f
        } else {
            lappend design_sources $f
        }
    }
    if { [llength $sim_sources] == 0 } {
        puts "NOTE: $target has no standalone testbench in this module (this is expected for a"
        puts "couple of modules, e.g. Module 12's Example 2, which is only tested as part of its"
        puts "coursework). You'll need to pair this with something else to actually simulate it."
    }
}

puts "\nDesign sources:"
foreach f $design_sources { puts "  $f" }
puts "Simulation sources:"
foreach f $sim_sources { puts "  $f" }
puts ""

set proj_name "m${mod_num}_${target}"
set projects_root [file join $root "vivado_projects"]
file mkdir $projects_root
set proj_dir [file join $projects_root $proj_name]

create_project -force $proj_name $proj_dir -part $PART_NAME

if { [llength $design_sources] > 0 } {
    add_files -norecurse -fileset [get_filesets sources_1] $design_sources
    set_property file_type {VHDL 2008} [get_files -of_objects [get_filesets sources_1]]
}
if { [llength $sim_sources] > 0 } {
    add_files -norecurse -fileset [get_filesets sim_1] $sim_sources
    set_property file_type {VHDL 2008} [get_files -of_objects [get_filesets sim_1]]
}

update_compile_order -fileset sources_1
if { [llength $sim_sources] > 0 } { update_compile_order -fileset sim_1 }

puts "Project created at: $proj_dir"
puts "Open it in the Vivado GUI (File > Open Project), confirm the sim_1 top is the"
puts "testbench you expect (right-click it under Sources > Set as Top if not), then"
puts "Flow Navigator > Run Simulation > Run Behavioral Simulation."
