/* ============================================================
   Module 19 — Filter Design: Where Coefficients Come From

   The largest remaining hole in the DSP half. M11 introduced [1,2,1] as
   if it had always existed, M12 gave an alpha, M32 reused M11's kernel.
   Nothing anywhere said where a coefficient comes from, which means the
   course taught filter IMPLEMENTATION and called it filters.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M19: ModuleInput = {
  id: "m19",
  index: 19,
  group: "DSP CORE",
  title: "Filter Design: Where Coefficients Come From",
  tagline:
    "Every filter so far arrived with its numbers already chosen. This is the part that chooses them — and the part that decides whether the thing you build can possibly work.",

  theory: [
    { kind: "heading", level: 2, text: "19.1 — The question nobody asked yet" },
    {
      kind: "prose",
      html: `<p>Module 11 built a FIR filter with coefficients <code>[1, 2, 1]</code>. Module 12 used an alpha of
      1/4. Module 32 reused Module 11's kernel. In every case the numbers arrived from somewhere off-stage.</p>
      <p>That is not a small omission. Choosing coefficients is where a filter is actually designed; everything
      this course has done with them is <em>implementation</em>. And the two halves fail differently: a bad
      implementation gives wrong answers, and a bad design gives right answers to the wrong question — which by
      now should sound familiar.</p>`,
    },
    { kind: "heading", level: 2, text: "19.2 — Specifying a filter, which is four numbers" },
    {
      kind: "prose",
      html: `<p>Before any method, you have to say what you want. A lowpass specification is four numbers and a
      picture:</p>
      <ul>
        <li><strong>Passband edge</strong> <code>fp</code> — below this, the signal must survive.</li>
        <li><strong>Stopband edge</strong> <code>fs</code> — above this, it must be gone.</li>
        <li><strong>Passband ripple</strong> <code>&delta;p</code> — how much variation you will tolerate in the
        part you are keeping, usually quoted in dB.</li>
        <li><strong>Stopband attenuation</strong> <code>As</code> — how far down "gone" has to be.</li>
      </ul>
      <p>The gap between <code>fp</code> and <code>fs</code> is the <strong>transition width</strong>, and it is
      the expensive one. Halving it roughly doubles the number of taps. There is no filter with a vertical edge,
      and asking for one is how people end up with a 400-tap design for a job that needed 30.</p>`,
    },
    {
      kind: "callout",
      tone: "foundation",
      label: "Kaiser's estimate — how many taps before you start",
      html: `<p>For a windowed or equiripple FIR, the tap count comes out of the specification directly:</p>
      <p style="text-align:center;font-family:var(--font-mono)">
        N &asymp; (As &minus; 8) / (2.285 &middot; &Delta;&omega;)
      </p>
      <p>where <code>As</code> is stopband attenuation in dB and <code>&Delta;&omega;</code> is the transition
      width in radians per sample (<code>2&pi;</code> times the width as a fraction of <code>fs</code>).</p>
      <p style="margin-bottom:0">Sixty dB of attenuation with a transition of 0.05·fs gives about 66 taps. Worth
      doing on the back of an envelope <em>before</em> committing to an architecture, because 66 taps at one
      sample per clock is 66 DSP blocks, and that is a different design from the 8-tap filter you were
      imagining.</p>`,
    },
    { kind: "heading", level: 2, text: "19.3 — The windowed sinc, which you can do by hand" },
    {
      kind: "prose",
      html: `<p>Start from what you want and work backwards. A perfect lowpass passes everything below
      <code>fc</code> unchanged and blocks everything above — a rectangle in the frequency domain. The inverse
      transform of a rectangle is a <strong>sinc</strong>:</p>
      <p style="text-align:center;font-family:var(--font-mono)">
        h[n] = 2&middot;fc &middot; sinc(2&middot;fc&middot;n)
      </p>
      <p>Two problems, both fatal and both fixable. It is infinitely long, and it is centred on zero so it needs
      future samples. Truncate it to <code>N</code> taps and shift it right by <code>(N-1)/2</code>, and both
      problems go away — the shift costs a delay of half the filter's length and nothing else.</p>
      <p>Truncating, though, is exactly Module 18's rectangular window. Chopping the sinc off abruptly puts a
      discontinuity in it, and the transform of a discontinuity has energy everywhere: ripple in the passband and
      a stopband that never gets better than about &minus;21 dB however many taps you add. So multiply by a proper
      window, for precisely the reason Module 18 gives.</p>`,
    },
    {
      kind: "viz",
      viz: "filterDesign",
      config: {},
      title: "INTERACTIVE — DESIGN ONE, AND WATCH THE KNOBS FIGHT",
      caption:
        "Every coefficient here is computed by the same recipe the coursework asks you to follow by hand. Turn " +
        "the window off to see what truncation alone does, then add taps and notice the stopband does not " +
        "improve \\u2014 only the transition sharpens.",
    },
    {
      kind: "callout",
      tone: "warn",
      label: "Two things this diagram teaches that are easy to get backwards",
      html: `<p><strong>Taps sharpen the transition. The window sets the stopband.</strong> They are almost
      independent, and confusing them is the standard way to waste a week: adding taps to fix poor stopband
      attenuation does nothing at all, because the sidelobe level is a property of the window.</p>
      <p style="margin-bottom:0"><strong>The cutoff of a windowed sinc is the half-<em>amplitude</em>
      point</strong> — &minus;6 dB, not the &minus;3 dB an analogue filter would give you. A design that
      measures &minus;6 dB at its stated cutoff is correct, and looks wrong to anyone expecting analogue
      conventions.</p>`,
    },
    { kind: "heading", level: 2, text: "19.4 — Equiripple, and why it is what tools actually use" },
    {
      kind: "prose",
      html: `<p>A windowed sinc is easy and slightly wasteful. Its error is largest near the transition and tiny
      far into the stopband — and every dB of that unnecessary far-out attenuation was paid for in taps.</p>
      <p>The <strong>Parks-McClellan</strong> algorithm (also called Remez exchange, or just "equiripple")
      distributes the error evenly instead: the same ripple everywhere in the passband, the same everywhere in the
      stopband. Spreading it evenly means the worst case is as small as it can be, which is why an equiripple
      design typically needs 20-30% fewer taps than a windowed sinc for the same specification.</p>
      <p>It is also iterative and numerical — it does not reduce to a formula you can evaluate by hand — which is
      why this module teaches the windowed sinc and <em>names</em> Parks-McClellan. In practice you call
      <code>scipy.signal.remez</code> or MATLAB's <code>firpm</code>, and what matters is knowing what the
      function is doing and why its answer beats yours.</p>`,
    },
    { kind: "heading", level: 2, text: "19.5 — IIR: borrowing from analogue" },
    {
      kind: "prose",
      html: `<p>Module 12's IIR filters got their coefficients from nowhere too. The standard route is to design an
      <em>analogue</em> filter, where a century of theory already exists, and convert it.</p>
      <ul>
        <li><strong>Butterworth</strong> — maximally flat passband, gentle rolloff.</li>
        <li><strong>Chebyshev I</strong> — ripple in the passband, sharper rolloff for the same order.</li>
        <li><strong>Chebyshev II</strong> — ripple in the stopband instead.</li>
        <li><strong>Elliptic</strong> — ripple in both, and the sharpest transition of the lot for a given
        order.</li>
      </ul>
      <p>The conversion is the <strong>bilinear transform</strong>, which maps the analogue s-plane onto the
      digital z-plane in a way that guarantees a stable analogue filter stays stable — the entire left half plane
      folds inside the unit circle, which is Module 12's stability criterion arriving from the other direction.</p>`,
    },
    {
      kind: "callout",
      tone: "note",
      label: "Prewarping, and the reason your cutoff moved",
      html: `<p>The bilinear transform compresses an infinite frequency axis into a finite one, so frequencies are
      not preserved: the mapping is <code>&omega;_digital = 2&middot;arctan(&omega;_analogue&middot;T/2)</code>.
      Near DC it barely matters, and near <code>fs/2</code> it matters enormously.</p>
      <p style="margin-bottom:0">The fix is to <strong>prewarp</strong> — design the analogue prototype at a
      deliberately wrong frequency, chosen so the warping lands it where you wanted. Every filter-design library
      does this for you, and every library also has an issue tracker containing someone asking why their 0.4·fs
      cutoff came out at 0.35.</p>`,
    },
    { kind: "heading", level: 2, text: "19.6 — What quantisation does to a design" },
    {
      kind: "prose",
      html: `<p>You now have coefficients as real numbers. The hardware wants integers, and rounding them is not
      a rounding error — it is a <em>different filter</em>.</p>
      <p>For a FIR this is mild. The response wobbles a little, the stopband floor rises to roughly the
      coefficient quantisation level, and nothing catastrophic happens. Rule of thumb: coefficient word length
      sets a stopband floor near <code>6&middot;B</code> dB, so 12-bit coefficients cannot deliver 80 dB of
      stopband no matter how many taps you use.</p>
      <p>For an IIR it is dangerous. Coefficients set <em>pole positions</em>, and Module 12 established that a
      pole outside the unit circle means an unstable filter. Round a coefficient and the pole moves. For a
      high-order filter with poles clustered near the unit circle, the movement can be enough to push one
      outside — and a filter that was stable in floating point oscillates in fixed point.</p>`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "Which is why nobody builds a high-order direct-form IIR",
      html: `<p>In a direct-form implementation every pole depends on every coefficient, so the sensitivity
      compounds with order. An 8th-order filter can be unusable at 16-bit coefficients while being perfectly well
      behaved in double precision.</p>
      <p>The standard answer is to factor it into <strong>cascaded biquads</strong> — second-order sections, each
      with one pole pair. Each section's poles depend only on its own two coefficients, so quantisation error
      stays local instead of compounding. It is the same total arithmetic, arranged so that being slightly wrong
      is survivable.</p>
      <p style="margin-bottom:0">This is why every IIR design tool outputs second-order sections rather than one
      long coefficient list, and why <code>scipy</code> calls the format <code>sos</code>.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "Try this yourself",
      html: `<p>Design the coursework filter in Python with <code>scipy.signal.firwin(9, 0.5)</code> and compare
      the coefficients to the ones you derived by hand. They should agree to within rounding — and if they don't,
      one of you has a different convention for what "cutoff" means, which is itself worth chasing down.</p>
      <p style="margin-bottom:0">Then run <code>scipy.signal.remez</code> for the same specification and count
      how many fewer taps it needs.</p>`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "The design IS the example" },
    {
      kind: "prose",
      html: `<p>There is no separate worked design here, because the coursework is one — and unlike every other
      module, the answer is not given to you in a skeleton with the interesting part removed. The interesting
      part is all there is.</p>
      <p>What the interactive figure above provides is the same recipe, computed live, so you can check your
      arithmetic as you go and see what each decision costs before you commit to it.</p>`,
    },
    {
      kind: "callout",
      tone: "foundation",
      label: "A testbench that checks a specification",
      html: `<p>The coursework's testbench is unlike any other in this course. It does not compare your output
      against a table of expected samples — it <strong>measures the filter's frequency response</strong> and
      checks it against the spec.</p>
      <p>Three frequencies, each with an exact integer test sequence and no sine table needed:</p>
      <ul>
        <li><strong>DC</strong> — drive a constant. The steady output is the input times the sum of the
        coefficients.</li>
        <li><strong>fs/4</strong> — drive <code>A, 0, -A, 0, …</code>, which is a cosine sampled four times per
        cycle. The output's peak is the gain at that frequency.</li>
        <li><strong>fs/2</strong> — drive <code>A, -A, A, -A, …</code>. The output is the alternating sum.</li>
      </ul>
      <p style="margin-bottom:0">Any coefficient set meeting the specification passes, including one you derived
      by a different method or a better one. That is what designing to a specification means, and it is a
      different relationship with a testbench than the rest of the course has had.</p>`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — design a lowpass, then build it" },
    {
      kind: "prose",
      html: `<p>Nine taps, symmetric, cutoff at <code>fs/4</code>, DC gain exactly 1.0, at least 20 dB down at
      <code>fs/2</code>. Derive the coefficients, then implement the filter.</p>`,
    },
    { kind: "heading", level: 3, text: "Spec" },
    {
      kind: "prose",
      html: `<ol>
        <li>Compute <code>h_ideal[n] = 2·fc·sinc(2·fc·(n − M))</code> for <code>n = 0…8</code>, with
        <code>fc = 0.25</code> and <code>M = 4</code>. Take <code>sinc(0) = 1</code>.</li>
        <li>Multiply by a Hamming window,
        <code>w[n] = 0.54 − 0.46·cos(2πn/8)</code>.</li>
        <li>Scale to Q1.15 and adjust so the coefficients sum to <strong>exactly</strong> 32768.</li>
        <li>Fill in the multiply-accumulate and the rounding rescale.</li>
      </ol>
      <p>Do step 1-3 on paper or in Python. It is nine numbers and ten minutes, and the ten minutes are the
      exercise — typing in an answer you were handed teaches nothing Module 11 didn't already cover.</p>`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "Why the sum must be exactly 32768",
      html: `<p>A DC gain of 1.005 rather than 1.000 is a 0.5% error, which sounds like nothing. Feed the output
      into anything that integrates — an accumulator, a control loop, a second filter with feedback — and it
      accumulates without bound.</p>
      <p style="margin-bottom:0">The usual fix is to let one tap absorb the rounding error of all the others,
      normally the centre one, where it has the least effect on the shape. Six of one, but it must land
      somewhere.</p>`,
    },
    {
      kind: "fileRef",
      label: "Files for this exercise",
      files: [
        {
          path: "modules/19-filter-design/coursework/coursework_skeleton.vhd",
          note: "Skeleton to edit",
        },
        {
          path: "modules/19-filter-design/coursework/coursework_tb.vhd",
          note: "Self-checking testbench — don't edit",
        },
      ],
    },
    {
      kind: "code",
      file: "modules/19-filter-design/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m19", label: "Measure your filter against the spec" },
    {
      kind: "callout",
      tone: "note",
      label: "Expect −6 dB at the cutoff, and three zero coefficients",
      html: `<p>The gain at <code>fs/4</code> should come out near 0.5, not 0.707. A windowed sinc's cutoff is the
      half-amplitude point.</p>
      <p style="margin-bottom:0">And three of your nine coefficients should be exactly zero — at a cutoff of
      <code>fs/4</code> the sinc's nulls land precisely on taps 0, 2, 6 and 8. A nine-tap filter needing five
      multipliers, or three once symmetry is exploited. Choosing a cutoff at a convenient fraction of
      <code>fs</code> is worth real hardware, and it is the kind of thing you only notice by doing the
      arithmetic.</p>`,
    },
    {
      kind: "checklist",
      items: [
        { id: "spec", label: "I can write a filter specification as four numbers and say which one is expensive" },
        { id: "kaiser", label: "I can estimate the tap count from a spec before choosing an architecture" },
        { id: "sinc", label: "I derived the windowed-sinc coefficients myself rather than copying them" },
        { id: "trunc", label: "I understand that truncating the sinc IS a rectangular window, with M18's consequences" },
        { id: "indep", label: "I know that taps set the transition width and the window sets the stopband, near-independently" },
        { id: "6db", label: "I know why the cutoff measures −6 dB rather than −3 dB" },
        { id: "equiripple", label: "I can say what Parks-McClellan does differently and why it needs fewer taps" },
        { id: "bilinear", label: "I can explain the bilinear transform's stability guarantee, and what prewarping is for" },
        { id: "quant", label: "I understand why coefficient quantisation is mild for FIR and dangerous for IIR" },
        { id: "biquad", label: "I can explain why high-order IIR filters are built as cascaded biquads" },
        { id: "works", label: "My filter meets all five measured checks, including linear phase" },
      ],
    },
    {
      kind: "solution",
      html: `<p>The full derivation is in the file's header — the sinc term, the window term, the product and the
      Q1.15 value for each of the nine taps, so you can find where yours diverged rather than just seeing that it
      did.</p>`,
      files: ["modules/19-filter-design/solutions/coursework_solution.vhd"],
    },
  ],

  quiz: [
    {
      q: "Which part of a filter specification is the expensive one?",
      options: [
        "Stopband attenuation — every extra decibel roughly doubles the tap count, which is why 80 dB filters are so much longer than 40 dB ones",
        "Transition width — halving the gap between the passband and stopband edges roughly doubles the tap count. There is no filter with a vertical edge",
        "Passband ripple — tightening it forces the optimiser to spend taps on flatness that would otherwise go into the transition and the stopband",
        "The sample rate — every doubling halves the time available per output and so doubles the arithmetic the filter has to fit into a sample period",
      ],
      correct: 1,
      explain:
        "The number of taps a FIR filter needs is roughly inversely proportional to the transition width: halve the gap between the passband and stopband edges and the tap count about doubles. Stopband attenuation also costs taps, but only in proportion to the dB required, so going from 40 to 80 dB roughly doubles the length rather than doubling it per decibel. A perfect vertical edge would need infinitely many taps.",
    },
    {
      q: "Why is the ideal lowpass impulse response a sinc?",
      options: [
        "A perfect lowpass is a rectangle in frequency, and the inverse transform of a rectangle is a sinc — the exact answer, whose problem is being infinite and non-causal",
        "It is an approximation chosen for its convenient shape: the true ideal response has no closed form, and the sinc is the nearest function that does",
        "Because a sinc is cheap to evaluate in hardware, its zero crossings falling on the sample instants so that most of the taps come out exactly zero",
        "It is not a sinc: the ideal lowpass response is a Gaussian, which is the only shape that is its own transform and so has no ringing in either domain",
      ],
      correct: 0,
      explain:
        "An ideal lowpass filter is a rectangle in frequency: gain 1 below the cutoff and 0 above. The inverse Fourier transform of a rectangle is exactly a sinc, so the sinc is the true answer, not an approximation. Its problem is that it extends to infinity in both directions, so it is infinitely long and non-causal; real designs truncate and window it. A Gaussian is the shape that is its own transform, but it is not a lowpass with a sharp cutoff.",
    },
    {
      q: "You truncate the sinc to N taps and apply no window. What have you actually done?",
      options: [
        "Made the filter non-causal, since a truncated sinc still has taps at negative time and the design has to be shifted before it can be implemented",
        "Applied a rectangular window, so the stopband can never beat about \u221221 dB however many taps you add — Module 18's \u221213 dB sidelobes from the other side",
        "Nothing of consequence: truncation removes only the smallest taps, whose contribution is below the quantisation floor of any practical word length",
        "Introduced a DC offset, because the discarded tails of the sinc do not sum to zero and their absence shifts the coefficient sum away from unity",
      ],
      correct: 1,
      explain:
        "Keeping N taps and dropping the rest is the same as multiplying the sinc by a rectangle, a rectangular window. In frequency that convolves the ideal response with the rectangle's transform, whose −13 dB sidelobes leave the filter's stopband stuck at about −21 dB however many taps you add. More taps only narrow the transition. The tails are not negligible, which is the whole lesson: their abrupt loss causes the ripple.",
    },
    {
      q: "Your stopband attenuation is poor. Does adding taps help?",
      options: [
        "Yes, but only for a symmetric coefficient set, where the added taps arrive in pairs and preserve the linear phase the stopband depends on",
        "Yes, and it is the first thing to try: every additional tap adds roughly half a decibel of stopband attenuation for the same transition width",
        "Only when the tap count reaches a power of two, at which point the coefficient set is symmetric about a sample rather than between two",
        "No. Taps sharpen the TRANSITION; the stopband floor is set by the window's sidelobe level. Confusing the two is the standard way to waste a week",
      ],
      correct: 3,
      explain:
        "Taps buy a sharper transition, not a deeper stopband: the stopband floor is set by the window's sidelobe level, around −21 dB for rectangular, −53 dB for Hamming and adjustable with Kaiser. Adding taps to a Hamming design narrows the transition and leaves the floor where it was. To get more attenuation, change the window (or use an optimiser); then use taps to restore the transition width the new window widened.",
    },
    {
      q: "Your windowed-sinc filter measures \u22126 dB at its stated cutoff. Is it wrong?",
      options: [
        "Yes: the response should be 0 dB at the stated cutoff and only begin falling beyond it, so 6 dB of loss inside the passband indicates a coefficient error",
        "No. A windowed sinc's cutoff is the half-AMPLITUDE point, which is \u22126 dB; the \u22123 dB convention comes from analogue half-POWER. A convention mismatch, not a bug",
        "Only if the window is Hamming, whose coherent gain differs from the others and shifts the measured cutoff away from the value the design asked for",
        "Yes: the cutoff of any lowpass filter is defined at the half-power point, \u22123 dB, so a response 3 dB below that means the design has come out too narrow",
      ],
      correct: 1,
      explain:
        "A windowed-sinc filter's transition is roughly symmetric about the design cutoff in amplitude, so at the stated cutoff the gain is half: 0.5 in amplitude, −6 dB. The −3 dB convention is the half-power point used for analogue filters such as Butterworth. Both are legitimate definitions, so measuring −6 dB at the stated cutoff means the filter is correct and the conventions differ; the design is not too narrow.",
    },
    {
      q: "What does Parks-McClellan do that a windowed sinc doesn't?",
      options: [
        "It guarantees linear phase, which a windowed sinc cannot offer because the window's taper disturbs the symmetry the coefficient set started with",
        "It designs to a passband and stopband edge without needing a transition width, which is what lets it approach a vertical edge with a finite tap count",
        "It spreads the error evenly across each band instead of leaving it tiny far into the stopband, so the worst case is as small as possible — often 20-30% fewer taps",
        "It produces IIR rather than FIR coefficients, which is where the saving comes from: feedback achieves the same selectivity with far fewer terms",
      ],
      correct: 2,
      explain:
        "Parks-McClellan finds the coefficients that make the largest error in each band as small as possible, so the ripple is equal across the band (equiripple). A windowed sinc wastes accuracy: its error is largest near the transition and far smaller than needed deep in the stopband. Spreading the error evenly meets the same spec with typically 20–30% fewer taps. Both methods give linear-phase FIR filters, and both still need a transition band.",
    },
    {
      q: "What does the bilinear transform guarantee?",
      options: [
        "That the resulting filter has linear phase, since the mapping is conformal and so preserves the phase relationship between the poles and zeros",
        "That a stable analogue filter maps to a stable digital one — the whole left half of the s-plane folds inside the unit circle, M12's criterion from the other side",
        "That the resulting coefficients are representable in fixed point, because the mapping normalises them into the range that a Q-format can hold",
        "That frequencies are preserved exactly, so an analogue prototype designed at a given cutoff produces a digital filter with the same cutoff",
      ],
      correct: 1,
      explain:
        "The bilinear transform maps the whole left half of the s-plane, where a stable analogue filter's poles live, into the inside of the unit circle, where a stable digital filter's poles must be. So any stable analogue prototype becomes a stable digital filter, Module 12's criterion seen from the analogue side. It does not preserve frequencies (they warp), it does not give linear phase, and it says nothing about fixed-point representability.",
    },
    {
      q: "Your bilinear-designed filter's cutoff came out lower than you asked for. Why?",
      options: [
        "Coefficient quantisation has moved the poles slightly inward, and a pole nearer the origin corresponds to a lower cutoff than the design intended",
        "The transform squeezes an infinite frequency axis into a finite one, so frequencies warp — negligibly near DC, severely near fs/2. Compensating for it is prewarping",
        "The analogue prototype was a Butterworth, whose maximally flat passband reaches its \u22123 dB point later than the Chebyshev the design assumed",
        "The sample rate used in the design script did not match the one the filter runs at, so every critical frequency is scaled by the ratio between them",
      ],
      correct: 1,
      explain:
        "The bilinear transform squeezes the analogue frequency axis, which runs to infinity, onto the digital one, which ends at fs/2, so frequencies are warped: hardly at all near DC and more and more towards fs/2. An analogue cutoff ends up at a lower digital frequency than intended. Prewarping fixes this by designing the analogue prototype at a cutoff chosen so that, after warping, it lands where you wanted.",
    },
    {
      q: "Why is coefficient quantisation mild for a FIR and dangerous for an IIR?",
      options: [
        "FIR coefficients only reshape the response; IIR coefficients set POLE POSITIONS, and a pole nudged outside the unit circle oscillates where floating point did not",
        "An IIR filter uses many more coefficients for the same selectivity, so the quantisation error of each one accumulates into a much larger total error",
        "It is not really different: both families lose roughly 6 dB of stopband per coefficient bit, and the IIR reputation comes from older, narrower hardware",
        "A FIR filter carries a wider accumulator, which absorbs the coefficient error before it reaches the output, whereas an IIR filter rounds at every step",
      ],
      correct: 0,
      explain:
        "A FIR filter has no feedback, so quantising its coefficients only perturbs the response slightly, and it remains stable whatever the values. An IIR filter's feedback coefficients set the positions of its poles, and a high-order or sharp filter with poles near the unit circle can have them pushed onto or outside it by rounding, making it unstable where the floating-point design was fine. The danger is the pole sensitivity, not the number of coefficients.",
    },
    {
      q: "Why do IIR design tools output cascaded second-order sections instead of one coefficient list?",
      options: [
        "To make the filter easier to pipeline, since a register can be inserted between sections without changing the arithmetic each section performs",
        "In direct form every pole depends on every coefficient, so sensitivity compounds with order; in biquads each section's poles depend on its own two, keeping error local",
        "Because a second-order section has linear phase, and cascading sections that each preserve phase gives an overall filter that does too",
        "Because the cascade uses fewer multipliers overall: each section shares its delay line with the next, so the arithmetic per output sample drops",
      ],
      correct: 1,
      explain:
        "Same total arithmetic, arranged so that being slightly wrong is survivable. It's why scipy calls the format `sos`.",
    },
    {
      q: "You need 80 dB of stopband attenuation and have 12-bit coefficients. What happens?",
      options: [
        "The passband ripple rises instead: the optimiser trades the error it cannot put in the stopband into the passband, so the stopband spec is still met",
        "The filter becomes unstable, because the rounded coefficients no longer sum to the value the design assumed and the response grows without bound",
        "It works, provided the tap count is raised far enough — the coefficient error is spread across the taps and averages down as the filter gets longer",
        "You cannot get there: coefficient word length sets a stopband floor near 6\u00b7B dB, so 12 bits caps you around 72 dB however many taps you add",
      ],
      correct: 3,
      explain:
        "Rounding each coefficient to B bits adds a small error to every tap, which acts like a noise floor in the frequency response at roughly 6 dB per bit. With 12-bit coefficients that floor is near 72 dB, so 80 dB is out of reach: more taps cannot help, because each new tap has its own rounding error. You need wider coefficients, about 14 bits or more for 80 dB; the result is a filter that misses its stopband spec, not an unstable one.",
    },
    {
      q: "Why must the coefficients sum to EXACTLY 32768 rather than approximately?",
      options: [
        "To avoid overflow in the accumulator, whose width is chosen on the assumption that the sum of the absolute coefficient values is exactly one",
        "That sum IS the DC gain. 1.005 instead of 1.000 is a 0.5% error that anything integrating the output — an accumulator, a control loop — accumulates without bound",
        "To keep the coefficient set symmetric, since an exact power-of-two total is what allows the two halves to mirror without a half-LSB discrepancy",
        "Because Q1.15 can only represent values whose scaled sum is a power of two, so any other total cannot be written back into the coefficient format",
      ],
      correct: 1,
      explain:
        "In Q1.15 the value 1.0 is 32768, and the coefficients' sum is the filter's gain at DC. A sum of 32932 instead is a gain of 1.005, a 0.5% error that a single measurement might never notice, but anything that integrates the output, such as an accumulator or a control loop, adds that error up without limit. It is about getting the DC gain exactly right, not overflow, symmetry or what Q1.15 can represent.",
    },
  ],
};

export default M19;
