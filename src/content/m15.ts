/* ============================================================
   Module 15 — Resource-Shared, FSM-Controlled Filter

   Generated from the legacy app.js by tools/migrate_module.py,
   then verified against the original by tools/verify_migration.py.
   Safe to hand-edit from here on; re-running the converter would
   overwrite it.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M15: ModuleInput = {
  id: "m15",
  index: 15,
  group: "CAPSTONE",
  title: "Resource-Shared, FSM-Controlled Filter",
  tagline: "The capstone: nearly every module in this course, converged into one resource-conscious design.",

  theory: [
    { kind: "heading", level: 2, text: "15.1 — The trade-off Module 7 never had to make" },
    { kind: "prose", html: `<p>Module 7's FIR filter used one multiplier <strong>per tap</strong>, wired in parallel via
    <code>generate</code> — fast (a new result every single clock cycle), but the multiplier count scales directly
    with tap count. A 51-tap filter needs 51 multipliers running in parallel. For a high tap count, or a
    resource-constrained device, that's a real cost worth avoiding when you don't need a result every cycle.</p>` },
    { kind: "heading", level: 2, text: "15.2 — Resource sharing: one multiplier, reused" },
    { kind: "prose", html: `<p>The alternative: <strong>one</strong> multiplier, fed a different (data, coefficient) pair each cycle via a
    multiplexer, accumulating across multiple cycles instead of computing everything at once. This trades speed for
    resources — an N-tap filter now takes roughly N cycles per result instead of 1 — a genuinely common, real FPGA
    design pattern whenever throughput requirements are relaxed enough to make the trade worthwhile.</p>` },
    {
      kind: "callout",
      tone: "foundation",
      label: "FOUNDATIONS: THE TRADE-OFF, AS A PLAIN ANALOGY",
      html: `Module 7's parallel FIR is like hiring 51 workers, one per tap, each doing exactly one multiplication and
      handing it off — everyone finishes at once, fast, but you're paying for 51 workers. This module's design is
      one worker doing all 51 multiplications themselves, one after another, into the same running total — slower
      to finish (51 turns instead of 1), but only ever needing one worker's desk and one calculator. Neither
      approach is "better" in the abstract — which one makes sense depends entirely on whether you actually need a
      brand-new result every single clock cycle, or can comfortably wait several cycles for each one.`,
    },
    {
      kind: "viz",
      viz: "resourceShare",
      config: {},
      title: "ANIMATED — THE CAPSTONE TRADE-OFF, RUNNING",
      caption: "One filter computation, both architectures at once. The parallel version finishes in a single cycle using three multipliers; the shared version takes three cycles using one, with the FSM stepping its mux through the taps. Same answer, completely different silicon cost.",
    },
    { kind: "heading", level: 2, text: "15.3 — The FSM's job: sequencing the mux" },
    { kind: "prose", html: `<p>Something has to decide, cycle by cycle, which (data, coefficient) pair the shared multiplier sees next, and
    when the final result is ready — exactly Module 3's two-process FSM pattern, reused here to control a datapath
    rather than just produce a simple output. This is genuinely what the "FSM-controlled" half of this module's
    title means: the FSM doesn't do any arithmetic itself, it just sequences which data the shared hardware sees.</p>` },
    { kind: "heading", level: 2, text: "15.4 — Everything this design pulls together" },
    { kind: "prose", html: `<p>Worth naming explicitly, since this is the actual point of a capstone: Module 3's two-process FSM structure,
    Module 5's fixed-point reasoning (widths, the accumulator), Module 6's MAC shape (multiply then accumulate,
    just time-multiplexed instead of pipelined), and Module 7's filter coefficients — reused, not reinvented. This
    module doesn't teach a single new VHDL construct; it's entirely about combining constructs you already have
    into a genuinely different hardware trade-off than anything built so far.</p>` },
    {
      kind: "callout",
      tone: "note",
      label: "A DELIBERATE SCOPING CHOICE",
      html: `This module's design is a "single-shot" computation — given three samples directly and a start pulse, it
      computes one filtered result and signals done, rather than continuously streaming samples through a
      shift-register delay line the way Module 7's filters did. That's deliberate: combining resource-sharing,
      FSM control, AND a continuous streaming interface all at once would multiply the complexity (and the risk of
      a subtle bug) considerably. This version isolates the resource-sharing/FSM lesson cleanly. Extending it to a
      continuously streaming version — reintroducing Module 7's tapped delay line, now read out one tap at a time
      instead of all at once — is a genuinely good next step if you want to push further after this course.`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "GOING FURTHER — SEEING THE TRADE-OFF IN VIVADO'S OWN NUMBERS",
      html: `This module's saving isn't just theoretical — it's directly visible in Vivado's post-synthesis utilization
      report. Compile this design and Module 7's Example 2 (equivalent tap count) separately, run synthesis on each,
      and compare the DSP48 slice counts in the utilization report: the resource-shared version should show 1
      (or very few), while the parallel version scales with tap count directly. This is the single most concrete way
      to confirm the entire premise of this module rather than taking the theory's word for it. The same report
      also shows LUT and register counts — worth comparing those too, since the FSM and mux add a small amount of
      control logic the parallel version doesn't need at all.`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — Shared multiplier (datapath only)" },
    { kind: "prose", html: `<p>The resource-sharing idea in isolation: a 2-way mux feeding a single multiplier, no FSM yet.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/15-resource-shared-filter/examples/ex1_shared_multiplier.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex1_shared_multiplier.vhd (core)",
      lang: "vhdl",
      source: `mux_a <= signed(a0) when sel = '0' else signed(a1);
mux_b <= signed(b0) when sel = '0' else signed(b1);

product <= std_logic_vector(mux_a * mux_b);  -- THE single, shared multiplier`,
    },
    { kind: "run", exercise: "ex1_shared_mult", label: "Simulate this example" },
    { kind: "heading", level: 2, text: "Example 2 — Step sequencer (control only)" },
    { kind: "prose", html: `<p>The FSM control pattern in isolation — Module 3's exact two-process style, sequencing through 3 steps and
    signalling done, with no real datapath attached yet.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/15-resource-shared-filter/examples/ex2_step_sequencer.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex2_step_sequencer.vhd (core)",
      lang: "vhdl",
      source: `case state is
    when S_IDLE  => if start = '1' then next_state <= S_STEP0; else next_state <= S_IDLE; end if;
    when S_STEP0 => next_state <= S_STEP1;
    when S_STEP1 => next_state <= S_STEP2;
    when S_STEP2 => next_state <= S_DONE;
    when S_DONE  => next_state <= S_IDLE;
end case;`,
    },
    { kind: "run", exercise: "ex2_step_sequencer", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "WHAT'S LEFT TO COMBINE",
      html: `Example 1 shows the shared hardware; Example 2 shows the sequencing. The coursework wires the sequencer's
      state directly into the mux's select logic, and adds an accumulator — turning "share a multiplier" and
      "sequence through steps" into an actual filter.`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH — TRY THIS YOURSELF",
      html: `Redraw Example 2's sequencer using a single generic-controlled counter (0 to NUM_TAPS-1, plus IDLE/DONE) rather
      than a fixed named-state enumeration for S_STEP0/S_STEP1/S_STEP2. Functionally identical for 3 taps, but this
      version scales to any tap count just by changing a generic — exactly the "hardcoded vs. genuinely generic"
      distinction Module 7 first raised with its own <code>for...generate</code> block, now applied to FSM states
      instead of parallel hardware instances.`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — FSM-Controlled, Resource-Shared 3-Tap Filter" },
    { kind: "prose", html: `<p><strong>Target time: ~30 minutes.</strong> Computes <code>h[0]*x0 + h[1]*x1 + h[2]*x2</code> for the same
    <code>h=[1,2,1]</code> kernel from Module 7 — using ONE multiplier and ONE accumulator instead of three
    parallel multipliers, sequenced by an FSM identical in structure to Example 2's.</p>` },
    { kind: "heading", level: 2, text: "Spec" },
    { kind: "prose", html: `<p>The FSM is given, exactly matching Example 2. Fill in:</p>

<ol>
      <li>The datapath mux (<code>mux_x</code>, <code>mux_h</code>) — selecting which sample and coefficient feed
      the shared multiplier, based on the current state (<code>S_MAC0</code> → tap 0, etc.) — directly extending
      Example 1's 2-way mux idea to 3 ways.</li>
      <li>The accumulator process — clearing on a new <code>start</code>, accumulating during the three MAC states,
      holding otherwise.</li>
    </ol>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/15-resource-shared-filter/coursework/coursework_skeleton.vhd", note: "Skeleton to edit" },
        { path: "modules/15-resource-shared-filter/coursework/coursework_tb.vhd", note: "Self-checking testbench (don't edit)" },
      ],
    },
    {
      kind: "code",
      file: "modules/15-resource-shared-filter/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m15", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "mux", label: "mux correctly selects (x0,H0), (x1,H1), (x2,H2) across the three MAC states" },
        { id: "clear", label: "accumulator correctly clears when a new computation starts" },
        { id: "accumulate", label: "accumulator correctly sums across all three MAC states" },
        { id: "reuse", label: "a second computation, right after the first, produces the correct new result — confirming genuine reuse" },
      ],
    },
    {
      kind: "solution",
      files: [
        "modules/15-resource-shared-filter/solutions/coursework_solution.vhd",
      ],
      html: `<p>Reference solution on disk at: — try it yourself first.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH GOAL — OPTIONAL — THE COURSE'S FINAL CHALLENGE",
      html: `Generalize this entire design to an arbitrary <code>NUM_TAPS</code> generic: replace the fixed S_MAC0/S_MAC1/
      S_MAC2 states with a counter-driven state machine (the sequencer redesign from the examples tab's stretch),
      index into <code>x</code>/<code>H</code> arrays using that counter instead of named states, and confirm your
      testbench (extended to a 5-tap kernel, e.g. Module 7's own <code>[1,2,3,2,1]</code>) still produces the correct
      result. Pulling this off means you've genuinely combined Module 3's FSMs, Module 6's MAC shape, and Module 7's
      generic/generate reasoning into one design that scales the way real reusable IP has to — a fitting way to close
      out the syllabus.`,
    },
  ],

  quiz: [
    {
      q: "What does a resource-shared filter design trade away, compared to Module 7's fully-parallel FIR?",
      options: [
        "Correctness — resource-shared filters are inherently less accurate",
        "Throughput — an N-tap filter now takes roughly N cycles per result instead of producing one every cycle, in exchange for needing far fewer multipliers",
        "Nothing — there is no real trade-off involved",
        "The ability to use fixed-point arithmetic at all",
      ],
      correct: 1,
    },
    {
      q: "In this module's design, what is the FSM actually responsible for?",
      options: [
        "Performing the multiply and accumulate operations itself",
        "Sequencing which data/coefficient pair the shared multiplier sees each cycle, and signalling when the final result is ready — no arithmetic of its own",
        "Storing the filter coefficients in a lookup table",
        "Generating the clock signal for the rest of the design",
      ],
      correct: 1,
    },
    {
      q: "Why does this module's design compute one result from 3 directly-supplied samples, rather than continuously streaming samples through a delay line like Module 7?",
      options: [
        "Streaming interfaces are impossible to combine with FSM control",
        "Combining resource-sharing, FSM control, AND a continuous streaming interface all at once would multiply complexity and risk considerably — this version isolates the core lesson cleanly",
        "The Zynq UltraScale+ does not support streaming designs",
        "It's mathematically impossible to time-multiplex a streaming filter",
      ],
      correct: 1,
    },
    {
      q: "The coursework's accumulator process clears itself when 'state=S_IDLE and start=1'. Why check both conditions rather than just start='1'?",
      options: [
        "It's unnecessary — checking start alone would work identically",
        "Because start might be observed while genuinely in another state due to signal timing, so checking state=S_IDLE too ensures the clear only happens at the correct, intended moment — beginning a fresh computation",
        "VHDL requires at least two conditions in every if statement",
        "S_IDLE has no real significance and the check could reference any state",
      ],
      correct: 1,
    },
    {
      q: "Which earlier modules does this capstone design most directly combine?",
      options: [
        "Module 1 (combinational logic) and Module 4 (testbenches) only",
        "Module 3 (two-process FSMs), Module 5 (fixed-point/width reasoning), Module 6 (the MAC shape), and Module 7 (filter coefficients)",
        "Only Module 7 (FIR filters) — the other modules are unrelated",
        "Module 11 (CDC) and Module 12 (AXI4-Stream) exclusively",
      ],
      correct: 1,
    },
    {
      q: "(Stretch) What's the most concrete, direct way to confirm this module's resource-sharing design actually uses fewer DSP48 slices than Module 7's parallel FIR for the same tap count?",
      options: [
        "Compare the two designs' post-synthesis utilization reports in Vivado — the shared version should show roughly 1 DSP48 slice used, the parallel version one per tap",
        "Trust the theory tab's explanation without checking further, since simulation can't show resource usage",
        "Count the lines of VHDL code in each file",
        "Run both testbenches and compare how long the simulation takes to execute",
      ],
      correct: 0,
    },
  ],
};

export default M15;
