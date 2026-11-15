/* ============================================================
   Module 30 — PWM Generation

   Generated from the legacy app.js by tools/migrate_module.py,
   then verified against the original by tools/verify_migration.py.
   Safe to hand-edit from here on; re-running the converter would
   overwrite it.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M30: ModuleInput = {
  id: "m30",
  index: 30,
  group: "EMBEDDED INTERFACES",
  title: "PWM Generation",
  tagline: "A counter and a comparator you've already built, doing something genuinely useful — plus one real trade-off and one real timing hazard.",

  theory: [
    { kind: "heading", level: 2, text: "30.1 — What PWM is" },
    { kind: "prose", html: `<p><strong>PWM</strong> (Pulse-Width Modulation) is a fixed-frequency square wave whose <strong>duty
    cycle</strong> — the fraction of each period spent high — encodes an analog-like value in a purely digital
    signal. Average an LED's brightness over time, or a motor's speed, or (after a low-pass filter) recover an
    actual analog voltage, and what matters isn't any single edge — it's that average, set entirely by the duty
    cycle.</p>` },
    { kind: "heading", level: 2, text: "30.2 — The core structure: a counter and a comparator" },
    { kind: "prose", html: `<p>A free-running counter (Module 4) counts <code>0</code> to <code>PERIOD-1</code> and wraps; the output is
    high whenever the counter is below <code>DUTY</code> (Module 3's comparator), low otherwise:</p>` },
    {
      kind: "code",
      name: "pwm_basic.vhd (core)",
      lang: "vhdl",
      source: `pwm_out <= '1' when counter < DUTY else '0';`,
    },
    { kind: "prose", html: `<p>That's the entire mechanism. Everything else in this module is about making <code>DUTY</code> safely
    changeable while the counter keeps running.</p>` },
    {
      kind: "viz",
      viz: "pwmDutyCycle",
      config: {},
      title: "INTERACTIVE — DRAG DUTY AND PERIOD, WATCH THE AVERAGE MOVE",
      caption: "The waveform is the actual PWM output; the bar below it is the resulting average value — exactly what a motor or an LED (or a low-pass filter) would actually respond to.",
    },
    { kind: "heading", level: 2, text: "30.3 — Frequency vs. resolution: a genuine trade-off" },
    { kind: "prose", html: `<p>PWM frequency = <code>CLK_FREQ_HZ / PERIOD</code>; the number of distinct duty steps available (the
    <strong>resolution</strong>) is exactly <code>PERIOD</code>. At a fixed clock frequency, raising the PWM
    frequency (to push it above the range of human hearing, say, or reduce visible LED flicker) means lowering
    <code>PERIOD</code> — which directly lowers how many distinct duty levels are available. This isn't a
    workaround-able implementation detail; it's an actual trade-off you'll hit in real designs.</p>` },
    {
      kind: "callout",
      tone: "foundation",
      label: "FOUNDATIONS: WHY THIS TRADE-OFF IS REAL, WITH NUMBERS",
      html: `At a 100 MHz clock, <code>PERIOD=1000</code> gives a 100 kHz PWM frequency with 1000 distinct duty
      levels (fine control). Push the frequency up to 1 MHz (<code>PERIOD=100</code>) and you're down to 100 duty
      levels — coarser control, in exchange for a PWM frequency comfortably above audible range for a motor
      driver, or fast enough that an LED's flicker becomes imperceptible. Neither choice is "wrong" — it depends
      entirely on what the PWM output is actually driving.`,
    },
    { kind: "heading", level: 2, text: "30.4 — The timing hazard: changing duty while the counter is running" },
    { kind: "prose", html: `<p>If a "change the duty cycle" request updates the comparator's value the instant it arrives — mid-period,
    while the counter is already partway through comparing against the OLD value — the current period ends up part
    old-duty, part new-duty: a <strong>runt pulse</strong>, neither the old value nor the new one. This is a
    genuinely real hazard, not a hypothetical: any design where duty updates asynchronously to the counter's own
    period boundary will hit it.</p>` },
    { kind: "heading", level: 2, text: "30.5 — The fix: double-buffering, applied to a value instead of a bit" },
    { kind: "prose", html: `<p>The fix is exactly the same shape of idea as Module 27's GPIO synchronizer or Module 28's SPI mode-matching —
    control precisely <em>when</em> a value is allowed to take effect. Here: latch a new duty value into the
    register the counter actually compares against <strong>only at the counter's own wraparound</strong>:</p>` },
    {
      kind: "code",
      name: "pwm_glitchless.vhd (core)",
      lang: "vhdl",
      source: `elsif counter = PERIOD - 1 then
    counter  <= 0;
    duty_reg <= to_integer(unsigned(new_duty));  -- latched exactly at wraparound
else
    counter <= counter + 1;
    -- duty_reg intentionally NOT touched here — holds steady all period`,
    },
    { kind: "prose", html: `<p>A change arriving mid-period simply finishes out the current period completely unaffected, and only takes
    effect starting the next one — no runt pulse, ever, regardless of exactly when within a period the new value
    happened to arrive.</p>` },
    {
      kind: "callout",
      tone: "stretch",
      label: "GOING FURTHER — \"DOUBLE-BUFFERING\" AS A GENERAL PATTERN",
      html: `This module's <code>duty_reg</code> (the value actively used) versus <code>new_duty</code> (the value waiting
      to take effect) is the same double-buffering idea that shows up constantly in real hardware: video frame
      buffers (don't display a frame that's still being drawn), configuration registers with a "commit" pulse, and
      Module 27's GPIO synchronizer are all the same underlying principle — separate "what's in effect now" from
      "what's been requested," and control precisely when the handoff happens.`,
    },
    { kind: "heading", level: 2, text: "30.6 — What this module doesn't cover" },
    { kind: "prose", html: `<p>Real PWM peripherals commonly add <strong>dead-time insertion</strong> (a small gap between complementary
    outputs driving a half-bridge, so both switches are never on simultaneously — critical for motor drivers and
    power supplies), <strong>center-aligned</strong> PWM (counting up then down instead of just wrapping, which
    changes the harmonic content of the output), and hardware fault inputs that immediately force the output safe
    regardless of the counter. This module's examples cover the counter/comparator/double-buffering fundamentals
    every one of those builds on.</p>` },
    {
      kind: "callout",
      tone: "stretch",
      label: "GOING FURTHER — WHERE PWM SHOWS UP IN PRACTICE",
      html: `PWM is everywhere a digital system needs to control something inherently analog cheaply: LED dimming, DC
      motor speed control, servo positioning (a PWM signal at a fixed ~50 Hz frame rate, with pulse WIDTH — not
      duty cycle — encoding the commanded angle), and as the output stage of many simple audio/DAC applications
      once passed through a low-pass filter.`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — Basic PWM" },
    { kind: "prose", html: `<p>The minimal counter-and-comparator PWM generator, with a fixed duty cycle set at elaboration time.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/30-pwm-generation/examples/ex1_pwm_basic.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex1_pwm_basic.vhd (core)",
      lang: "vhdl",
      source: `pwm_out <= '1' when counter < DUTY else '0';`,
    },
    { kind: "run", exercise: "ex1_pwm_basic", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "HOW THE TESTBENCH VERIFIES THIS",
      html: `It runs 3 full periods (PERIOD=8, DUTY=3) and checks <code>pwm_out</code> against
      <code>counter &lt; DUTY</code> on every single cycle — high for exactly the first 3 of every 8 cycles, low
      for the rest, repeating identically every period.`,
    },
    { kind: "heading", level: 2, text: "Example 2 — Glitchless PWM (double-buffered duty)" },
    { kind: "prose", html: `<p>Adds a runtime-changeable <code>new_duty</code> input, latched into the comparator's actual register only at
    the counter's own wraparound.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/30-pwm-generation/examples/ex2_pwm_glitchless.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex2_pwm_glitchless.vhd (core)",
      lang: "vhdl",
      source: `elsif counter = PERIOD - 1 then
    counter  <= 0;
    duty_reg <= to_integer(unsigned(new_duty));  -- latched exactly at wraparound`,
    },
    { kind: "run", exercise: "ex2_pwm_glitchless", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "HOW THE TESTBENCH VERIFIES THIS",
      html: `<code>new_duty</code> changes from 2 to 5 at cycle 3 — well before the counter's own wraparound, which (per a
      cycle-accurate model of this exact design) doesn't happen until cycle 7. The testbench confirms the current
      period finishes out completely at the OLD duty (unaffected by the change), and only from cycle 7 onward does
      the new duty actually take effect — exactly the glitchless behaviour Section 30.5 describes, not just
      claimed.`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH — TRY THIS YOURSELF",
      html: `Remove the double-buffering from a copy of Example 2 (make <code>duty_reg</code> just directly track
      <code>new_duty</code> combinationally, with no wraparound gating at all) and re-run its testbench unmodified.
      You should see it FAIL exactly at cycle 3 — the moment <code>new_duty</code> changes mid-period — a direct,
      hands-on demonstration of the runt-pulse hazard Section 30.4 describes, not just a description of it.`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — Breathing LED" },
    { kind: "prose", html: `<p><strong>Target time: ~25 minutes.</strong> Example 2's glitchless PWM core is already instantiated for you —
    your job is a small FSM that ramps the duty value up to <code>PERIOD</code>, back down to 0, and repeats: the
    classic "breathing LED" effect.</p>` },
    { kind: "heading", level: 2, text: "Spec" },
    { kind: "prose", html: `<ol>
      <li>Declare <code>ramp_counter</code>, <code>duty_val</code>, <code>direction</code>, and <code>new_duty</code>
      signals as described in the skeleton's comments.</li>
      <li>In a clocked process: count <code>ramp_counter</code> 0 to <code>PERIOD-1</code>, wrapping each period —
      your own independent counter, since this component has no access to <code>pwm_glitchless</code>'s internal
      one.</li>
      <li>At each wrap: increment <code>duty_val</code> while <code>direction='1'</code>, UNLESS it's already at
      <code>PERIOD</code> (flip to counting down instead); symmetric logic decrementing back down to 0, where it
      flips back to counting up.</li>
      <li>Drive <code>new_duty</code> (and the exposed <code>duty_out</code>) from <code>duty_val</code>.</li>
    </ol>` },
    {
      kind: "callout",
      tone: "note",
      label: "WHAT SHOULD HAPPEN",
      html: `<code>duty_out</code> counts 1, 2, 3, ... up to <code>PERIOD</code>, then reverses: <code>PERIOD-1</code>,
      <code>PERIOD-2</code>, ... down to 0, then back up again — a continuous, glitchless triangle-wave duty cycle,
      thanks to Example 2's own double-buffering already handling the "safe update" half of the problem for you.`,
    },
    {
      kind: "fileRef",
      files: [
        { path: "modules/30-pwm-generation/coursework/coursework_skeleton.vhd", note: "Skeleton to edit" },
        { path: "modules/30-pwm-generation/coursework/coursework_tb.vhd", note: "Self-checking testbench (don't edit)" },
        { path: "modules/30-pwm-generation/examples/ex2_pwm_glitchless.vhd", note: "Also needed: (the pwm_glitchless component)" },
      ],
    },
    {
      kind: "code",
      file: "modules/30-pwm-generation/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m30", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "signals", label: "ramp_counter, duty_val, direction, new_duty declared" },
        { id: "wrap", label: "ramp_counter correctly wraps every PERIOD cycles" },
        { id: "bounce", label: "duty_val increments then correctly reverses at PERIOD and 0" },
        { id: "drive", label: "new_duty and duty_out both driven from duty_val" },
      ],
    },
    {
      kind: "solution",
      files: [
        "modules/30-pwm-generation/solutions/coursework_solution.vhd",
      ],
      html: `<p>Reference solution on disk at: — try it yourself first.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH GOAL — OPTIONAL",
      html: `Add a <code>HOLD_PERIODS</code> generic that holds each duty value steady for several full PWM periods before
      advancing, instead of advancing every single period — slowing the breathing effect down to a genuinely
      visible rate on real hardware, where a raw 100 MHz-derived PWM period is far too fast for a human eye to
      perceive any transition at all.`,
    },
  ],

  quiz: [
    {
      q: "What determines PWM's average output value?",
      options: [
        "Whether the internal counter counts upward or downward",
        "How many periods have elapsed since the counter was last reset",
        "The duty cycle — the fraction of each fixed period spent high",
        "The voltage of the high state, the low state contributing nothing",
      ],
      correct: 2,
      explain:
        "A PWM output switches between two fixed levels in a fixed period, so its average over a period is the high level times the fraction of the period it is high, the duty cycle. At 25% duty with a 3.3 V high, the average is about 0.8 V, which a low-pass filter or slow load then sees. The counting direction and the number of periods elapsed do not change the average.",
    },
    {
      q: "What is the core structure of a basic PWM generator?",
      options: [
        "An FSM with one state per bit of the duty value, each state holding the output for its bit's weight in clocks",
        "A short FIR filter applied to a square wave, the coefficients setting the fraction of each period spent high",
        "A free-running counter from 0 to PERIOD\u22121 and a comparator, the output high while the counter is below DUTY",
        "A shift register clocked at the PWM frequency and a multiplexer selecting which of its taps reaches the pin",
      ],
      correct: 2,
      explain:
        "A counter runs from 0 to PERIOD−1 and wraps, and a comparator sets the output high while the count is below DUTY and low otherwise. So each period has DUTY clocks high and PERIOD − DUTY low, and changing DUTY changes the width directly. No FSM, filter or shift register is needed.",
    },
    {
      q: "At a fixed clock frequency, what happens to PWM resolution (distinct duty steps available) if you raise the PWM frequency?",
      options: [
        "Resolution goes UP along with the frequency, because more periods per second means more opportunities to vary the width of a pulse",
        "Resolution becomes undefined above a certain frequency, where the counter can no longer complete a period between successive updates",
        "Nothing happens: frequency and resolution are set independently, the first by the counter limit and the second by the width of the duty register",
        "Resolution goes DOWN: raising the frequency lowers PERIOD, and resolution equals PERIOD exactly — a real trade-off, not an implementation artefact",
      ],
      correct: 3,
      explain:
        "With a fixed clock, the PWM period in clock cycles is PERIOD = fclk / fpwm, and the duty can only take whole numbers of cycles, so there are PERIOD distinct steps. Doubling the PWM frequency halves PERIOD and so halves the resolution: at 100 MHz, a 100 kHz PWM has 1000 steps but a 1 MHz PWM has only 100. This is a real trade-off, and the only way past it with a simple counter is a faster clock.",
    },
    {
      q: "What is a 'runt pulse' in the context of changing PWM duty cycle?",
      options: [
        "The result of updating the comparator's duty value mid-period, so the period ends up part old-duty and part new-duty and matches neither",
        "An error specific to DUTY=0, where the comparator never matches and the output stays low for a period longer than intended",
        "A deliberately shortened pulse inserted once per cycle, used to calibrate the output stage against a known reference width",
        "A pulse that comes out longer than either the old or the new duty asks for, because the comparator misses its match and runs to the wrap",
      ],
      correct: 0,
      explain:
        "If DUTY changes while the counter is part-way through a period, the comparator switches to the new threshold immediately, so that period's high time is set partly by the old value and partly by the new. The result can be a pulse narrower than either value intended, a runt, or an extra brief pulse, which can upset a motor driver or power stage. It is caused by when DUTY is updated, not by any particular DUTY value.",
    },
    {
      q: "How does the glitchless design (Example 2) prevent a runt pulse?",
      options: [
        "It runs the counter at twice the rate while a change is pending, which averages the old and new widths across the period in which they overlap",
        "It latches a new duty into the register the counter compares against only at the counter's own wraparound, so a mid-period change waits for the boundary",
        "It resets the counter to zero the moment the duty value changes, so the new period begins immediately and is entirely governed by the new value",
        "It refuses duty changes altogether once the counter is running, which is why the duty input is sampled only during reset in that example",
      ],
      correct: 1,
      explain:
        "The glitchless design keeps two registers: the duty value supplied from outside, and the one the comparator actually uses. The comparator's copy is updated only when the counter wraps, so a change made mid-period waits until the next period begins and every period is governed by a single duty value. It does not reset the counter, which would distort the period, and it does accept changes while running.",
    },
    {
      q: "(Stretch) The coursework's ramp generator uses its OWN independent counter rather than reading pwm_glitchless's internal one. Why does this still stay glitchless?",
      options: [
        "A runt pulse is only possible in a design with exactly one counter, where the same value both times the period and selects the duty comparison",
        "The ramp generator's counter deliberately runs at a different rate, so its updates never coincide with a period boundary and cannot disturb one",
        "It does not stay glitchless: the coursework design has a latent runt-pulse bug that the supplied testbench happens not to exercise",
        "Both counters share a clock, reset and PERIOD, so they wrap in lockstep — and the wraparound-gated latch inside pwm_glitchless is what actually prevents runts",
      ],
      correct: 3,
      explain:
        "Runt pulses are prevented by the latch inside pwm_glitchless, which only takes a new duty value at its own counter's wrap. However the ramp generator times its updates, they can only take effect at a period boundary. Since the ramp counter shares the same clock, reset and PERIOD, it also wraps at the same moments, which keeps the ramp aligned with the PWM periods, but the guarantee itself comes from the latch.",
    },
  ],
};

export default M30;
