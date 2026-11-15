/* ============================================================
   Module 12 — IIR Filters & Stability

   Generated from the legacy app.js by tools/migrate_module.py,
   then verified against the original by tools/verify_migration.py.
   Safe to hand-edit from here on; re-running the converter would
   overwrite it.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M12: ModuleInput = {
  id: "m12",
  index: 12,
  group: "DSP CORE",
  title: "IIR Filters & Stability",
  tagline: "The first filter with real feedback — and the first module where getting the math wrong doesn't just give a bad answer, it can genuinely blow up.",

  theory: [
    { kind: "heading", level: 2, text: "12.1 — What makes a filter \"IIR\"" },
    { kind: "prose", html: `<p>An Infinite Impulse Response filter's output depends on past <em>outputs</em> as well as past inputs:</p>` },
    {
      kind: "code",
      name: "iir_equation.txt",
      lang: "vhdl",
      source: `y[n] = b0*x[n] + b1*x[n-1] + ... - a1*y[n-1] - a2*y[n-2] - ...`,
    },
    { kind: "prose", html: `<p>That <code>y[n-1]</code> term — feedback — is the entire difference from Module 11's FIR filters, and it
    changes everything. A single impulse into an IIR filter can, in principle, ring on forever (hence "infinite"),
    because each output partly depends on the previous one, which depended on the one before that, indefinitely.</p>` },
    {
      kind: "callout",
      tone: "foundation",
      label: "FOUNDATIONS: READING x[n] / y[n-1] NOTATION",
      html: `If the bracket notation feels unfamiliar after a while away from it: <code>x[n]</code> just means "the input
      sample at the current clock cycle," and <code>x[n-1]</code> means "the input sample from one clock cycle ago"
      — <code>n</code> is simply a sample counter, not a physical time value. This is exactly the same idea as
      Module 4's shift register (each stage holds an progressively older sample) and Module 11's tapped delay line —
      the only new piece here is that the equation now also reaches backward into its own <em>output</em> history
      (<code>y[n-1]</code>, <code>y[n-2]</code>, ...), which requires a register on the output path feeding back
      into the same computation that produced it, rather than a separate delay line for inputs only.`,
    },
    { kind: "heading", level: 2, text: "12.2 — Why bother with IIR at all" },
    { kind: "prose", html: `<p>The payoff: IIR filters can achieve a given frequency response using dramatically fewer coefficients (and
    therefore fewer multipliers) than an equivalent FIR filter would need. The cost: stability is no longer
    automatic. Module 11 never had to think about this — FIR filters are unconditionally stable by construction, no
    feedback path to go wrong. IIR filters can genuinely diverge if you're not careful, which is exactly this
    module's central concern.</p>` },
    { kind: "heading", level: 2, text: "12.3 — A multiplier-free stable IIR: the leaky integrator" },
    { kind: "prose", html: `<p>This module's Example 1 uses a genuinely common, hardware-cheap structure — no multiplier needed at all:</p>` },
    {
      kind: "code",
      name: "leaky_integrator_eq.txt",
      lang: "vhdl",
      source: `y[n] = y[n-1] + (x[n] - y[n-1]) >> SHIFT`,
    },
    { kind: "prose", html: `<p>Each cycle, <code>y</code> moves a <code>SHIFT</code>-determined fraction of the remaining distance toward
    <code>x</code> — classic exponential smoothing. Because the feedback "gain" here is strictly less than 1 (a
    right-shift by any positive amount always shrinks the difference), this filter is guaranteed to converge,
    never diverge, for any input.</p>` },
    {
      kind: "viz",
      viz: "iirStability",
      config: {},
      title: "INTERACTIVE — THE POLE, AND WHAT IT DOES TO THE RESPONSE",
      caption: "Move SHIFT and watch both plots at once: the step response settles at a different speed, and the pole slides along the real axis. Larger SHIFT pushes the pole toward z=1 — smoother and slower. Reach z=1 exactly and you have Example 2's unstable accumulator, which never settles at all.",
    },
    { kind: "heading", level: 2, text: "12.4 — What instability actually looks like" },
    { kind: "prose", html: `<p>Example 2 shows the other side, deliberately: <code>y[n] = y[n-1] + x[n]</code>, with an implicit feedback
    gain of exactly 1 — nothing pulling it back toward a stable value. For any nonzero constant input, this grows
    without bound. In a fixed-width register, "without bound" doesn't mean an error or a warning — it means the
    exact same silent wraparound danger from Module 4's counter, now happening because of a poorly-designed filter
    rather than an intentionally free-running count.</p>` },
    {
      kind: "callout",
      tone: "warn",
      label: "A REAL, PRACTICAL DANGER",
      html: `This isn't just a toy concern. Quantizing an IIR filter's coefficients for fixed-point hardware can push a
      filter that was comfortably stable in ideal (infinite-precision) math into instability, or introduce small
      persistent oscillations called <strong>limit cycles</strong> even with zero input — a genuine, well-documented
      fixed-point IIR gotcha, in the same family as this course's earlier flagged corner cases (Module 9's -1x-1
      multiply, Module 4's counter wraparound).`,
    },
    { kind: "heading", level: 2, text: "12.5 — Direct Form I vs Direct Form II" },
    { kind: "prose", html: `<p>Two standard ways to structure a general IIR filter. <strong>Direct Form I</strong> keeps entirely separate
    delay lines for the feedforward (x) and feedback (y) paths:</p>` },
    {
      kind: "code",
      name: "direct_form_1_concept.vhd",
      lang: "vhdl",
      source: `-- Direct Form I (conceptual) — separate delay lines for x and y
-- feedforward: x[n], x[n-1], x[n-2], ... each needs its own register
-- feedback:    y[n-1], y[n-2], ...      each ALSO needs its own register`,
    },
    { kind: "prose", html: `<p><strong>Direct Form II</strong> observes that, mathematically, you can rearrange the computation so both
    paths share a <em>single</em> delay line — for a 2nd-order filter, that's the difference between needing 4
    delay registers (DF-I) and needing just 2 (DF-II). This is a genuine resource-saving restructuring, not just an
    academic alternative — worth knowing the name and the idea exists, even though this module's worked examples
    stick to simpler 1st-order structures where the distinction doesn't yet bite.</p>` },
    { kind: "heading", level: 2, text: "12.6 — Rounding inside the feedback loop" },
    { kind: "prose", html: `<p>Recall Module 11's FIR filters only ever needed to round <em>once</em>, at the very final output. IIR is
    different: <code>y[n-1]</code> is a genuinely <strong>stored</strong> register value that feeds back into the
    next calculation — it must already be at its final, fixed width before that happens. You can't defer rounding
    to "the end" the way FIR could, because for IIR, there effectively isn't a single end; every cycle's output
    becomes part of the next cycle's input.</p>` },
    {
      kind: "callout",
      tone: "stretch",
      label: "GOING FURTHER — STABILITY IN TERMS OF POLES",
      html: `<p style="margin-bottom:10px;">The rigorous version of "is this filter stable" comes from the z-transform:
      write the filter's transfer function <code>H(z)</code> as a ratio of polynomials in <code>z</code>, and its
      <strong>poles</strong> (the roots of the denominator) determine stability. A causal IIR filter is stable if
      and only if every pole lies strictly <strong>inside the unit circle</strong> in the complex z-plane (magnitude
      &lt; 1). This module's leaky integrator has exactly one pole, at <code>z = 1 - 2^(-SHIFT)</code> — always
      inside the unit circle for any positive SHIFT, which is the formal reason Example 1 is guaranteed stable.</p>
      <p style="margin-bottom:0;">Example 2's unstable accumulator, by contrast, has its pole sitting exactly
      <em>on</em> the unit circle (<code>z = 1</code>) — the marginal, "any nonzero constant input grows forever"
      case this module demonstrates directly. Fixed-point coefficient quantization (8.4's warning callout) is
      dangerous precisely because rounding a coefficient can nudge a pole from just inside the unit circle to just
      outside it, without the design ever "looking" unstable in the original, infinite-precision math.</p>`,
    },
    { kind: "heading", level: 2, text: "12.8 \u2014 What feedback does to noise" },
    {
      kind: "prose",
      html: `<p>An IIR filter recirculates everything, including its own rounding error. A FIR filter's
      quantisation noise passes through once; an IIR's goes round and round.</p>
      <p>For the leaky integrator, with a pole at <code>a = 1 &minus; 2<sup>&minus;K</sup></code>, the noise power
      is multiplied by <code>1/(1 &minus; a&sup2;)</code>:</p>
      <table style="width:100%;border-collapse:collapse;font-size:13.5px;margin-top:10px">
        <tr style="color:var(--text-dim);text-align:left">
          <th style="padding:4px 8px">K</th><th style="padding:4px 8px">pole</th>
          <th style="padding:4px 8px">noise gain</th><th style="padding:4px 8px">in dB</th>
          <th style="padding:4px 8px">time constant</th></tr>
        <tr><td style="padding:4px 8px">1</td><td>0.500</td><td>1.33&times;</td><td>1.25 dB</td><td>~2 samples</td></tr>
        <tr><td style="padding:4px 8px">2</td><td>0.750</td><td>2.29&times;</td><td>3.59 dB</td><td>~4</td></tr>
        <tr><td style="padding:4px 8px">3</td><td>0.875</td><td>4.27&times;</td><td>6.30 dB</td><td>~8</td></tr>
        <tr><td style="padding:4px 8px">4</td><td>0.938</td><td>8.26&times;</td><td>9.17 dB</td><td>~16</td></tr>
        <tr><td style="padding:4px 8px">6</td><td>0.984</td><td>32.3&times;</td><td>15.09 dB</td><td>~64</td></tr>
      </table>`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "The smoother you make it, the noisier it gets",
      html: `<p>Read that as a trade rather than a table. Every step of <code>K</code> doubles the time constant
      \u2014 more smoothing, which is what you wanted \u2014 and costs roughly 3 dB of dynamic range, because the
      pole moves closer to the unit circle and the loop holds onto its own rounding error for longer.</p>
      <p>At <code>K = 6</code> you have given away 15 dB, two and a half bits, to a design that looks from the
      outside like it merely got gentler.</p>
      <p style="margin-bottom:0">The fix is the same as everywhere else: carry the state at higher precision than
      the data. Roughly <code>K/2</code> extra fractional bits on the accumulator recovers almost all of it \u2014
      and Module 9 says why they must be <em>rounded</em> rather than truncated, because a truncation bias inside
      a feedback loop does not average away. It accumulates towards a DC offset.</p>`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — Stable: the leaky integrator" },
    { kind: "prose", html: `<p>A genuinely common, multiplier-free 1st-order IIR lowpass filter. The first entity in this course with real
    feedback — <code>y[n-1]</code> directly used to compute <code>y[n]</code>.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/12-iir-filters/examples/ex1_iir_leaky_integrator.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex1_iir_leaky_integrator.vhd (core)",
      lang: "vhdl",
      source: `diff    <= resize(x_s, DATA_WIDTH+1) - y_reg;
shifted <= shift_right(diff, SHIFT);

process (clk)
begin
    if rising_edge(clk) then
        if reset = '1' then
            y_reg <= (others => '0');
        else
            y_reg <= y_reg + shifted;
        end if;
    end if;
end process;`,
    },
    { kind: "run", exercise: "ex1_iir_leaky", label: "Simulate this example" },
    {
      kind: "analysis",
      exercise: "ex1_iir_leaky",
      input: "x_in",
      output: "y_out",
      reset: "reset",
      model: { fn: "iirLeaky", alpha: 0.25 },
      title: "Your integrator vs the exponential it approximates",
      caption:
        "SHIFT=2 means alpha = 1/4, so the ideal response to a step of 100 is " +
        "25, 43.75, 57.81, 68.36, 76.27. Your hardware produces 25, 43, 57, 67, 75. " +
        "The testbench calls that a PASS \u2014 correctly, because those ARE the right " +
        "values for this design. But the gap is real and it is not random: every " +
        "sample is LOW, because a right shift discards the bits it shifts out rather " +
        "than rounding. Watch the bias figure: it is negative, and a negative bias " +
        "is the signature of truncation. Rounding instead of truncating would halve " +
        "the error and centre it on zero, at the cost of an adder.",
    },
    { kind: "heading", level: 2, text: "Example 2 — Unstable: the pure accumulator" },
    { kind: "prose", html: `<p>The deliberate cautionary counterpart: feedback gain of exactly 1, nothing pulling it back. Deliberately
    small (5-bit) width so you can watch it wrap around within a handful of cycles.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/12-iir-filters/examples/ex2_iir_unstable_accumulator.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex2_iir_unstable_accumulator.vhd (core)",
      lang: "vhdl",
      source: `process (clk)
begin
    if rising_edge(clk) then
        if reset = '1' then
            y_reg <= (others => '0');
        else
            y_reg <= y_reg + x_s;  -- no resize, no headroom — WILL wrap
        end if;
    end if;
end process;`,
    },
    { kind: "run", exercise: "ex2_iir_unstable", label: "Simulate this example" },
    {
      kind: "analysis",
      exercise: "ex2_iir_unstable",
      input: "x_in",
      output: "y_out",
      reset: "reset",
      model: { fn: "runningSum" },
      title: "What an accumulator cannot do",
      caption:
        "The ideal here is a plain running sum, which for a constant input of 5 " +
        "climbs forever: 5, 10, 15, 20, 25. Your 5-bit register cannot hold 20. It " +
        "wraps to -12 and the two traces separate permanently \u2014 not by a " +
        "rounding error but by a full 32, the width of the number space. This is the " +
        "one case in the course where the hardware is SUPPOSED to diverge from the " +
        "model, and seeing the moment it happens is the point. An integrator with no " +
        "leak has a pole exactly on the unit circle: mathematically marginal, and in " +
        "fixed point simply unusable without saturation or a bounded input.",
    },
    {
      kind: "callout",
      tone: "note",
      label: "RUN BOTH, BACK TO BACK",
      html: `Worth doing deliberately: run Example 1 and Example 2 one after another and watch how differently they behave
      for a similar constant input — one settles, one grows until it wraps. That contrast is section 12.2's whole
      point, made visible rather than just asserted.`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH — TRY THIS YOURSELF",
      html: `Try several different values of <code>SHIFT</code> on Example 1 (say 2, 4, and 8) against the same step input,
      and compare how quickly <code>y</code> approaches the input value in each case. A larger SHIFT means a smaller
      feedback fraction each cycle — a pole closer to <code>z = 1</code> (see the theory tab) — which should settle
      noticeably slower. This is the leaky integrator's version of a "time constant," directly tunable by a single
      generic.`,
    },
    { kind: "heading", text: "Beyond five steps: 512 samples of noise", level: 2 },
    { kind: "prose", html: "<p>The step response above shows the filter converging, and the truncation error reaches about 1.4 LSB over five samples. That is a small sample of a small signal. The interesting question is what the error does over a long run of a signal that uses the whole input range.</p><p>This drives 512 samples of full-scale pseudo-random noise, seeded so the run reproduces exactly.</p>" },
    {
      kind: "stimulus",
      exercise: "stim_m12",
      file: "modules/12-iir-filters/generated/iir_stim_tb.vhd",
      entity: "iir_stim_tb",
      dut: "iir_leaky_integrator",
      generics: [["DATA_WIDTH", 8], ["SHIFT", 2]],
      inputWidth: 8,
      outputWidth: 9,
      resetPort: "reset",
      shape: "prbs",
      samples: 512,
      amplitude: 0.9,
      cycles: 1,
      endCycles: 200,
      seed: 20260808,
      title: "Drive it with whatever you like",
      caption:
        "Change the signal and press GENERATE + RUN. Noise at full scale is the worst case for a truncating IIR, because the rounding error enters the state and influences every sample after it \u2014 watch the bias. Then try a step and compare against the five-sample run above, or a slow sine to see the filter tracking rather than converging.",
    },
    {
      kind: "callout",
      tone: "note",
      label: "About the verdict line",
      html:
        "<p>This run reports <em>\u201cFinished, but no PASS/FAIL markers found\u201d</em>, and that is correct rather than a fault. A generated sweep contains no assertions \u2014 it has nothing to compare against, because the whole point is that the ideal answer lives in the analysis below rather than in the testbench. Correctness is still being checked; it is just checked by the panel underneath instead of by <code>report</code> statements.</p>",
    },
    {
      kind: "analysis",
      exercise: "stim_m12",
      input: "x_in",
      output: "y_out",
      reset: "reset",
      model: { fn: "iirLeaky", alpha: 0.25 },
      title: "512 samples instead of ten",
      caption:
        "An IIR feeds its own output back, so a truncation error is not a one-off \u2014 it enters the state and influences every sample after it. Compare the bias here with the five-step run above: a systematic downward error, sustained over hundreds of samples, is what a design review means by \u201cthis filter has a DC offset\u201d. Rounding instead of truncating would centre it near zero for the cost of one adder, and that trade is the whole lesson of this module.",
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — Saturating Accumulator" },
    { kind: "prose", html: `<p><strong>Target time: ~30 minutes.</strong> Takes Example 2's unstable accumulator and adds saturation,
    reusing Module 9's saturating-adder technique — now applied inside a feedback loop rather than to two
    independent inputs.</p>` },
    {
      kind: "callout",
      tone: "warn",
      label: "IMPORTANT NUANCE — READ BEFORE STARTING",
      html: `Saturating this accumulator does <strong>not</strong> make it stable in the true DSP sense. It only prevents
      the dangerous silent-wraparound glitch from Example 2 — the value gets safely stuck at the rail instead of
      flipping to a huge value of the opposite sign. A filter that needs genuine stability should still be designed
      with feedback gain below 1 (like Example 1). Saturation is a safety net, not a design strategy — this
      exercise is about the technique, not a recommendation to build unstable filters on purpose.`,
    },
    { kind: "heading", level: 2, text: "Spec" },
    { kind: "prose", html: `<p>Same saturation logic as Module 9's coursework — max/min clamping around a wide sum used only to detect
    overflow — but now writing back into the feedback register <code>y_reg</code> instead of a plain combinational
    output. The wide sum (<code>sum_wide</code>, combining the current <code>y_reg</code> and <code>x_in</code>) is
    given; implement the clamping.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/12-iir-filters/coursework/coursework_skeleton.vhd", note: "Skeleton to edit" },
        { path: "modules/12-iir-filters/coursework/coursework_tb.vhd", note: "Self-checking testbench (don't edit)" },
      ],
    },
    {
      kind: "code",
      file: "modules/12-iir-filters/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m12", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "normal", label: "in-range accumulation passes through correctly" },
        { id: "possat", label: "positive overflow correctly saturates to the max value" },
        { id: "staysat", label: "stays saturated on repeated overflowing input" },
        { id: "recover", label: "correctly leaves saturation once back in range, and negative saturation also works" },
      ],
    },
    {
      kind: "solution",
      files: [
        "modules/12-iir-filters/solutions/coursework_solution.vhd",
      ],
      html: `<p>Reference solution on disk at: — try it yourself first.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH GOAL — OPTIONAL",
      html: `Combine this coursework with Example 1: add a genuine feedback-gain-below-1 term (a right-shifted difference,
      exactly like the leaky integrator) alongside your saturation logic, so the design is BOTH genuinely stable
      (by construction, per the theory tab's pole discussion) AND protected against any transient fixed-point
      overflow on the way there. Confirm both properties hold — settles to a steady value for a constant input, and
      never wraps even with an aggressively large input step.`,
    },
  ],

  quiz: [
    {
      q: "What is the defining structural difference between an IIR filter and a FIR filter?",
      options: [
        "An IIR filter's output depends on past OUTPUTS through feedback, not just past inputs — a FIR filter only ever looks at past inputs",
        "An IIR filter is limited to first order, because a second feedback path would create a combinational loop the synthesiser cannot break",
        "An IIR filter multiplies its samples by coefficients, whereas a FIR filter sums delayed copies directly and needs no multiplier at all",
        "There is no structural difference; the two names describe the same delay-line-and-multiplier arrangement from different points of view",
      ],
      correct: 0,
      explain:
        "Feedback is the defining feature: y[n] depends on y[n-1], so an impulse keeps circulating and the response can go on for ever. A FIR filter only combines delayed inputs, so its impulse response ends after as many samples as it has taps. Both use multipliers and adders.",
    },
    {
      q: "Why is Example 1's leaky integrator guaranteed to converge (never diverge) for any input?",
      options: [
        "Because the state is 8 bits wide, and any accumulator narrower than the product width saturates before it can run away from the input",
        "Its feedback gain — the effect of y[n-1] on y[n] — is strictly less than 1, and a right-shift always shrinks the difference between x and y",
        "Because the loop uses a shift rather than a multiplier, and a shift cannot produce a value larger than the one it was given",
        "Convergence is not in fact guaranteed: whether the state settles depends on the input, and a sustained full-scale input will walk it to the rail",
      ],
      correct: 1,
      explain:
        "The update is y += (x - y) >> K, which is y[n] = (1 - 2^-K) y[n-1] + 2^-K x[n]. The feedback gain 1 - 2^-K is below 1 for every K >= 1, so the pole sits inside the unit circle and the gap between y and a constant x shrinks every sample. With truncation the last few LSB of that gap can stall, but y never runs away from x.",
    },
    {
      q: "What's the practical difference between Direct Form I and Direct Form II for implementing a general IIR filter?",
      options: [
        "DF-I is the FIR arrangement and DF-II the IIR one, so the choice follows from whether the design has feedback rather than being free",
        "There is no difference worth caring about; the names are interchangeable and tools will restructure either into whatever the fabric prefers",
        "DF-II restructures the computation so both paths share one delay line, needing fewer registers than DF-I's separate lines for the same order",
        "They compute genuinely different results: DF-II applies the feedback before the feedforward taps, which shifts the filter's phase response",
      ],
      correct: 2,
      explain:
        "Direct Form I keeps one delay line for the inputs and another for the outputs. Direct Form II reorders the same transfer function so one delay line feeds both the feedback and the feedforward taps, which is the minimum number of registers for that order. In exact arithmetic they compute the same thing; in fixed point DF-II's internal node can need more headroom.",
    },
    {
      q: "Why can't an IIR filter defer rounding to 'the very end,' the way Module 11's FIR filters could?",
      options: [
        "Rounding inside a process that contains feedback is a language rule violation, because the rounded value would need two drivers in one cycle",
        "y[n-1] is a stored register that feeds the NEXT calculation, so it must already be at its final width — there is no single 'end' to defer to",
        "The concern applies to Direct Form II, where the two paths share a delay line, but not to Direct Form I, which can round at its output stage",
        "An IIR filter needs no rounding at all: the feedback path is a shift, and a shift discards low bits without introducing any error to round",
      ],
      correct: 1,
      explain:
        "In a FIR every product feeds one final sum, so you can keep full precision to the end and round once. In an IIR the output is stored and fed back into the next sample, so whatever width y[n-1] is stored at, it stays at. Rounding has to happen inside the loop, every cycle, and the feedback then shapes its error, which is what the noise-gain question is about.",
    },
    {
      q: "In the coursework, saturating the accumulator keeps its output inside the representable range. Why does that still not make it a stable filter?",
      options: [
        "Saturation makes instability worse rather than better, because clamping introduces a nonlinearity that can push a marginal loop into oscillation",
        "Saturation only prevents the wraparound glitch by clamping at the rails; it does nothing about a feedback gain of 1 having nothing to pull it back",
        "Saturating logic is not synthesisable, so the clamp exists in simulation only and the real hardware would still wrap on the first overflow",
        "It does make it stable: a filter whose state cannot leave the representable range satisfies the definition of bounded-input bounded-output stability",
      ],
      correct: 1,
      explain:
        "This filter's pole is at exactly z = 1, so a constant input still drives the state steadily towards a rail. Saturation stops the wraparound glitch, but the output then sits at the rail, no longer related to the input. Its output is bounded only because the arithmetic ran out of range. BIBO stability is a property of the linear filter, and that filter still has nothing pulling it back.",
    },
    {
      q: "(Stretch) In z-transform terms, a causal IIR filter is stable if and only if:",
      options: [
        "Every pole of its transfer function lies strictly inside the unit circle",
        "Its transfer function has no zeros outside the unit circle",
        "Every coefficient in the feedback path is positive and less than one",
        "It is implemented in Direct Form II rather than Direct Form I",
      ],
      correct: 0,
      explain:
        "A causal filter's impulse response is a sum of terms p^n, one for each pole p. Those terms die away only if |p| < 1 for every pole; a single pole on or outside the unit circle gives a term that never decays, or grows. Zeros shape the response but do not affect stability.",
    },
    {
      q: "You increase K in the leaky integrator from 2 to 6 to get more smoothing. What else changes?",
      options: [
        "DC gain rises in proportion to K, so a constant input settles to six times its old value and the output has to be scaled back down afterwards",
        "Nothing but the time constant: K sets how many samples the average spans, and the arithmetic inside the loop is otherwise unaffected by it",
        "The filter becomes unstable, since a shift of 6 puts the pole outside the unit circle and the state grows without bound on a constant input",
        "Noise gain rises from 2.3x to 32x — about 11.5 dB given away, because the pole moves nearer the unit circle and the loop holds its error longer",
      ],
      correct: 3,
      explain:
        "The pole is at z = 1 - 2^-K. Rounding noise injected into the loop each cycle reaches the output with power gain 1/(1 - (1 - 2^-K)^2): about 2.3 at K = 2 and 32 at K = 6, 14 times more, or about 11.5 dB. DC gain stays 1 and the filter stays stable. The fix is extra fractional bits on the state, rounded rather than truncated: a truncation bias inside a feedback loop builds up into a DC offset instead of averaging away.",
    },
  ],
};

export default M12;
