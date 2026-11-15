/* ============================================================
   Module 27 — GPIO Interfacing

   Generated from the legacy app.js by tools/migrate_module.py,
   then verified against the original by tools/verify_migration.py.
   Safe to hand-edit from here on; re-running the converter would
   overwrite it.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M27: ModuleInput = {
  id: "m27",
  index: 27,
  group: "EMBEDDED INTERFACES",
  title: "GPIO Interfacing",
  tagline: "The interface every embedded project touches first — and the one that quietly needs Module 22's synchronizer every single time.",

  theory: [
    { kind: "heading", level: 2, text: "27.1 — What a GPIO pin actually is" },
    { kind: "prose", html: `<p>A <strong>GPIO</strong> (General-Purpose I/O) pin is a physical FPGA/microcontroller pin that software or RTL
    can configure, per-pin, as either an <strong>output</strong> (the chip drives it) or an <strong>input</strong>
    (something external drives it, and the chip reads it back). Three pieces make this work: a <strong>direction
    register</strong> choosing output-or-input per pin, a <strong>data-out register</strong> holding what to drive
    when configured as output, and — for inputs — a way to read the physical pin's actual level back into the
    design.</p>` },
    { kind: "heading", level: 2, text: "27.2 — The tri-state trick, and why it needs a resolved type" },
    { kind: "prose", html: `<p>A single physical wire can't be driven by two different sources at once without contention — so an output
    that's currently configured as an input must actively stop driving, not just "drive whatever." VHDL's answer is
    the <code>'Z'</code> (high-impedance) value:</p>` },
    {
      kind: "code",
      name: "tristate.vhd",
      lang: "vhdl",
      source: `pin(i) <= data_out(i) when dir(i) = '1' else 'Z';`,
    },
    { kind: "prose", html: `<p>This only works because <code>std_logic</code> is a <strong>resolved</strong> type — VHDL knows how to
    combine a <code>'Z'</code> from one driver with a real driven value from somewhere else into one sensible
    result. That resolution function is exactly what makes a shared, bidirectional <code>inout</code> port possible
    at all; an unresolved type could never support more than one driver.</p>` },
    {
      kind: "viz",
      viz: "debounceFilter",
      config: {},
      title: "INTERACTIVE — CLICK TO BOUNCE, WATCH THE FILTER RESYNC",
      caption: "Click the noisy button rapidly (simulating mechanical bounce). The stability counter resets on every change; only once it's held steady long enough does clean_out actually move.",
    },
    { kind: "heading", level: 2, text: "27.3 — Every GPIO input needs Module 22's synchronizer" },
    { kind: "prose", html: `<p>Whatever is physically connected to an input pin — a button, a sensor, another chip — has no relationship to
    this design's clock whatsoever. That is <em>exactly</em> the clock-domain-crossing problem Module 22 covered,
    and the fix is identical: every raw input pin goes through a <strong>double-flop synchronizer</strong> before
    anything downstream is allowed to look at it. This isn't a special GPIO-specific technique — it's Module 22's
    lesson, applied to the single most common place it actually shows up in a real design.</p>` },
    {
      kind: "callout",
      tone: "foundation",
      label: "FOUNDATIONS: WHY A DIGITAL PIN NEEDS \"DEBOUNCING\" AT ALL",
      html: `A mechanical switch or button doesn't transition cleanly the instant you press it — physically, the metal
      contacts bounce apart and together several times over a few milliseconds before settling. Electrically, that
      bounce looks exactly like several extremely fast button presses in a row. An edge-triggered design (Section
      17.4) reacting to every one of those bounces would count one physical press as several — a real, common bug
      the first time anyone wires a button to an FPGA. Debouncing (Example 2) is simply "wait until it's stopped
      moving before believing it," implemented as a stability counter that resets on every change.`,
    },
    { kind: "heading", level: 2, text: "27.4 — Debouncing: waiting for stability, not for time to pass" },
    { kind: "prose", html: `<p>The debounce filter tracks how many consecutive cycles the input has held the <em>same</em> value. Any
    change resets that count to zero; only once the count reaches a threshold does the filtered output actually
    move. Bounces simply keep restarting the count — they never get the chance to accumulate enough stable cycles
    to matter.</p>` },
    {
      kind: "code",
      name: "debounce_filter.vhd (core)",
      lang: "vhdl",
      source: `if noisy_in /= last_sample then
    counter <= 0;                  -- changed — restart the stability count
elsif counter < DEBOUNCE_CYCLES - 1 then
    counter <= counter + 1;        -- still stable, keep counting
else
    clean_reg <= noisy_in;          -- stable for long enough — accept it
end if;
last_sample <= noisy_in;`,
    },
    { kind: "heading", level: 2, text: "27.5 — Reacting to an edge, not a level" },
    { kind: "prose", html: `<p>A "press to toggle" button (the pattern this module's coursework builds) shouldn't react to the debounced
    <em>level</em> — it should react to the debounced <em>rising edge</em>, exactly once per physical press. That
    needs one more register remembering last cycle's clean value, so the current cycle can compare against it:</p>` },
    {
      kind: "code",
      name: "edge_detect.vhd",
      lang: "vhdl",
      source: `if clean_button = '1' and prev_clean = '0' then   -- a genuine 0->1 transition
    led_reg <= not led_reg;
end if;
prev_clean <= clean_button;                          -- always update, for next cycle's comparison`,
    },
    { kind: "prose", html: `<p>Miss the <code>prev_clean</code> update, or get the comparison backwards, and a held-down button either
    never toggles or toggles every single cycle it's held — a good design to trace through by hand once, since the
    same edge-detection shape reappears constantly in real RTL.</p>` },
    {
      kind: "callout",
      tone: "stretch",
      label: "GOING FURTHER — REAL DEBOUNCE TIMESCALES, AND WHY THIS MATTERS FOR BUTTONS SPECIFICALLY",
      html: `Real mechanical bounce typically settles within 1–20 ms, depending on the switch. At a 100 MHz clock, that's
      roughly 100,000–2,000,000 cycles — <code>DEBOUNCE_CYCLES</code> would be set accordingly, nowhere near this
      module's teaching value of 4. Sensors and other chip-to-chip GPIO connections generally don't need debouncing
      at all (an electrical signal from another IC doesn't "bounce" the way a mechanical switch does) — debouncing
      is specifically a human-interface concern, for buttons and switches a person physically operates.`,
    },
    { kind: "heading", level: 2, text: "27.6 — What this module doesn't cover" },
    { kind: "prose", html: `<p>Real GPIO controllers add per-pin <strong>interrupt</strong> generation (flagging a CPU the instant a pin
    changes, rather than requiring it to poll), <strong>pull-up/pull-down</strong> configuration (weak internal
    resistors defining an input's default level when nothing external is driving it), and often a memory-mapped
    register interface so software can configure direction and read/write data without custom RTL at all. This
    module's examples cover the RTL fundamentals underneath all of that.</p>` },
    {
      kind: "callout",
      tone: "stretch",
      label: "GOING FURTHER — GPIO ON A ZYNQ ULTRASCALE+ DEVICE SPECIFICALLY",
      html: `On the Zynq UltraScale+ this course targets, "GPIO" usually means the PS (Processing System) GPIO
      peripheral, configured and driven largely by software running on the ARM cores, or the PL (Programmable
      Logic) side's <code>axi_gpio</code> IP core, which wraps essentially this exact direction/data-out/
      synchronized-data-in structure behind an AXI4-Lite register interface (a simpler, address-based cousin of
      Module 23's AXI4-Stream). Recognizing that <code>axi_gpio</code>'s internals are just this module's structure,
      dressed up with a register map, is genuinely useful the first time you open its datasheet.`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "The tri-state testbench trap, and it caught this course",
      html: `<p>In VHDL, a process that assigns a signal <em>anywhere</em> drives it <em>everywhere</em> \u2014 for
      the whole simulation, from time zero, not just at the moment the assignment runs.</p>
      <p>That is fatal on a resolved bus. A testbench that drives <code>pin</code> during an input test also holds
      a driver on it during an output test, and until its first assignment executes that driver sits at its
      default value of <code>'U'</code>. <code>'U'</code> dominates <code>std_logic</code> resolution, so the pin
      reads <code>'U'</code> while the DUT is confidently driving <code>'1'</code> and <code>'0'</code> onto
      it.</p>
      <p>This module's own worked example had exactly that bug, undetected, from the day it was written. It
      reported a broken DUT. The DUT was fine; the testbench was holding the bus at <code>'U'</code>.</p>
      <p style="margin-bottom:0">Two ways to avoid it, and the second is better. Initialise the signal to
      <code>'Z'</code> so the driver starts released \u2014 or, as Module 29's I2C testbenches do, keep the
      testbench's contribution in a <em>separate</em> signal defaulting to <code>'Z'</code> and tie it to the bus
      with a concurrent assignment. The second makes "who is driving what" visible in the declarations rather
      than buried in process order.</p>`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — GPIO Port (direction, tri-state, synchronizer)" },
    { kind: "prose", html: `<p>A generic-width GPIO port: per-bit direction control, tri-state output driving, and a double-flop
    synchronizer on every input read-back.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/27-gpio-interfacing/examples/ex1_gpio_port.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex1_gpio_port.vhd (core)",
      lang: "vhdl",
      source: `gen_tristate: for i in 0 to WIDTH-1 generate
    pin(i) <= data_out(i) when dir(i) = '1' else 'Z';
end generate gen_tristate;

-- Module 22's double-flop synchronizer, applied to every GPIO input:
sync1 <= pin;    -- stage 1: may be metastable if pin just changed
sync2 <= sync1;  -- stage 2: settled, safe to use`,
    },
    { kind: "run", exercise: "ex1_gpio_port", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "HOW THE TESTBENCH VERIFIES THIS",
      html: `Two independent checks: with every pin an output, the physical pin follows <code>data_out</code> immediately
      (a plain concurrent assignment, no clock involved); with every pin an input, the testbench drives the pin
      directly and confirms <code>data_in_sync</code> reflects it exactly 2 clock edges later — the synchronizer's
      known latency.`,
    },
    { kind: "heading", level: 2, text: "Example 2 — Debounce Filter" },
    { kind: "prose", html: `<p>Filters a "bouncy" input down to a clean, stable signal by requiring a value to hold steady for
    <code>DEBOUNCE_CYCLES</code> consecutive cycles before accepting it.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/27-gpio-interfacing/examples/ex2_debounce.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex2_debounce.vhd (core)",
      lang: "vhdl",
      source: `if noisy_in /= last_sample then
    counter <= 0;
elsif counter < DEBOUNCE_CYCLES - 1 then
    counter <= counter + 1;
else
    clean_reg <= noisy_in;
end if;`,
    },
    { kind: "run", exercise: "ex2_debounce", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "HOW THE TESTBENCH VERIFIES THIS",
      html: `It feeds a hand/Python-verified bouncy sequence (several 0/1 toggles before settling high) and checks
      <code>clean_out</code> against the exact expected trace, cycle by cycle — it must stay low until the input
      has been stable for 4 full cycles, then hold high with no further chatter.`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH — TRY THIS YOURSELF",
      html: `Lower <code>DEBOUNCE_CYCLES</code> to 2 and re-run Example 2's testbench unmodified. Trace by hand which
      specific bounce in the sequence would now falsely register as "stable" that didn't before — a concrete way to
      see that this generic is a genuine correctness/responsiveness trade-off, not an arbitrary tuning knob.`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — Debounced Button Toggles an LED" },
    { kind: "prose", html: `<p><strong>Target time: ~25 minutes.</strong> Example 2's debounce filter is already instantiated for you —
    your job is the genuinely new piece: detecting the debounced signal's rising <em>edge</em> and toggling an
    output register exactly once per clean press.</p>` },
    { kind: "heading", level: 2, text: "Spec" },
    { kind: "prose", html: `<ol>
      <li>Declare <code>prev_clean</code> and <code>led_reg</code> signals (both std_logic, default '0').</li>
      <li>In a clocked process: on reset, clear both to '0'.</li>
      <li>Otherwise: if <code>clean_button='1' and prev_clean='0'</code> (a genuine rising edge), toggle
      <code>led_reg</code>.</li>
      <li>Always update <code>prev_clean <= clean_button</code>, every cycle, so the next comparison has something
      to check against.</li>
      <li><code>led_out <= led_reg</code>.</li>
    </ol>` },
    {
      kind: "callout",
      tone: "note",
      label: "WHAT SHOULD HAPPEN",
      html: `Every clean button press flips the LED exactly once — no matter how many times the raw, bouncy input
      actually toggled getting there, and regardless of how long the button is then held.`,
    },
    {
      kind: "fileRef",
      files: [
        { path: "modules/27-gpio-interfacing/coursework/coursework_skeleton.vhd", note: "Skeleton to edit" },
        { path: "modules/27-gpio-interfacing/coursework/coursework_tb.vhd", note: "Self-checking testbench (don't edit)" },
        { path: "modules/27-gpio-interfacing/examples/ex2_debounce.vhd", note: "Also needed: (the debounce_filter component)" },
      ],
    },
    {
      kind: "code",
      file: "modules/27-gpio-interfacing/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m27", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "signals", label: "prev_clean and led_reg declared" },
        { id: "reset", label: "reset clears both to '0'" },
        { id: "edge", label: "toggles led_reg only on a genuine 0->1 edge of clean_button" },
        { id: "update", label: "prev_clean updates every cycle, unconditionally" },
      ],
    },
    {
      kind: "solution",
      files: [
        "modules/27-gpio-interfacing/solutions/coursework_solution.vhd",
      ],
      html: `<p>Reference solution on disk at: — try it yourself first.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH GOAL — OPTIONAL",
      html: `Extend your toggle logic into a 2-bit counter instead of a single toggle bit (cycling 00 → 01 → 10 → 11 → 00
      on each clean press instead of just flipping one bit) — a "press to cycle through 4 modes" pattern, common on
      real hardware (think a device with a single mode button cycling through display modes). The edge-detection
      half of your logic doesn't need to change at all; only what happens on a detected edge does.`,
    },
  ],

  quiz: [
    {
      q: "What makes the tri-state trick `pin(i) <= data_out(i) when dir(i)='1' else 'Z';` actually work?",
      options: [
        "std_logic is a RESOLVED type — VHDL knows how to combine a 'Z' from one driver with a real value from another into one sensible result",
        "'Z' is treated as a logic '0' by everything downstream, so the pin reads as low whenever this design is not actively driving it high",
        "A std_logic_vector defaults any element it is not currently assigning to 'Z', which is what leaves the pin free for another driver",
        "It works in a testbench only: a synthesiser cannot infer a bidirectional buffer from a conditional assignment and needs an explicit primitive",
      ],
      correct: 0,
      explain:
        "std_logic is a resolved type: when several drivers drive one signal, a resolution function combines their values, and 'Z' (high impedance) loses to any '0' or '1'. So when dir is 0 this design drives 'Z' and whatever drives the pin from outside sets its value. Synthesis maps the same pattern onto the I/O pin's tri-state buffer (IOBUF), so it works on hardware, not only in simulation; 'Z' is not the same as '0'.",
    },
    {
      q: "Why does every GPIO input need a double-flop synchronizer, per this module's theory?",
      options: [
        "Whatever drives an input pin has no relationship to this design's clock — Module 22's crossing problem, at the commonest place it turns up in practice",
        "Because the vendor's design rules require it for any pin declared as an input, whether or not the source is related to the internal clock",
        "It is only needed for inputs that change quickly; a pin driven by something slow, like a mechanical switch, can be sampled directly",
        "Because an input pin's rise time is slower than an internal net's, so the first flop is needed to square the edge before the logic sees it",
      ],
      correct: 0,
      explain:
        "An input pin is driven by something outside the design, a switch, another chip or a cable, with no relationship to this design's clock. The pin can change at any instant, including within a flip-flop's setup and hold window, so the first flop can go metastable; it is the clock domain crossing of Module 22, in its commonest form. A slow source such as a switch is no exception: it is the edge's timing, not its speed, that matters.",
    },
    {
      q: "In the debounce filter, what causes the stability counter to reset to 0?",
      options: [
        "A fixed timer running alongside it, which clears the count at a regular interval whatever the input happens to be doing at the time",
        "The board's reset button, which is the only thing that clears it: within a press the counter runs monotonically to its limit",
        "Nothing does: the counter is free-running once started, and the filter decides by comparing its value against a threshold",
        "The input differing from what was seen last cycle (`noisy_in /= last_sample`) — any change at all restarts the count from scratch",
      ],
      correct: 3,
      explain:
        "The counter measures how long the input has stayed the same. Each cycle, if `noisy_in` differs from `last_sample`, the input has just changed, so the count is reset to zero and timing starts again; only when it reaches its limit without a change is the input accepted as stable. That is what makes bounce, many rapid changes, reset the counter repeatedly. A fixed timer would accept a bouncing input at whatever moment it happened to expire.",
    },
    {
      q: "Why does a 'press to toggle' button need to detect an EDGE rather than just react to the debounced LEVEL?",
      options: [
        "A level cannot be read inside a clocked process in VHDL, so a level-sensitive design has to be written with a latch instead",
        "Reacting to the level would toggle on every cycle the button is held down, rather than exactly once per physical press",
        "There is no real difference: after debouncing, the level is stable for long enough that either formulation produces one toggle per press",
        "Edge detection is required by VHDL-2008 for any sequential logic driven from an external pin rather than from an internal register",
      ],
      correct: 1,
      explain:
        "The debounced level stays at 1 for as long as the button is held, which is millions of clock cycles, so logic that toggles whenever the level is 1 would toggle on every one of those cycles. Detecting the rising edge, the single cycle where the clean signal is 1 now and was 0 last cycle, gives exactly one event per press. Debouncing removes the bounce, not the length of the press; levels are fine to read in a clocked process.",
    },
    {
      q: "What does `prev_clean <= clean_button;` (updated every cycle, unconditionally) actually provide?",
      options: [
        "Nothing functional: it is a style convention that documents the previous state for anyone reading the waveform, and could be removed",
        "The reset for the debounce counter, since comparing the current and previous values is what tells the filter the input has changed",
        "The signal that actually drives the physical output pin, the unconditional assignment being what keeps the pin glitch-free between presses",
        "A one-cycle-old copy of the clean signal, so the next cycle's edge check (`clean='1' and prev_clean='0'`) has something valid to compare against",
      ],
      correct: 3,
      explain:
        "Because prev_clean is a signal updated every clock, it always holds clean_button as it was on the previous cycle. The edge detector compares the two: `clean_button = '1' and prev_clean = '0'` is true for exactly the one cycle after the clean signal rises. If prev_clean were only updated sometimes, it could be stale and give false edges or miss real ones. It feeds the edge detector, not the counter or the output pin.",
    },
    {
      q: "(Stretch) This module's DEBOUNCE_CYCLES teaching value is 4. Why would a real design targeting a mechanical switch use a much larger value (e.g. 1-2 million, at 100MHz)?",
      options: [
        "VHDL requires a generic used as a debounce limit to be at least one million, so that the value cannot be mistaken for a number of milliseconds",
        "A larger counter uses fewer FPGA resources, because a wide counter maps into a carry chain whereas a narrow one is built from scattered LUTs",
        "Larger values are simply better with no cost attached, so a real design picks whatever the counter width comfortably allows",
        "Real bounce settles over 1-20 ms, which is 100,000 to 2,000,000 cycles at 100 MHz — the value of 4 is chosen to keep a testbench short and traceable",
      ],
      correct: 3,
      explain:
        "A mechanical switch's contacts bounce for something like 1 to 20 ms before settling, and at 100 MHz that is 100,000 to 2,000,000 clock cycles, so the stability counter must run that long to accept a stable level. With a limit of 4, a testbench can show the filter working in a few dozen cycles; on real hardware it would pass most of the bounce through. A larger value does cost something: a wider counter and a longer response.",
    },
    {
      q: "Your testbench drives a tri-state `pin` during an input test. The output test then fails with the pin reading 'U'. Why?",
      options: [
        "The DUT's tri-state assignment is wrong: a conditional assignment leaves the pin undriven rather than at 'Z' when the direction bit is low",
        "'U' is what std_logic shows for a signal that was never declared in the architecture, so the pin name in the testbench does not match the port",
        "The input synchroniser has not settled, so the pin is still showing its power-up value two clocks after the output test began driving it",
        "A process that assigns a signal anywhere drives it everywhere from time zero, so the testbench holds a driver on the pin throughout, and 'U' dominates resolution",
      ],
      correct: 3,
      explain:
        "This module's own example had exactly this bug from the day it was written. Initialise the signal to 'Z', or keep the testbench's contribution in a separate 'Z'-defaulted signal as M29's I2C testbenches do.",
    },
  ],
};

export default M27;
