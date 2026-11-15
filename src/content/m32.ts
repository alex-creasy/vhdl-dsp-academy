/* ============================================================
   Module 32 — Resource-Shared, FSM-Controlled Filter

   Generated from the legacy app.js by tools/migrate_module.py,
   then verified against the original by tools/verify_migration.py.
   Safe to hand-edit from here on; re-running the converter would
   overwrite it.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M32: ModuleInput = {
  id: "m32",
  index: 32,
  group: "CAPSTONE",
  title: "Resource-Shared, FSM-Controlled Filter",
  tagline: "The capstone: nearly every module in this course, converged into one resource-conscious design.",

  theory: [
    { kind: "heading", level: 2, text: "32.1 — The trade-off Module 11 never had to make" },
    { kind: "prose", html: `<p>Module 11's FIR filter used one multiplier <strong>per tap</strong>, wired in parallel via
    <code>generate</code> — fast (a new result every single clock cycle), but the multiplier count scales directly
    with tap count. A 51-tap filter needs 51 multipliers running in parallel. For a high tap count, or a
    resource-constrained device, that's a real cost worth avoiding when you don't need a result every cycle.</p>` },
    { kind: "heading", level: 2, text: "32.2 — Resource sharing: one multiplier, reused" },
    { kind: "prose", html: `<p>The alternative: <strong>one</strong> multiplier, fed a different (data, coefficient) pair each cycle via a
    multiplexer, accumulating across multiple cycles instead of computing everything at once. This trades speed for
    resources — an N-tap filter now takes roughly N cycles per result instead of 1 — a genuinely common, real FPGA
    design pattern whenever throughput requirements are relaxed enough to make the trade worthwhile.</p>` },
    {
      kind: "callout",
      tone: "foundation",
      label: "FOUNDATIONS: THE TRADE-OFF, AS A PLAIN ANALOGY",
      html: `Module 11's parallel FIR is like hiring 51 workers, one per tap, each doing exactly one multiplication and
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
    { kind: "heading", level: 2, text: "32.3 — The FSM's job: sequencing the mux" },
    { kind: "prose", html: `<p>Something has to decide, cycle by cycle, which (data, coefficient) pair the shared multiplier sees next, and
    when the final result is ready — exactly Module 5's two-process FSM pattern, reused here to control a datapath
    rather than just produce a simple output. This is genuinely what the "FSM-controlled" half of this module's
    title means: the FSM doesn't do any arithmetic itself, it just sequences which data the shared hardware sees.</p>` },
    { kind: "heading", level: 2, text: "32.4 — Everything this design pulls together" },
    { kind: "prose", html: `<p>Worth naming explicitly, since this is the actual point of a capstone: Module 5's two-process FSM structure,
    Module 9's fixed-point reasoning (widths, the accumulator), Module 10's MAC shape (multiply then accumulate,
    just time-multiplexed instead of pipelined), and Module 11's filter coefficients — reused, not reinvented. This
    module doesn't teach a single new VHDL construct; it's entirely about combining constructs you already have
    into a genuinely different hardware trade-off than anything built so far.</p>` },
    {
      kind: "callout",
      tone: "note",
      label: "A DELIBERATE SCOPING CHOICE",
      html: `This module's design is a "single-shot" computation — given three samples directly and a start pulse, it
      computes one filtered result and signals done, rather than continuously streaming samples through a
      shift-register delay line the way Module 11's filters did. That's deliberate: combining resource-sharing,
      FSM control, AND a continuous streaming interface all at once would multiply the complexity (and the risk of
      a subtle bug) considerably. This version isolates the resource-sharing/FSM lesson cleanly. Extending it to a
      continuously streaming version — reintroducing Module 11's tapped delay line, now read out one tap at a time
      instead of all at once — is a genuinely good next step if you want to push further after this course.`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "GOING FURTHER — SEEING THE TRADE-OFF IN VIVADO'S OWN NUMBERS",
      html: `This module's saving isn't just theoretical — it's directly visible in Vivado's post-synthesis utilization
      report. Compile this design and Module 11's Example 2 (equivalent tap count) separately, run synthesis on each,
      and compare the DSP48 slice counts in the utilization report: the resource-shared version should show 1
      (or very few), while the parallel version scales with tap count directly. This is the single most concrete way
      to confirm the entire premise of this module rather than taking the theory's word for it. The same report
      also shows LUT and register counts — worth comparing those too, since the FSM and mux add a small amount of
      control logic the parallel version doesn't need at all.`,
    },
    { kind: "heading", level: 2, text: "32.5 \u2014 What sharing does to the numbers" },
    {
      kind: "prose",
      html: `<p>Module 32's headline is that resource sharing costs throughput and nothing else \u2014 and the
      analysis panel on the coursework tab demonstrates exactly that, with an error plot flat at zero.</p>
      <p>Which is true, and worth qualifying now that Modules 10 to 13 have said where the numerical cost of a
      design actually lives. The shared filter is bit-exact because it does the same thing the parallel one does:
      one wide accumulator, one rounding at the end. Had it rounded after each MAC step instead \u2014 which is
      tempting, since the accumulator is being reused anyway and a narrower one looks tidier \u2014 it would have
      three roundings instead of one, and Module 10's arithmetic says that is 4.8 dB.</p>
      <p style="margin-bottom:0">So "sharing is numerically free" is a property of <em>this</em> implementation
      rather than of sharing. The free version and the 4.8 dB version differ by where a single
      <code>resize</code> goes.</p>`,
    },
    {
      kind: "callout",
      tone: "foundation",
      label: "The whole budget, for this design",
      html: `<p>Worth assembling once, because a dynamic-range budget is four numbers and nobody ever writes them
      down:</p>
      <ul>
        <li><strong>Input:</strong> 8-bit data, so <code>6.02&times;8 + 1.76 = 49.9 dB</code> before anything
        happens. That is the ceiling; nothing downstream can improve on it.</li>
        <li><strong>Filter gain:</strong> <code>[1, 2, 1]</code> has a peak gain of 4 (L1) and an RMS gain of
        2.45 (L2) \u2014 so between 2 and 3 bits of headroom depending on which you budget for, and 4.26 dB
        sitting unused if you take the safe one.</li>
        <li><strong>Rounding:</strong> one, at the output. Zero cost.</li>
        <li><strong>Accumulator:</strong> 16 bits against a worst case needing 8 + 2 = 10. Comfortably safe, and
        six bits wider than it needs to be \u2014 which is free here and would not be in a design with a hundred
        of them.</li>
      </ul>
      <p style="margin-bottom:0">Four lines. Doing this before writing the RTL is what separates a width that was
      chosen from one that was guessed, and it is the single most useful habit in this half of the course.</p>`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — Shared multiplier (datapath only)" },
    { kind: "prose", html: `<p>The resource-sharing idea in isolation: a 2-way mux feeding a single multiplier, no FSM yet.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/32-resource-shared-filter/examples/ex1_shared_multiplier.vhd", note: "On disk at" },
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
    { kind: "prose", html: `<p>The FSM control pattern in isolation — Module 5's exact two-process style, sequencing through 3 steps and
    signalling done, with no real datapath attached yet.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/32-resource-shared-filter/examples/ex2_step_sequencer.vhd", note: "On disk at" },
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
      distinction Module 11 first raised with its own <code>for...generate</code> block, now applied to FSM states
      instead of parallel hardware instances.`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — FSM-Controlled, Resource-Shared 3-Tap Filter" },
    { kind: "prose", html: `<p><strong>Target time: ~30 minutes.</strong> Computes <code>h[0]*x0 + h[1]*x1 + h[2]*x2</code> for the same
    <code>h=[1,2,1]</code> kernel from Module 11 — using ONE multiplier and ONE accumulator instead of three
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
        { path: "modules/32-resource-shared-filter/coursework/coursework_skeleton.vhd", note: "Skeleton to edit" },
        { path: "modules/32-resource-shared-filter/coursework/coursework_tb.vhd", note: "Self-checking testbench (don't edit)" },
      ],
    },
    {
      kind: "code",
      file: "modules/32-resource-shared-filter/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m32", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "mux", label: "mux correctly selects (x0,H0), (x1,H1), (x2,H2) across the three MAC states" },
        { id: "clear", label: "accumulator correctly clears when a new computation starts" },
        { id: "accumulate", label: "accumulator correctly sums across all three MAC states" },
        { id: "reuse", label: "a second computation, right after the first, produces the correct new result — confirming genuine reuse" },
        { id: "hold", label: "I can explain why the streaming wrapper must hold its window still, and what a smeared window would look like" },
        { id: "characterise", label: "I have characterised my own filter against the ideal and seen the error plot sit at zero" },
      ],
    },
    {
      kind: "solution",
      files: [
        "modules/32-resource-shared-filter/solutions/coursework_solution.vhd",
      ],
      html: `<p>Reference solution on disk at: — try it yourself first.</p>`,
    },
    { kind: "heading", level: 2, text: "Characterise it — the last step of the capstone" },
    { kind: "prose", html: `<p>Ten vectors passing tells you the design isn't obviously broken. It doesn't tell you what the design
    <em>is</em>. Everything the course has built since — generated stimulus, the analysis panel, the error plot —
    exists so a design can be measured instead, and the capstone is the right place to use it.</p>
    <p>One thing has to change first. The filter takes <code>x0</code>, <code>x1</code> and <code>x2</code> in
    parallel and computes on demand; measuring it against an ideal FIR means feeding it a <em>stream</em>. So it
    needs a wrapper — and writing that wrapper turns out to teach something the coursework alone doesn't.</p>` },
    { kind: "code", file: "modules/32-resource-shared-filter/bonus/shared_fir_stream.vhd" },
    {
      kind: "callout",
      tone: "warn",
      label: "Why the window has to be held still",
      html: `<p>The shared datapath reads <code>x0</code>, then <code>x1</code>, then <code>x2</code>, on three
      consecutive cycles. If the sliding window kept shifting underneath it, each tap would be taken from a
      <em>different</em> window and the result would be a diagonal smear across three of them.</p>
      <p>That failure is nasty precisely because it looks fine. The output is still smooth, still monotonic for a
      monotonic input, still roughly the right magnitude. It is simply not a filter. Which is why the testbench
      drives a ramp: with <code>x_in = 1, 2, 3, …</code> every correct result differs from the last by exactly 20 —
      the window advances 5 samples and the kernel's DC gain is 4 — and a smeared window gets that spacing wrong
      while still looking perfectly reasonable on a waveform.</p>
      <p>This is Module 8's lesson arriving at the capstone from behind: a shared datapath needs its inputs held
      for as long as it takes to walk them, and holding them is the controller's job, not the datapath's.</p>`,
    },
    { kind: "run", exercise: "ex3_shared_stream", label: "Check the wrapper" },
    {
      kind: "callout",
      tone: "note",
      label: "This compiles YOUR filter, not the reference solution",
      html: `<p>The wrapper instantiates <code>fsm_shared_mac_filter</code> from
      <code>coursework_skeleton.vhd</code> — the file you edited. If the coursework isn't finished, this won't
      pass either, and that is deliberate: characterising the capstone should require having built the capstone.</p>`,
    },
    {
      kind: "stimulus",
      exercise: "stim_m32",
      file: "modules/32-resource-shared-filter/generated/shared_stim_tb.vhd",
      entity: "shared_stim_tb",
      dut: "shared_fir_stream",
      generics: [["DATA_WIDTH", 8], ["ACC_WIDTH", 16]],
      inputWidth: 8,
      outputWidth: 16,
      resetPort: "reset",
      validPort: "y_valid",
      shape: "chirp",
      samples: 512,
      amplitude: 0.9,
      cycles: 8,
      endCycles: 200,
      seed: 20260808,
      title: "Feed it something worth measuring",
      caption:
        "A chirp sweeps from slow to fast, so one run shows the whole frequency response: [1,2,1] passes the low " +
        "end at a gain of 4 and nulls the high end completely. Watch the output amplitude collapse as the input " +
        "speeds up — that is the lowpass, drawn by the design rather than asserted by the theory tab.",
    },
    {
      kind: "analysis",
      exercise: "stim_m32",
      input: "x_in",
      output: "y_out",
      reset: "reset",
      valid: "y_valid",
      latency: 6,
      model: { fn: "fir", coefficients: [1, 2, 1] },
      title: "Sharing costs cycles. Does it cost accuracy?",
      caption:
        "The answer is no, and that is worth seeing rather than being told. Every other trade-off in this course " +
        "has cost you something numerical — truncation biased M12 low, quantisation cost M11 its last bits, " +
        "M13's decimation aliased what it didn't filter. Resource sharing costs none of it: the arithmetic is " +
        "identical to the parallel version, executed over more clocks. Expect an EXACT match, with the error plot " +
        "flat at zero. The price was throughput, one result every 5 clocks, and nothing else.",
    },
    {
      kind: "callout",
      tone: "note",
      label: "About that latency of 6",
      html: `<p>Six clocks from a sample entering the window to its result appearing on <code>y_out</code>: one to
      reach <code>w0</code>, up to five more for the pass that snapshots it, plus the output register. It was
      derived by hand from the cadence rather than measured, so if the panel's latency hint offers you a different
      number, believe the hint — it is reading your actual waveform, and it only speaks up when the alternative is
      at least four times better. <code>npm run verify:analysis</code> checks the same thing from the command line
      once you have simulated this.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH GOAL — OPTIONAL — THE COURSE'S FINAL CHALLENGE",
      html: `Generalize this entire design to an arbitrary <code>NUM_TAPS</code> generic: replace the fixed S_MAC0/S_MAC1/
      S_MAC2 states with a counter-driven state machine (the sequencer redesign from the examples tab's stretch),
      index into <code>x</code>/<code>H</code> arrays using that counter instead of named states, and confirm your
      testbench (extended to a 5-tap kernel, e.g. Module 11's own <code>[1,2,3,2,1]</code>) still produces the correct
      result. Pulling this off means you've genuinely combined Module 5's FSMs, Module 10's MAC shape, and Module 11's
      generic/generate reasoning into one design that scales the way real reusable IP has to — a fitting way to close
      out the syllabus.`,
    },
  ],

  quiz: [
    {
      q: "What does a resource-shared filter design trade away, compared to Module 11's fully-parallel FIR?",
      options: [
        "Accuracy — sharing one multiplier means the partial products are rounded between taps instead of being accumulated at full width",
        "The ability to use fixed-point arithmetic at all, since a shared datapath has to carry a single format for every tap's operands",
        "Throughput — an N-tap filter takes roughly N cycles per result rather than producing one every cycle, in exchange for far fewer multipliers",
        "Nothing of consequence: the shared design does the same arithmetic in the same time, arranged so that fewer resources are occupied",
      ],
      correct: 2,
      explain:
        "A fully parallel N-tap FIR has N multipliers and produces one output every clock. The resource-shared version reuses one multiplier for all N taps in turn, so it needs about N cycles per output: the multipliers are divided by N and so is the throughput. The arithmetic is the same, so accuracy is unchanged when the accumulator is wide enough; what is traded is time.",
    },
    {
      q: "In this module's design, what is the FSM actually responsible for?",
      options: [
        "Generating a slower clock for the rest of the design, so that the shared multiplier has several system cycles to settle per tap",
        "Performing the multiply and accumulate itself, one tap per state, which is what lets the design get by with a single arithmetic unit",
        "Sequencing which data and coefficient pair the shared multiplier sees each cycle, and signalling when the result is ready — no arithmetic of its own",
        "Holding the filter coefficients, each state's encoding doubling as the index into the coefficient set for that tap's multiply",
      ],
      correct: 2,
      explain:
        "The FSM is the control: on each cycle it selects which sample and coefficient reach the shared multiplier, tells the accumulator whether to clear or add, and raises a done signal when the last tap has been added. The multiply and the accumulation happen in the datapath. It does not generate a slower clock, which would bring clock-domain problems, and it does not store the coefficients.",
    },
    {
      q: "Why does this module's design compute one result from 3 directly-supplied samples, rather than continuously streaming samples through a delay line like Module 11?",
      options: [
        "Combining resource sharing, FSM control AND a streaming interface at once would multiply the complexity and the risk; this version isolates the lesson",
        "The target device does not support streaming designs, its DSP slices having no path from the fabric's block RAM to the multiplier input",
        "Time-multiplexing a streaming filter is not possible: the delay line advances every cycle, and a shared multiplier cannot keep up with it",
        "A streaming interface cannot be driven from an FSM, because the handshake has to be combinational and an FSM output is registered",
      ],
      correct: 0,
      explain:
        "Resource sharing, FSM sequencing and a streaming input with a delay line and handshake are each lessons in their own right, and combining all three at once makes the design harder to get right and harder to debug. Supplying the three samples directly lets the module concentrate on time-multiplexing one multiplier under FSM control. A streaming, time-multiplexed filter is quite possible and common; it is simply the next step.",
    },
    {
      q: "The coursework's accumulator process clears itself when 'state=S_IDLE and start=1'. Why check both conditions rather than just start='1'?",
      options: [
        "start may be seen while the machine is genuinely in another state, so testing S_IDLE as well confines the clear to the moment a fresh computation begins",
        "VHDL requires a clocked process to test at least two conditions before assigning a register, so that the synthesiser can infer an enable",
        "S_IDLE has no particular significance here and any state would do; naming one simply documents where the designer expected to be at the time",
        "It is unnecessary: testing start on its own behaves identically, and the second condition is defensive rather than load-bearing",
      ],
      correct: 0,
      explain:
        "The start input may be high while the machine is still busy in another state, for example when start is held for more than one cycle. Clearing the accumulator on start alone would then wipe a computation in progress. Requiring S_IDLE as well limits the clear to the one cycle when a new computation actually begins. It is functional, not defensive, and VHDL imposes no rule about how many conditions a process must test.",
    },
    {
      q: "Which earlier modules does this capstone design most directly combine?",
      options: [
        "Module 11's FIR filter alone: the other modules describe unrelated techniques that happen to appear in the same file",
        "Module 3's combinational logic and Module 6's testbench techniques, the design being a comparator and a checker rather than a datapath",
        "Module 5's two-process FSM, Module 9's fixed-point width reasoning, Module 10's MAC shape and Module 11's filter coefficients",
        "Module 22's clock domain crossing and Module 23's AXI4-Stream handshake, the sharing being a matter of interface rather than arithmetic",
      ],
      correct: 2,
      explain:
        "The capstone's control is Module 5's two-process FSM, its datapath is Module 10's multiply-accumulate, its widths follow Module 9's fixed-point reasoning, and its coefficients come from Module 11's FIR filter. It uses no clock domain crossing or AXI4-Stream handshake. It is the combination of all four, not just the FIR, that makes it a capstone.",
    },
    {
      q: "(Stretch) What's the most concrete, direct way to confirm this module's resource-sharing design actually uses fewer DSP48 slices than Module 11's parallel FIR for the same tap count?",
      options: [
        "Take the theory tab's explanation on trust, since a simulation reports behaviour rather than resource usage and there is nothing else to measure",
        "Run both testbenches and compare the wall-clock time each simulation takes, the shared design being slower in proportion to the resources it saves",
        "Compare the two post-synthesis utilisation reports in Vivado: the shared version should show about one DSP48 slice, the parallel version one per tap",
        "Count the lines of VHDL in each file, since one instantiated multiplier corresponds to one arithmetic statement in the source",
      ],
      correct: 2,
      explain:
        "Resource use is a property of the synthesised hardware, so the direct evidence is Vivado's post-synthesis utilisation report: the shared design should show about one DSP48, the parallel design about one per tap. Simulation time measures the simulator, not the hardware, and the line count of the source does not map to multipliers. The report is the evidence; the theory only predicts it.",
    },
  ],
};

export default M32;
