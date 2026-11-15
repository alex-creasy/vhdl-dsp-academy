/* ============================================================
   Module 14 — CORDIC

   Generated from the legacy app.js by tools/migrate_module.py,
   then verified against the original by tools/verify_migration.py.
   Safe to hand-edit from here on; re-running the converter would
   overwrite it.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M14: ModuleInput = {
  id: "m14",
  index: 14,
  group: "DSP CORE",
  title: "CORDIC: Trigonometry Without a Multiplier",
  tagline: "Sines, cosines, magnitudes and angles from nothing but shifts, adds and a small table of constants \u2014 the algorithm that makes trigonometry free in hardware.",

  theory: [
    { kind: "heading", level: 2, text: "14.1 — CORDIC: trigonometry with no multiplier" },
    { kind: "prose", html: `<p><strong>CORDIC</strong> (COordinate Rotation DIgital Computer) computes rotations, sin/cos, magnitude, and
    phase — using only shifts and adds, continuing the "no multiplier" theme from Module 12's leaky integrator and
    Module 13's CIC filters. The core idea: rotating a vector by a large angle is hard, but rotating it by a
    <em>known, small</em> angle is easy if that angle is chosen so the rotation only needs a shift and an add.
    CORDIC decomposes any target rotation into a sequence of these easy micro-rotations.</p>` },
    { kind: "heading", level: 2, text: "14.2 — The iteration" },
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
    { kind: "heading", level: 2, text: "14.3 — Two modes: rotation and vectoring" },
    { kind: "prose", html: `<p>In <strong>rotation mode</strong>, you supply a target angle (as an accumulating angle register that starts
    at the target and is driven toward zero — <code>d[i]</code> is chosen each step based on that register's sign),
    and CORDIC rotates your input vector by that angle — useful for directly computing <code>sin(θ)</code> and
    <code>cos(θ)</code> from a starting vector of <code>(1, 0)</code>. In <strong>vectoring mode</strong>, you
    instead drive the vector's own <code>y</code> component toward zero, and read off the accumulated rotation
    angle at the end — useful for computing magnitude and phase of a vector (equivalently: converting rectangular
    I/Q data to polar form), a genuinely common DSP task. This module's examples all use fixed, pre-chosen
    <code>d[i]</code> sequences (simpler to verify by hand) rather than a live angle-driven rotation-mode register —
    worth knowing that's the simplification being made here.</p>` },
    { kind: "heading", level: 2, text: "14.4 — The gain factor" },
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
      the third) — otherwise you get the same small truncation bias from Module 9, now visible in a trigonometric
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
    {
      kind: "callout",
      tone: "note",
      label: "The FFT used to live here",
      html: `<p>This module was called "CORDIC &amp; FFT Concepts" and covered both, which meant covering neither
      properly \u2014 CORDIC got four sections and a full coursework, the FFT got two sections and an apology. They
      are now separate, and the FFT has the worked example, the coursework and the butterfly diagram that were
      always missing.</p>
      <p>The connection is worth keeping in mind while you work through this one, though. A CORDIC cascade and an
      FFT are the same shape of idea: a small structure, repeated, converging on a result no single stage could
      produce. And CORDIC is a genuine way to generate the sines and cosines an FFT's twiddle factors are made
      of.</p>`,
    },
    { kind: "heading", level: 2, text: "14.5 — Where CORDIC actually gets used" },
    { kind: "prose", html: `<p>Anywhere you need sin, cos, magnitude or phase without spending a multiplier on it — direct digital
    synthesis (Module 24's sine generator), demodulators, polar-to-rectangular conversion, and the magnitude
    calculation in almost every receiver. Module 15 builds a square root the direct way; CORDIC gets
    <code>sqrt(i² + q²)</code> without squaring or rooting anything, by rotating a vector onto an axis. Same
    answer, completely different structure, different cost.</p>

<p>It is also exactly the kind of thing you'd reach for <strong>Vivado's IP catalog</strong> for in a real
    project — dedicated, verified, timing-optimised CORDIC cores exist for precisely this reason. Understanding
    what is inside them is what lets you use them well rather than as a black box: which mode you need, how many
    stages buys how much accuracy, and why the output is scaled by 1.647 and not 1.</p>` },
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
        { path: "modules/14-cordic-fft/examples/ex1_cordic_stage.vhd", note: "On disk at" },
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
    { kind: "prose", html: `<p>Structural instantiation of the same reusable <code>cordic_stage</code> entity, twice — exactly Module 3's
    half_adder/full_adder composition pattern, applied here.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/14-cordic-fft/examples/ex2_cordic_2stage.vhd", note: "On disk at" },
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
      html: `This is a 2-stage pipeline — same structure, same reasoning, as Module 10's MAC cascade. The result genuinely
      needs 2 clock edges to fully propagate before it's meaningful, exactly like before.`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH — TRY THIS YOURSELF",
      html: `Feed Example 2 the opposite <code>d</code> sequence (flip every '1' to '0' and vice versa) and predict, by
      hand, which quadrant the output vector should land in before you simulate. Since each stage's direction
      literally just flips the sign of the shift-and-add in section 14.2's equations, this is a good way to build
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
        { path: "modules/14-cordic-fft/coursework/coursework_skeleton.vhd", note: "Skeleton to edit" },
        { path: "modules/14-cordic-fft/coursework/coursework_tb.vhd", note: "Self-checking testbench (don't edit)" },
        { path: "modules/14-cordic-fft/examples/ex1_cordic_stage.vhd", note: "Also needed: (the reusable component — compile this too)" },
      ],
    },
    {
      kind: "code",
      file: "modules/14-cordic-fft/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m14", label: "Simulate your coursework attempt" },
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
        "modules/14-cordic-fft/solutions/coursework_solution.vhd",
      ],
      html: `<p>Reference solution on disk at: — try it yourself first.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH GOAL — OPTIONAL",
      html: `Add a 4th stage (<code>WIDTH=>11, SHIFT=>3</code>), continuing the same pattern one step further, and update
      the checklist's expected final coordinate accordingly (re-derive it by hand from section 14.2's iteration
      equations, or by simulating stage-by-stage). A good check on whether you actually understand the recurrence,
      rather than just pattern-matching the existing three instantiations.`,
    },
  ],

  quiz: [
    {
      q: "What makes each CORDIC iteration avoid needing a multiplier?",
      options: [
        "It only ever rotates by 45 degrees, an angle whose sine and cosine are equal and so cancel out of the update entirely",
        "The whole rotation is read out of a lookup table, so no arithmetic beyond the table index is performed at run time",
        "Rotating by arctan(2^-i) means the scale factor 2^-i is exactly a right-shift by i bits rather than a general multiply",
        "It settles for an approximation of the rotation rather than computing it properly, and the error is absorbed by the gain factor",
      ],
      correct: 2,
      explain:
        "Each CORDIC stage rotates by the angle whose tangent is 2^-i, so the update x' = x - y·2^-i, y' = y + x·2^-i needs only a right shift by i and an add or subtract. Many such rotations, each either positive or negative, add up to any angle in range. It is not a lookup table of whole rotations, and the iteration is exact except for a constant magnitude scaling, which is the gain factor.",
    },
    {
      q: "What is the CORDIC 'gain factor', and why does it exist?",
      options: [
        "It appears in vectoring mode only, where the vector is driven onto the axis; rotation mode preserves magnitude exactly and needs no correction",
        "It is a configuration mistake rather than a property of the algorithm, and a correctly written CORDIC has a gain of exactly one at every stage",
        "Each shift-and-add stage does not quite preserve magnitude; the vector grows by about 1.647 overall, and designs compensate by pre- or post-scaling",
        "It is a property of the input vector's own magnitude, not of the iteration, so it varies from sample to sample and cannot be corrected in advance",
      ],
      correct: 2,
      explain:
        "Each shift-and-add stage is a rotation that also stretches the vector by sqrt(1 + 2^-2i), because the cos term was left out to avoid a multiply. Over all stages the stretch is a constant, about 1.647, that does not depend on the angle or the input, so it can be compensated once by pre-scaling the input or post-scaling the output by 1/1.647 ≈ 0.607. It appears in both rotation and vectoring mode, and it is part of the algorithm, not a mistake.",
    },
    {
      q: "Module 15 builds an integer square root directly. How does CORDIC get sqrt(i\u00b2 + q\u00b2) instead?",
      options: [
        "It indexes a table of squares with the larger component and interpolates between the two nearest entries using the smaller one",
        "It approximates the magnitude as max(i,q) + min(i,q)/2, which is within a few percent and needs only a comparison and a shift",
        "Vectoring mode rotates (i, q) onto the x-axis; what is left on that axis IS the magnitude, so nothing is ever squared or rooted",
        "It runs the same restoring algorithm internally, one bit per iteration, and the angle accumulator is simply ignored when only magnitude is wanted",
      ],
      correct: 2,
      explain:
        "Same answer, completely different structure, different cost. Worth comparing the two designs side by side.",
    },
    {
      q: "(Stretch) Beyond ordinary sin/cos rotation, what else can a CORDIC-style shift-and-add iteration compute (with a modified recurrence and angle table)?",
      options: [
        "Conversion between fixed and floating-point formats, which is the one other job the shift-and-add structure is suited to",
        "Nothing further: the recurrence is tied to circular rotation, and changing the angle table breaks the convergence guarantee",
        "Only the butterfly of an FFT, since the twiddle multiply is the one operation whose angle table matches the arctan sequence",
        "Hyperbolic functions — sinh and cosh, and through a follow-up trick log and square root — as well as plain linear multiply and divide",
      ],
      correct: 3,
      explain:
        "Change the recurrence slightly and the same shift-and-add structure works in other coordinate systems. In hyperbolic mode, with an atanh(2^-i) table, it computes sinh and cosh and, with a little extra work, ln, exp and square root; in linear mode it multiplies and divides. The circular mode is only one of three. It is not a format converter and it is not tied to the FFT.",
    },
  ],
};

export default M14;
