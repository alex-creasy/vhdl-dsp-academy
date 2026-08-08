/* ============================================================
   Module 10 — CORDIC & FFT Concepts

   Generated from the legacy app.js by tools/migrate_module.py,
   then verified against the original by tools/verify_migration.py.
   Safe to hand-edit from here on; re-running the converter would
   overwrite it.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M10: ModuleInput = {
  id: "m10",
  index: 10,
  group: "DSP CORE",
  title: "CORDIC & FFT Concepts",
  tagline: "The last DSP Core module: multiplier-free trigonometry, and the algorithm underneath every spectrum analyzer — built directly on Module 5's frequency-domain theory.",

  theory: [
    { kind: "heading", level: 2, text: "10.1 — CORDIC: trigonometry with no multiplier" },
    { kind: "prose", html: `<p><strong>CORDIC</strong> (COordinate Rotation DIgital Computer) computes rotations, sin/cos, magnitude, and
    phase — using only shifts and adds, continuing the "no multiplier" theme from Module 8's leaky integrator and
    Module 9's CIC filters. The core idea: rotating a vector by a large angle is hard, but rotating it by a
    <em>known, small</em> angle is easy if that angle is chosen so the rotation only needs a shift and an add.
    CORDIC decomposes any target rotation into a sequence of these easy micro-rotations.</p>` },
    { kind: "heading", level: 2, text: "10.2 — The iteration" },
    { kind: "prose", html: `<p>Each CORDIC stage rotates a vector <code>(x, y)</code> by <code>arctan(2⁻ⁱ)</code>, where <code>i</code> is
    the iteration index:</p>` },
    {
      kind: "code",
      name: "cordic_iteration.txt",
      lang: "vhdl",
      source: `x[i+1] = x[i] - d[i]·y[i]·2⁻ⁱ
y[i+1] = y[i] + d[i]·x[i]·2⁻ⁱ

where d[i] = +1 or -1 (which direction to rotate this step)`,
    },
    { kind: "prose", html: `<p><code>2⁻ⁱ</code> is exactly a right-shift by <code>i</code> bits — no multiplier needed, ever. Chain enough
    of these stages together (each with a smaller angle than the last: 45°, 26.57°, 14.04°, 7.13°, 3.58°...) and you
    can converge on essentially any target angle, to whatever precision you have stages for. This module's Example 1
    is exactly the <code>i=0</code> stage (45°); Example 2 chains it with <code>i=1</code>; the coursework adds a
    third.</p>` },
    {
      kind: "viz",
      viz: "cordic",
      config: {},
      title: "INTERACTIVE — WATCH CORDIC CONVERGE ON AN ANGLE",
      caption: "Pick a target angle, then press STEP repeatedly. Each iteration rotates by a smaller fixed angle (45°, 26.57°, 14.04°…), choosing direction by the sign of the remaining error — and every one is just a shift and an add. Notice the vector also getting longer: that's the CORDIC gain accumulating.",
    },
    { kind: "heading", level: 2, text: "10.3 — Two modes: rotation and vectoring" },
    { kind: "prose", html: `<p>In <strong>rotation mode</strong>, you supply a target angle (as an accumulating angle register that starts
    at the target and is driven toward zero — <code>d[i]</code> is chosen each step based on that register's sign),
    and CORDIC rotates your input vector by that angle — useful for directly computing <code>sin(θ)</code> and
    <code>cos(θ)</code> from a starting vector of <code>(1, 0)</code>. In <strong>vectoring mode</strong>, you
    instead drive the vector's own <code>y</code> component toward zero, and read off the accumulated rotation
    angle at the end — useful for computing magnitude and phase of a vector (equivalently: converting rectangular
    I/Q data to polar form), a genuinely common DSP task. This module's examples all use fixed, pre-chosen
    <code>d[i]</code> sequences (simpler to verify by hand) rather than a live angle-driven rotation-mode register —
    worth knowing that's the simplification being made here.</p>` },
    { kind: "heading", level: 2, text: "10.4 — The gain factor" },
    { kind: "prose", html: `<p>Each stage doesn't just rotate — it also scales the vector's magnitude up slightly (by
    <code>1/cos(arctan(2⁻ⁱ))</code> per stage), since the pure shift-and-add operation isn't a perfect
    magnitude-preserving rotation on its own. Across many stages this converges to a constant
    <strong>CORDIC gain</strong> <code>K ≈ 1.647</code>. Real implementations either pre-scale the input by
    <code>1/K</code> before rotating, or post-scale the final output — this module's examples deliberately don't
    correct for it, so you can see the gain accumulating directly in the testbench's expected magnitudes.</p>` },
    {
      kind: "callout",
      tone: "warn",
      label: "TRUNCATION IN A NEW CONTEXT",
      html: `Because <code>arctan(2⁻ⁱ)</code> is irrational, exact bit-for-bit verification against "ideal" trigonometry
      is only possible when a stage's shift happens to divide evenly (true for this module's first two stages, not
      the third) — otherwise you get the same small truncation bias from Module 5, now visible in a trigonometric
      context rather than a simple multiply. Worth reading the coursework's comments on this once you get there.`,
    },
    {
      kind: "callout",
      tone: "foundation",
      label: "FOUNDATIONS: WHAT e^(-j·2π·k·n/N) ACTUALLY MEANS",
      html: `If complex exponentials feel rusty: <strong>Euler's formula</strong> says <code>e^(jθ) = cos(θ) + j·sin(θ)</code>
      — a complex exponential is just a compact way of writing "a point on the unit circle at angle θ." So
      <code>e^(-j·2π·k·n/N)</code> is nothing more exotic than a specific cosine/sine pair (a "twiddle factor") whose
      angle depends on which frequency bin <code>k</code> and which sample <code>n</code> you're looking at.
      Multiplying a sample by one of these and summing across all <code>n</code> is, mechanically, just correlating
      your signal against a cosine and sine wave of a candidate frequency and seeing how well they line up — the
      same underlying idea as sweeping a lock-in amplifier, just computed for every frequency bin at once. CORDIC
      (10.1–10.4) is directly relevant here too: it's a genuine hardware technique for generating exactly these
      sin/cos values without a multiplier.`,
    },
    { kind: "heading", level: 2, text: "10.5 — The FFT: making the DTFT computationally tractable" },
    { kind: "prose", html: `<p>Module 5 introduced the frequency response as evaluating the z-transform on the unit circle. The
    <strong>Discrete Fourier Transform (DFT)</strong> is the practical, finite version of that idea — given
    <code>N</code> samples, it computes <code>N</code> frequency-domain values directly:</p>` },
    {
      kind: "code",
      name: "dft_equation.txt",
      lang: "vhdl",
      source: `X[k] = Σ x[n]·e^(-j·2π·k·n/N)    for n = 0 to N-1`,
    },
    { kind: "prose", html: `<p>Computed directly, this is <code>O(N²)</code> — for every one of <code>N</code> output frequencies, you sum
    <code>N</code> terms. For a 1024-point transform, that's over a million complex multiplies. The
    <strong>Fast Fourier Transform (FFT)</strong> is not a different, approximate answer — it's the exact same DFT
    result, computed in <code>O(N log N)</code> instead, by exploiting symmetry in the twiddle factors
    (<code>e^(-j·2π·k·n/N)</code>) to avoid massive redundant computation.</p>` },
    { kind: "heading", level: 2, text: "10.6 — Radix-2 decimation-in-time, and the butterfly" },
    { kind: "prose", html: `<p>The classic FFT algorithm (Cooley-Tukey, radix-2 decimation-in-time) recursively splits an <code>N</code>-point
    DFT into two <code>N/2</code>-point DFTs — one over the even-indexed samples, one over the odd-indexed samples —
    then recombines them. Recursing all the way down gives a network of simple 2-input, 2-output combining
    operations called <strong>butterflies</strong>:</p>` },
    {
      kind: "code",
      name: "butterfly_concept.txt",
      lang: "vhdl",
      source: `A' = A + W·B
B' = A - W·B

(W is a "twiddle factor" — one of the complex e^(-j·2π·k/N) constants)`,
    },
    { kind: "prose", html: `<p>Each butterfly is genuinely simple — one complex multiply, one add, one subtract — and a full FFT is just
    <code>log2(N)</code> layers of these butterflies wired together in a specific, structured pattern (with a
    characteristic bit-reversed input or output ordering, depending on the variant). This is conceptually very
    similar territory to this module's CORDIC cascades: a repeated small structure, chained together, converging on
    a result no single stage could produce alone.</p>` },
    {
      kind: "viz",
      viz: "fftButterfly",
      config: {},
      title: "THE RADIX-2 BUTTERFLY NETWORK (N=8)",
      caption: "Three stages of simple 2-in/2-out combines replace 64 complex multiply-accumulates. This structure is the entire O(N log N) saving — and the bonus folder for this module has a working 4-point version in VHDL you can simulate.",
    },
    {
      kind: "callout",
      tone: "note",
      label: "WHY THIS IS THEORY-ONLY IN THIS COURSE",
      html: `A genuinely correct, working FFT core — complex-valued arithmetic, a twiddle factor ROM, bit-reversal
      addressing, pipelined or memory-based butterfly scheduling — is real production-scale work, well beyond what
      could be hand-verified with the same confidence as this course's other coursework. It's covered here at the
      concept level deliberately, rather than shipping something I couldn't fully stand behind. If you want to go
      further, this is the natural place to reach for Vivado's own FFT IP core and study its interface and behavior
      against what you've just learned.`,
    },
    { kind: "heading", level: 2, text: "10.7 — Where CORDIC and FFT actually get used" },
    { kind: "prose", html: `<p>CORDIC shows up anywhere you need sin/cos/magnitude/phase without spending a multiplier on it — direct
    digital synthesis (generating a sine wave), demodulators, polar-to-rectangular conversion. FFTs show up anywhere
    you need to actually see a signal's frequency content — spectrum analyzers, OFDM communications, and as a
    building block inside more complex algorithms. Both are exactly the kind of thing you'd reach for
    <strong>Vivado's IP catalog</strong> for in a real project (dedicated, verified, timing-optimized FFT and CORDIC
    IP cores exist for precisely this reason) — but understanding what's inside them, which this module and Module
    5's theory together now give you, is what lets you use them well rather than as a total black box.</p>` },
    {
      kind: "callout",
      tone: "stretch",
      label: "GOING FURTHER — CORDIC BEYOND CIRCULAR ROTATION",
      html: `This module only covers CORDIC's <strong>circular</strong> mode (ordinary sin/cos rotation). The same
      shift-and-add iteration, with a small change to the recurrence and the angle table, also computes
      <strong>hyperbolic</strong> functions (sinh, cosh, and — via a follow-up division-free trick — natural log and
      square root) and even plain <strong>linear</strong> multiply/divide. This is why CORDIC shows up in
      surprisingly unrelated-looking corners of a DSP toolchain: the same core hardware structure, with one
      parameter changed, computes trigonometry, hyperbolic functions, or basic arithmetic. Worth knowing the family
      exists if you ever see "CORDIC" mentioned somewhere that isn't obviously about angles.`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — A single CORDIC stage" },
    { kind: "prose", html: `<p>The <code>i=0</code> rotation — 45 degrees, and the only stage simple enough to verify with pure integer
    arithmetic and zero rounding.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/10-cordic-fft/examples/ex1_cordic_stage.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex1_cordic_stage.vhd (core)",
      lang: "vhdl",
      source: `x_shifted <= shift_right(x_s, SHIFT);
y_shifted <= shift_right(y_s, SHIFT);

process (clk)
begin
    if rising_edge(clk) then
        if d = '1' then
            x_next <= resize(x_s, WIDTH+1) - resize(y_shifted, WIDTH+1);
            y_next <= resize(y_s, WIDTH+1) + resize(x_shifted, WIDTH+1);
        else
            x_next <= resize(x_s, WIDTH+1) + resize(y_shifted, WIDTH+1);
            y_next <= resize(y_s, WIDTH+1) - resize(x_shifted, WIDTH+1);
        end if;
    end if;
end process;`,
    },
    { kind: "run", exercise: "ex1_cordic_stage", label: "Simulate this example" },
    { kind: "heading", level: 2, text: "Example 2 — Two stages cascaded" },
    { kind: "prose", html: `<p>Structural instantiation of the same reusable <code>cordic_stage</code> entity, twice — exactly Module 1's
    half_adder/full_adder composition pattern, applied here.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/10-cordic-fft/examples/ex2_cordic_2stage.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex2_cordic_2stage.vhd (core)",
      lang: "vhdl",
      source: `stage0: cordic_stage
    generic map (WIDTH => 8, SHIFT => 0)
    port map (clk => clk, d => d, x_in => x_in, y_in => y_in, x_out => x1, y_out => y1);

stage1: cordic_stage
    generic map (WIDTH => 9, SHIFT => 1)
    port map (clk => clk, d => d, x_in => x1, y_in => y1, x_out => x_out, y_out => y_out);`,
    },
    { kind: "run", exercise: "ex2_cordic_2stage", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "NOTICE THE LATENCY",
      html: `This is a 2-stage pipeline — same structure, same reasoning, as Module 6's MAC cascade. The result genuinely
      needs 2 clock edges to fully propagate before it's meaningful, exactly like before.`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH — TRY THIS YOURSELF",
      html: `Feed Example 2 the opposite <code>d</code> sequence (flip every '1' to '0' and vice versa) and predict, by
      hand, which quadrant the output vector should land in before you simulate. Since each stage's direction
      literally just flips the sign of the shift-and-add in section 10.2's equations, this is a good way to build
      real intuition for what "d[i] = +1 or -1" is actually steering, rather than just accepting the equation.`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — 3-Stage CORDIC Cascade" },
    { kind: "prose", html: `<p><strong>Target time: ~30 minutes.</strong> One more stage than Example 2, same pattern — instantiate
    <code>cordic_stage</code> a third time, wired to the previous stage's output, width growing again to match.</p>` },
    { kind: "heading", level: 2, text: "Spec" },
    { kind: "prose", html: `<p>Inside the given entity, instantiate three <code>cordic_stage</code> components in sequence:</p>

<ol>
      <li><code>stage0</code>: <code>WIDTH=>8, SHIFT=>0</code>, from <code>x_in</code>/<code>y_in</code> to <code>x1</code>/<code>y1</code></li>
      <li><code>stage1</code>: <code>WIDTH=>9, SHIFT=>1</code>, from <code>x1</code>/<code>y1</code> to <code>x2</code>/<code>y2</code></li>
      <li><code>stage2</code>: <code>WIDTH=>10, SHIFT=>2</code>, from <code>x2</code>/<code>y2</code> to <code>x_out</code>/<code>y_out</code></li>
    </ol>

<p>Exactly Example 2's pattern, extended by one more identical instantiation.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/10-cordic-fft/coursework/coursework_skeleton.vhd", note: "Skeleton to edit" },
        { path: "modules/10-cordic-fft/coursework/coursework_tb.vhd", note: "Self-checking testbench (don't edit)" },
        { path: "modules/10-cordic-fft/examples/ex1_cordic_stage.vhd", note: "Also needed: (the reusable component — compile this too)" },
      ],
    },
    {
      kind: "code",
      file: "modules/10-cordic-fft/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m10", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "stage0", label: "stage0 correctly wired (WIDTH=8, SHIFT=0)" },
        { id: "stage1", label: "stage1 correctly wired (WIDTH=9, SHIFT=1), fed from stage0's output" },
        { id: "stage2", label: "stage2 correctly wired (WIDTH=10, SHIFT=2), fed from stage1's output" },
        { id: "testbench", label: "coursework_tb.vhd reports (13,162) after 3 clock edges" },
      ],
    },
    {
      kind: "solution",
      files: [
        "modules/10-cordic-fft/solutions/coursework_solution.vhd",
      ],
      html: `<p>Reference solution on disk at: — try it yourself first.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH GOAL — OPTIONAL",
      html: `Add a 4th stage (<code>WIDTH=>11, SHIFT=>3</code>), continuing the same pattern one step further, and update
      the checklist's expected final coordinate accordingly (re-derive it by hand from section 10.2's iteration
      equations, or by simulating stage-by-stage). A good check on whether you actually understand the recurrence,
      rather than just pattern-matching the existing three instantiations.`,
    },
  ],

  quiz: [
    {
      q: "What makes each CORDIC iteration avoid needing a multiplier?",
      options: [
        "It approximates the rotation instead of computing it properly",
        "Rotating by arctan(2^-i) means the scaling factor 2^-i is exactly a right-shift by i bits, not a general multiply",
        "CORDIC uses a lookup table instead of any arithmetic",
        "It only works for 45-degree rotations, which need no scaling at all",
      ],
      correct: 1,
    },
    {
      q: "What is the CORDIC 'gain factor', and why does it exist?",
      options: [
        "A configuration error that should always be corrected to exactly 1",
        "Each shift-and-add stage doesn't perfectly preserve magnitude — it scales the vector up slightly (~1.647 total across many stages), which real implementations compensate for by pre- or post-scaling",
        "It only applies in vectoring mode, never rotation mode",
        "It's a property of the input vector's own magnitude, not the algorithm",
      ],
      correct: 1,
    },
    {
      q: "The FFT computes a genuinely different, approximate answer compared to the direct DFT. True or false?",
      options: [
        "True — FFT trades some accuracy for speed",
        "False — the FFT computes the EXACT same DFT result, just in O(N log N) instead of O(N^2), by exploiting redundancy in the twiddle factors",
        "True, but only for non-power-of-2 sizes",
        "False, but only because modern FPGAs have enough precision to hide the difference",
      ],
      correct: 1,
    },
    {
      q: "What is an FFT 'butterfly'?",
      options: [
        "A visualization tool for viewing frequency spectra",
        "The simple 2-input, 2-output combine operation (A+W*B, A-W*B) that the radix-2 FFT is built from, repeated across log2(N) layers",
        "A type of window function applied before transforming",
        "An error-correction mechanism specific to fixed-point FFTs",
      ],
      correct: 1,
    },
    {
      q: "Why does this course cover FFT only at the concept level, without a working coursework implementation?",
      options: [
        "FFTs are not actually used in real FPGA designs",
        "A genuinely correct FFT core (complex arithmetic, twiddle ROM, bit-reversal addressing) is real production-scale work, beyond what could be hand-verified with the same confidence as this course's other exercises",
        "FFTs cannot be implemented in VHDL at all",
        "Vivado does not provide any FFT-related tools",
      ],
      correct: 1,
    },
    {
      q: "(Stretch) Beyond ordinary sin/cos rotation, what else can a CORDIC-style shift-and-add iteration compute (with a modified recurrence and angle table)?",
      options: [
        "Nothing — CORDIC only ever computes circular rotations",
        "Hyperbolic functions (sinh/cosh, and via a follow-up trick, log and square root) and plain linear multiply/divide",
        "Only FFT butterflies, nothing else",
        "Floating-point conversion exclusively",
      ],
      correct: 1,
    },
  ],
};

export default M10;
