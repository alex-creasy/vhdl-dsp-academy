/* ============================================================
   Module 13 — CIC Filters (Decimation/Interpolation)

   Generated from the legacy app.js by tools/migrate_module.py,
   then verified against the original by tools/verify_migration.py.
   Safe to hand-edit from here on; re-running the converter would
   overwrite it.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M13: ModuleInput = {
  id: "m13",
  index: 13,
  group: "DSP CORE",
  title: "CIC Filters (Decimation/Interpolation)",
  tagline: "Rate-change filtering with zero multipliers — and a direct callback to Module 12's 'unstable' accumulator, now used deliberately.",

  theory: [
    { kind: "heading", level: 2, text: "13.1 — What CIC filters are for" },
    { kind: "prose", html: `<p><strong>Cascaded Integrator-Comb</strong> filters exist for one specific, very common job: changing a
    signal's sample rate by a large factor — decimation (reducing the rate, e.g. after an oversampling ADC) or
    interpolation (increasing it, e.g. before a DAC) — as cheaply as possible in hardware. The defining feature:
    <strong>no multipliers at all</strong>. Just adders, subtractors, and delay registers. For large rate changes
    (64x, 256x, or more), an equivalent multiplier-based FIR would need an impractically large number of taps — CIC
    achieves the same job with dramatically less hardware.</p>` },
    {
      kind: "callout",
      tone: "foundation",
      label: "FOUNDATIONS: DECIMATION AND INTERPOLATION, PLAINLY",
      html: `<strong>Decimation</strong> just means throwing away samples to lower the sample rate — e.g. keeping only
      every 4th sample turns a 400kHz stream into 100kHz. <strong>Interpolation</strong> is the reverse: manufacturing
      extra samples in between existing ones to raise the sample rate. Both show up constantly in real systems: an
      ADC is often deliberately run much faster than needed (oversampling) because it's easier to filter well at a
      high rate and then decimate down, and a DAC often needs samples supplied faster than your processing rate, so
      you interpolate up to it first. This module focuses on decimation; interpolation uses the same
      integrator/comb building blocks, just in the opposite order around the rate change.`,
    },
    { kind: "heading", level: 2, text: "13.2 — The structure: integrators, a rate change, then combs" },
    { kind: "prose", html: `<p>A CIC filter is <code>N</code> <strong>integrator</strong> stages (running at the high/input rate), followed
    by the rate change itself, followed by <code>N</code> matching <strong>comb</strong> (differentiator) stages
    (running at the low/output rate, for decimation). Each integrator is exactly
    <code>y[n] = y[n-1] + x[n]</code> — literally Module 12's "unstable" accumulator, reused deliberately here. Each
    comb stage is <code>y[n] = x[n] - x[n-M]</code>, a simple subtraction against a delayed copy.</p>` },
    {
      kind: "callout",
      tone: "note",
      label: "THE MODULE 12 CALLBACK, MADE PRECISE",
      html: `An individual integrator stage genuinely is unbounded on its own, exactly like Module 12's cautionary example —
      but a CIC filter always pairs every integrator with a matching comb stage after the rate change, which brings
      the growth back down. The overall cascade is a proper, bounded, stable filter, even though its individual
      pieces look exactly like the "don't do this alone" example from last module. Context matters: the same
      building block is dangerous in isolation and perfectly fine as part of a complete, balanced structure.`,
    },
    { kind: "heading", level: 2, text: "13.3 — Decimation: keeping only every R'th sample" },
    { kind: "prose", html: `<p>Decimating by a factor <code>R</code> means discarding all but every <code>R</code>'th sample — in hardware,
    a simple counter (Module 4's familiar pattern) that produces a single-cycle pulse every <code>R</code> cycles,
    used to gate whether the comb stage actually updates this cycle. This is also where this module reuses Module 10's <code>valid</code> convention again: the comb stage's output is only meaningful on the cycles that pulse
    fires, so a <code>valid_out</code> signal — high exactly on those cycles — tells downstream logic when to
    actually pay attention.</p>` },
    {
      kind: "viz",
      viz: "cicDecimate",
      config: {},
      title: "ANIMATED — DECIMATE BY 4, WITH THE BOXCAR CHECK",
      caption: "Input arrives every cycle; valid_out only pulses once every R=4. Watch the integrator climb without bound (Module 12's 'unstable' accumulator, deliberately) while the comb stage subtracts it back down — and notice each output is just the plain sum of the last 4 inputs.",
    },
    { kind: "heading", level: 2, text: "13.4 — A useful shortcut for verification: the boxcar equivalence" },
    { kind: "prose", html: `<p>A single-stage (N=1) CIC decimator is mathematically identical to a simple <code>R</code>-point "boxcar"
    sum — each output equals the plain sum of the <code>R</code> input samples since the last output. This isn't
    just a curiosity: it gives you (and this module's testbenches) an independent way to check a CIC decimator's
    correctness without tracing every integrator/comb register by hand — just sum groups of <code>R</code> inputs
    and compare.</p>` },
    { kind: "heading", level: 2, text: "13.5 — Bit growth in a CIC filter" },
    { kind: "prose", html: `<p>Because integrators accumulate without individually bounding themselves, CIC register widths need real
    headroom — the standard reference (Hogenauer's classic analysis) gives an exact formula,
    <code>N * log2(R * M)</code> extra bits beyond the input width. This module's examples use generously wide
    accumulators rather than computing that tight bound precisely — the same "safety over tightness where exact
    verification is hard" choice made in Module 11's FIR width formula.</p>` },
    {
      kind: "callout",
      tone: "stretch",
      label: "GOING FURTHER — PASSBAND DROOP AND COMPENSATION",
      html: `A CIC filter's frequency response isn't flat across its passband — it has a characteristic <code>sinc^N</code>
      shape that droops noticeably as you approach the edge of the band you actually care about, worse for higher
      <code>N</code> (more stages) and higher decimation ratios. Real designs typically follow a CIC decimator with
      a small compensation FIR filter — a short filter (reusing Module 11's structure directly) whose response is
      shaped to be the inverse of the droop, flattening the combined passband back out. Worth knowing this exists as
      a standard pairing (CIC for the heavy rate change, a short FIR for cleanup) even though this module's
      coursework stops at the bare CIC stage itself.`,
    },
    { kind: "heading", level: 2, text: "13.6 \u2014 Sizing the integrators, exactly" },
    {
      kind: "prose",
      html: `<p>Section 13.5 gives Hogenauer's formula and this module's examples then use "generously wide"
      accumulators instead. Worth being precise, because the consequence of getting it wrong is unusual.</p>
      <p>A CIC's integrators have no leak. They accumulate without bound, and the only reason the design works is
      that the comb stages subtract off what the integrators added \u2014 <em>provided the arithmetic wraps rather
      than saturates</em>.</p>
      <p>Which is the most counter-intuitive thing about a CIC: overflow is not merely tolerated, it is
      <strong>required</strong>. Two's complement wraparound is exactly the modular arithmetic that makes
      integrator-then-comb cancel. Put a saturating adder in an integrator \u2014 Module 9's coursework, applied
      with the best of intentions \u2014 and the filter stops working.</p>
      <p>The width is not a guess either. An <code>N</code>-stage CIC decimating by <code>R</code> has a gain of
      <code>R^N</code>, so it needs <code>N&middot;log2(R)</code> extra bits:</p>
      <table style="width:100%;border-collapse:collapse;font-size:13.5px;margin-top:10px">
        <tr style="color:var(--text-dim);text-align:left">
          <th style="padding:4px 8px">stages</th><th style="padding:4px 8px">rate</th>
          <th style="padding:4px 8px">gain</th><th style="padding:4px 8px">extra bits</th></tr>
        <tr><td style="padding:4px 8px">1</td><td>4</td><td>4</td><td>2</td></tr>
        <tr><td style="padding:4px 8px">1</td><td>8</td><td>8</td><td>3</td></tr>
        <tr><td style="padding:4px 8px">2</td><td>8</td><td>64</td><td>6</td></tr>
        <tr><td style="padding:4px 8px">3</td><td>32</td><td>32,768</td><td>15</td></tr>
        <tr><td style="padding:4px 8px">4</td><td>64</td><td>16,777,216</td><td>24</td></tr>
      </table>`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "One bit short is not slightly wrong",
      html: `<p>Size the accumulator from the formula, not by experiment. One bit short and the wraparound stops
      cancelling \u2014 and what comes out is not a slightly degraded signal but a sequence of large jumps
      wherever an integrator crossed a boundary the comb could not undo.</p>
      <p style="margin-bottom:0">A 4-stage decimate-by-64 needs <strong>24</strong> extra bits, which is why big
      CICs are followed by a truncation and a compensating FIR (Module 20) rather than carrying 40-bit values
      through the rest of the design.</p>`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — Cascaded integrator stages" },
    { kind: "prose", html: `<p>Two integrators chained — each one exactly Module 12's unstable accumulator, deliberately reused. On their
    own these grow without bound; that's expected and fine, since a real CIC always pairs them with comb stages.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/13-cic-filters/examples/ex1_cic_integrator_cascade.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex1_cic_integrator_cascade.vhd (core)",
      lang: "vhdl",
      source: `process (clk)
begin
    if rising_edge(clk) then
        if reset = '1' then
            integrator1 <= (others => '0');
            integrator2 <= (others => '0');
        else
            integrator1 <= integrator1 + resize(x_s, ACC_WIDTH);
            integrator2 <= integrator2 + integrator1;  -- stage 2 integrates stage 1's output
        end if;
    end if;
end process;`,
    },
    { kind: "heading", level: 2, text: "Example 2 — A single comb (differentiator) stage" },
    { kind: "prose", html: `<p><code>y[n] = x[n] - x[n-1]</code> — structurally just a 1-deep delay line feeding a subtraction, the same
    delay-line pattern from Modules 4 and 11.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/13-cic-filters/examples/ex2_cic_comb.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex2_cic_comb.vhd (core)",
      lang: "vhdl",
      source: `process (clk)
begin
    if rising_edge(clk) then
        if reset = '1' then
            x_prev <= (others => '0');
        else
            x_prev <= x_s;
        end if;
    end if;
end process;

y_s <= resize(x_s, DATA_WIDTH+1) - resize(x_prev, DATA_WIDTH+1);`,
    },
    {
      kind: "callout",
      tone: "note",
      label: "HOW THESE COMBINE",
      html: `Neither example alone is a complete, meaningful filter — Example 1 grows forever, Example 2 needs something
      meaningful feeding it. The coursework combines both, through an actual rate change, into a genuinely complete
      CIC decimator.`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH — TRY THIS YOURSELF",
      html: `Chain a third integrator stage onto Example 1 (integrator3, fed from integrator2's output, same pattern) and
      watch how much faster it grows for the same input compared to the 2-stage version — each additional stage
      makes the required register headroom (section 13.5's formula) grow accordingly. This is the concrete hardware
      cost behind choosing a higher CIC order N for better attenuation.`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — Single-Stage CIC Decimator (R=4)" },
    { kind: "prose", html: `<p><strong>Target time: ~30 minutes.</strong> One integrator, a decimate-by-4 rate change, one comb stage — a
    complete, minimal CIC filter.</p>` },
    {
      kind: "callout",
      tone: "note",
      label: "SANITY-CHECK YOURSELF WITH THE BOXCAR EQUIVALENCE",
      html: `Per section 13.4: with R=4 and inputs 1,2,3,4 then 5,6,7,8, the two outputs should simply be
      1+2+3+4=10 and 5+6+7+8=26. If your own hand-trace doesn't match that, look there before assuming the
      testbench is wrong.`,
    },
    { kind: "heading", level: 2, text: "Spec" },
    { kind: "prose", html: `<p>Inside the given process's <code>else</code> branch (after the reset check), on every clock cycle:</p>

<ol>
      <li>Compute <code>new_integrator</code> (a variable) as the current integrator plus this cycle's input.</li>
      <li>Schedule <code>integrator &lt;= new_integrator</code>.</li>
      <li>If this is the <code>R</code>'th sample since the last output (<code>decim_count = R-1</code>): reset
      <code>decim_count</code>, compute the comb output (<code>new_integrator - comb_prev</code>) into
      <code>y_reg</code>, update <code>comb_prev</code> to <code>new_integrator</code>, and pulse
      <code>valid_reg</code> high.</li>
      <li>Otherwise: increment <code>decim_count</code> and hold <code>valid_reg</code> low.</li>
    </ol>` },
    {
      kind: "callout",
      tone: "warn",
      label: "WHY A VARIABLE HERE",
      html: `<code>new_integrator</code> is deliberately a variable, not a signal — you need its NEW value usable
      immediately, in the same process execution, for the comb calculation. A signal wouldn't give you that (Module 4's core lesson, reapplied in a genuinely useful place this time).`,
    },
    {
      kind: "fileRef",
      files: [
        { path: "modules/13-cic-filters/coursework/coursework_skeleton.vhd", note: "Skeleton to edit" },
        { path: "modules/13-cic-filters/coursework/coursework_tb.vhd", note: "Self-checking testbench (don't edit)" },
      ],
    },
    {
      kind: "code",
      file: "modules/13-cic-filters/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m13", label: "Simulate your coursework attempt" },
    {
      kind: "analysis",
      exercise: "coursework_m13",
      input: "x_in",
      output: "y_out",
      reset: "reset",
      valid: "valid_out",
      model: { fn: "cicDecimate", rate: 4 },
      title: "Your decimator vs the boxcar sums it computes",
      caption:
        "Two gates matter here and both change the answer. The reset edge has to be " +
        "excluded \u2014 include it and every window shifts by one sample, turning " +
        "the correct sums of 10 and 26 into 6 and 22. And the output is only " +
        "meaningful when valid_out is high: at R=4 the design holds the previous " +
        "result for three cycles out of four, so reading every clock edge would " +
        "compare three parts stale data to one part answer. A decimator is the first " +
        "design in this course where 'sample the output every cycle' stops being " +
        "true, and the strobe is how it tells you.",
    },
    {
      kind: "checklist",
      items: [
        { id: "integrator", label: "integrator accumulates every cycle, unconditionally" },
        { id: "counter", label: "decimation counter correctly wraps every R cycles" },
        { id: "comb", label: "comb output correctly computed only on decimated cycles" },
        { id: "valid", label: "valid_out pulses high exactly on decimated cycles, low otherwise" },
      ],
    },
    {
      kind: "solution",
      files: [
        "modules/13-cic-filters/solutions/coursework_solution.vhd",
      ],
      html: `<p>Reference solution on disk at: — try it yourself first.</p>`,
    },
    { kind: "heading", level: 2, text: "Drive it with something that moves" },
    { kind: "prose", html: `<p>The testbench above checks two boxcar sums you can verify on paper, which is the right way to know the
    design is correct. It says nothing about what the design is <em>for</em>.</p>
    <p>A chirp does. It starts slow and ends fast, so one run sweeps the input across the whole band — and at
    <code>R=4</code> the new Nyquist frequency is a quarter of what it was. Everything above it has to go somewhere,
    and section 13.2's whole argument is about where.</p>` },
    {
      kind: "stimulus",
      exercise: "stim_m13",
      file: "modules/13-cic-filters/generated/cic_stim_tb.vhd",
      entity: "cic_stim_tb",
      dut: "cic_decimator",
      generics: [["DATA_WIDTH", 8], ["ACC_WIDTH", 16], ["R", 4]],
      inputWidth: 8,
      outputWidth: 16,
      resetPort: "reset",
      validPort: "valid_out",
      shape: "chirp",
      samples: 512,
      amplitude: 0.9,
      cycles: 12,
      endCycles: 200,
      seed: 20260808,
      title: "Sweep it across the band",
      caption:
        "The chirp climbs from slow to fast over 512 samples. Watch the output amplitude fall away as the input " +
        "passes the decimated Nyquist frequency — that is the comb doing its job. Then try a plain sine well " +
        "above that frequency and look at what comes out: not silence, but a slow wave that was never in the " +
        "input. That is aliasing, and it is the reason the filtering has to happen BEFORE the rate change rather " +
        "than after.",
    },
    {
      kind: "analysis",
      exercise: "stim_m13",
      input: "x_in",
      output: "y_out",
      reset: "reset",
      valid: "valid_out",
      model: { fn: "cicDecimate", rate: 4 },
      title: "512 samples instead of eight",
      caption:
        "The model sees the full-rate input and decimates alongside the design, so the two are compared only " +
        "where valid_out says there is an answer. Expect an exact match — a single-stage CIC is integer " +
        "arithmetic with nothing thrown away, so unlike M12's truncating integrator there is no bias to find " +
        "here. What the long run buys you is the frequency behaviour: the same design, the same maths, and now " +
        "you can see what it does to a signal rather than to two hand-picked windows.",
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH GOAL — OPTIONAL",
      html: `Extend your single-stage decimator to N=2: add a second integrator (fed by the first, same pattern as Example
      1) ahead of the rate change, and a second comb stage (fed by the first comb's output) after it. Re-derive the
      expected boxcar-style hand-check for a couple of R=4 test vectors before running the testbench — with two
      cascaded stages the simple "sum of R inputs" shortcut from 9.4 no longer applies directly, which is itself a
      useful thing to notice.`,
    },
  ],

  quiz: [
    {
      q: "What is the single biggest practical advantage of a CIC filter over an equivalent FIR filter for large rate changes?",
      options: [
        "It needs no clock, since the integrate-and-comb structure is purely combinational and settles within a single sample period",
        "Its frequency response is better in every respect, so a CIC can replace a FIR of any length without any loss of stopband attenuation",
        "It needs NO multipliers at all — only adders, subtractors and delay registers — which is dramatically cheaper at large rate-change ratios",
        "It is inherently more accurate, because the integrator stages carry full precision and nothing is ever rounded on the way through",
      ],
      correct: 2,
      explain:
        "A CIC filter is built from integrators (running sums) and combs (differences), so it needs only adders, subtractors and registers, with no coefficient multiplies at all. A FIR filter for a large rate change needs many taps and a multiply per tap, so the saving grows with the ratio. The price is a fixed sinc-shaped response with passband droop, which is why the CIC does not beat a FIR on response quality; it is still a clocked design.",
    },
    {
      q: "An individual CIC integrator stage, on its own, is structurally identical to which earlier example in this course?",
      options: [
        "Module 12's deliberately UNSTABLE accumulator, y[n] = y[n-1] + x[n]",
        "Module 9's saturating adder, clamped at the ends of the range",
        "Module 11's FIR filter, with its delay line and coefficient multiply",
        "Module 5's Moore FSM, whose output depends only on the stored state",
      ],
      correct: 0,
      explain:
        "A CIC integrator computes y[n] = y[n-1] + x[n], a running sum with a feedback gain of exactly 1: Module 12's unstable accumulator, which grows without limit on a constant input. The saturating adder clamps and has no feedback, and the FIR filter has no feedback at all. The CIC uses that unbounded accumulator deliberately, which is what the next question is about.",
    },
    {
      q: "Why is it acceptable for individual CIC integrator stages to be unbounded, given Module 12 flagged exactly this as dangerous?",
      options: [
        "CIC integrators use a saturating form of addition that differs from the plain accumulator in Module 12, so the state can approach the rail but never pass it",
        "It is never really acceptable: the growth is a known defect of the structure, and production designs add a saturating stage between each integrator to contain it",
        "Every integrator is paired with a matching comb after the rate change, which brings the growth back down — the cascade is bounded even when its pieces are not",
        "The growth does not matter because a CIC integrator is combinational rather than clocked, so nothing is retained between samples for it to accumulate into",
      ],
      correct: 2,
      explain:
        "Each integrator does grow without limit, but each is matched by a comb (a difference) after the rate change, and the difference of two samples of a running sum is a finite sum of inputs, whose size is bounded. As long as the registers are wide enough and use ordinary wrapping two's-complement arithmetic, the overflows inside the integrators cancel exactly in the combs, so the output is right. Saturating the integrators would break that cancellation, which is why production designs do not.",
    },
    {
      q: "What does the 'boxcar equivalence' say about a single-stage (N=1) CIC decimator?",
      options: [
        "It holds only for R=4, where the comb delay and the decimation ratio happen to coincide; at other ratios the two structures give different answers",
        "It applies to interpolation but not to decimation, because the zero-stuffing on the way up is what makes the running sum equivalent to a boxcar",
        "It is a naming convention rather than a mathematical statement, and gives no usable way to predict the filter's output from the input",
        "It is mathematically identical to a plain R-point sum of consecutive input samples — a useful independent way to check the design is correct",
      ],
      correct: 3,
      explain:
        "With N = 1 and differential delay 1, the integrator keeps a running sum S and the comb after decimation by R outputs S[mR] - S[(m-1)R], which is exactly the sum of the last R input samples. That boxcar sum is easy to compute directly in a testbench, so it gives an independent check of the CIC's output. It holds for any R and for decimation; it is a mathematical identity, not a naming convention.",
    },
    {
      q: "In the coursework, why is `new_integrator` declared as a variable rather than a signal?",
      options: [
        "There is no real reason and either would work identically; the variable is a style choice inherited from the reference design this was based on",
        "Signals cannot hold the numeric_std signed type, which is defined over variables only; a signal would have to be std_logic_vector and be converted",
        "Its new value is needed immediately, within the same process run, for the comb — a signal would not show its new value until the process next suspends",
        "A process containing an if/else structure may only assign to variables, since a signal assignment inside a branch would give the signal two drivers",
      ],
      correct: 2,
      explain:
        "In the same process run, the comb needs the integrator's NEW value, the one including this cycle's input. A signal assigned in a process still reads its old value until the process suspends, so computing the comb from `integrator` would use a value one sample stale. A variable takes its new value at once, so the comb sees it. Signals can be of type signed, and assigning a signal inside an if branch does not create two drivers.",
    },
    {
      q: "(Stretch) Why do real CIC decimator designs often follow the CIC stage with a short compensation FIR filter?",
      options: [
        "Compensation is needed on the interpolation side only, where the zero-stuffing leaves images that the CIC's nulls do not reach",
        "Because a CIC cannot change the sample rate on its own: the integrators filter and the FIR is what actually discards the surplus samples",
        "To reintroduce multipliers so the design maps onto the fabric's DSP slices, which would otherwise sit unused while the LUTs do all the work",
        "To flatten the CIC's characteristic sinc^N passband droop, which gets worse with higher order N and higher decimation ratios",
      ],
      correct: 3,
      explain:
        "A CIC's response is a sinc^N shape, which droops across the passband, and the droop is steeper for higher order N and larger decimation ratio R. A short FIR at the low output rate, with a rising response that is roughly the inverse of the droop, flattens the passband again, and it is cheap because it runs after decimation. The CIC itself already changes the rate; the FIR is there to correct its response, not to discard samples.",
    },
    {
      q: "Why must a CIC integrator use wrapping arithmetic rather than a saturating adder?",
      options: [
        "A correctly sized CIC never overflows in practice, so the saturating adder is dead logic and is left out to save the area it would occupy",
        "Saturation logic is slower, because the clamp cannot be decided until the carry has propagated the full width, and that lands on the critical path",
        "The combs cancel the integrators' growth by modular arithmetic, and two's complement wraparound IS that cancellation — saturate and the filter stops working",
        "It genuinely does not matter which is used: the comb subtracts whatever the integrator produced, so any consistent overflow behaviour cancels out",
      ],
      correct: 2,
      explain:
        "Overflow here isn't tolerated, it's required — which makes M09's saturating adder exactly the wrong thing to reach for.",
    },
    {
      q: "A 4-stage CIC decimating by 64 needs how many bits beyond the input width?",
      options: [
        "8, whatever the decimation ratio, because the comb stages remove the accumulated growth before it can reach the output word",
        "6 — one bit per stage plus a couple for safety, since each integrator can at most double the value it was given on any single sample",
        "24 — the gain is R^N = 64^4, so N*log2(R) = 4*6 extra bits, which is why big CICs are followed by a truncation and a compensating FIR",
        "It cannot be worked out in advance; the accumulator is sized by experiment, widening it until a full-scale sweep stops overflowing",
      ],
      correct: 2,
      explain:
        "A CIC with N stages, decimation R and differential delay 1 has a DC gain of R^N, so it needs N·log2(R) extra bits to hold the worst case. Here that is 4 × log2(64) = 4 × 6 = 24 bits beyond the input width. Each integrator can grow far more than one bit, since it is an unbounded running sum, and the combs bring the growth back only for the output value, not for the registers inside, which all need the full width.",
    },
  ],
};

export default M13;
