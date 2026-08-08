/* ============================================================
   Module 28 — The FFT

   Split out of M10, which used to be "CORDIC & FFT Concepts" and
   covered both badly: CORDIC got four sections and a coursework, the
   FFT got two sections and an apology for having no exercise.

   The scope here is deliberate and stated in the module itself. A
   general N-point FFT core is production work. A FIXED 4-point one is
   small enough to trace on paper, needs only the twiddles 1 and -j,
   and therefore needs no multiplier at all -- which turns out to be the
   most interesting thing in the module rather than a limitation of it.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M28: ModuleInput = {
  id: "m28",
  index: 28,
  group: "DSP CORE",
  title: "The FFT",
  tagline:
    "The same answer as the DFT, computed in a fraction of the work — and at four points, computed with no multiplier whatsoever.",

  theory: [
    { kind: "heading", level: 2, text: "28.1 — The DFT, and why nobody computes it directly" },
    {
      kind: "prose",
      html: `<p>Module 5 introduced the frequency response as the z-transform evaluated on the unit circle. The
      <strong>Discrete Fourier Transform</strong> is the practical, finite version: given <code>N</code> samples, it
      produces <code>N</code> frequency-domain values.</p>`,
    },
    {
      kind: "code",
      name: "the DFT",
      lang: "text",
      source: `X[k] = Σ x[n]·e^(-j·2π·k·n/N)     for n = 0 … N-1`,
    },
    {
      kind: "prose",
      html: `<p>Read as written, that is <code>O(N²)</code>: <code>N</code> outputs, each summing <code>N</code>
      terms. A 1024-point transform is over a million complex multiplies. On an FPGA with a few hundred DSP blocks
      that is not a tight fit, it is a different order of machine.</p>
      <p>The <strong>Fast Fourier Transform</strong> is not an approximation of this. It is the same numbers,
      exactly, arrived at in <code>O(N log N)</code> — 1024 points drops from about a million multiplies to about
      ten thousand. The saving comes from noticing that the twiddle factors <code>e^(-j·2π·k·n/N)</code> repeat, so
      the direct sum computes the same products over and over.</p>`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "It really is exact",
      html: `<p>Worth being firm about, because "fast" invites suspicion. The FFT does not trade accuracy for
      speed — it is an algebraic rearrangement, and in exact arithmetic it produces bit-identical results to the
      direct sum. In <em>fixed-point</em> arithmetic it is usually more accurate than the direct DFT, because there
      are fewer operations for rounding error to accumulate through.</p>`,
    },
    { kind: "heading", level: 2, text: "28.2 — Split by parity, and keep splitting" },
    {
      kind: "prose",
      html: `<p>Cooley-Tukey, radix-2, decimation-in-time. Split the <code>N</code> samples into the even-indexed
      ones and the odd-indexed ones, take an <code>N/2</code>-point DFT of each, and combine. Then split those the
      same way, and so on down to transforms of a single point — which are just the sample itself.</p>
      <p>What comes out is <code>log2(N)</code> layers of a small repeating structure:</p>`,
    },
    {
      kind: "code",
      name: "the butterfly",
      lang: "text",
      source: `A' = A + W·B
B' = A - W·B

W is a twiddle factor: one of the complex constants e^(-j·2π·k/N).`,
    },
    {
      kind: "prose",
      html: `<p>One complex multiply, one add, one subtract. That is the whole operation, and a complete FFT is a
      few layers of them wired in a specific pattern.</p>
      <p>If that shape feels familiar it should: Module 10's CORDIC is the same idea — a small structure, repeated,
      converging on a result no single stage could produce. The difference is that CORDIC's stages are
      <em>sequential</em> refinements of one answer, and the FFT's layers are a <em>parallel</em> reorganisation of
      many.</p>`,
    },
    {
      kind: "viz",
      viz: "fftButterfly",
      config: {},
      title: "THE RADIX-2 BUTTERFLY NETWORK (N=8)",
      caption:
        "Three layers of 2-in/2-out combines replace 64 complex multiply-accumulates. This structure IS the O(N log N) saving — there is nothing else to it.",
    },
    {
      kind: "callout",
      tone: "foundation",
      label: "Why the inputs look shuffled",
      html: `<p>Follow the wires back and the input order is 0, 4, 2, 6, 1, 5, 3, 7 — not a mistake and not
      arbitrary. Splitting by parity repeatedly sorts the indices by their <em>least</em> significant bit first, so
      an input ends up at the position given by reversing its index bits: 1 (001) goes to 4 (100), 3 (011) goes to
      6 (110).</p>
      <p>This is <strong>bit-reversed addressing</strong>, and in a real FFT core it is a chunk of the design — a
      counter whose bits are read backwards, or a memory addressed in that order. In hardware it costs nothing but
      wiring, which is a recurring theme of this module.</p>`,
    },
    { kind: "heading", level: 2, text: "28.3 — Four points, and the multipliers vanish" },
    {
      kind: "prose",
      html: `<p>At <code>N = 4</code>, the twiddle factors are <code>W⁰ = 1</code> and <code>W¹ = -j</code>. Both of
      them are free.</p>
      <p>Multiplying by 1 is obviously nothing. Multiplying by <code>-j</code> takes one line of algebra and is the
      most useful thing in this module:</p>`,
    },
    {
      kind: "code",
      name: "multiplying by -j",
      lang: "text",
      source: `-j · (re + j·im)  =  -j·re - j·j·im
                  =  -j·re + im          (because j·j = -1)
                  =   im  - j·re

So (re, im) becomes (im, -re): a swap and a negate.`,
    },
    {
      kind: "prose",
      html: `<p>A swap is wiring. A negate is an inverter and a carry-in. Neither is a multiplier, and neither
      appears in a resource report. The same theme has run through the whole DSP half of this course — Module 8's
      leaky integrator replaced a multiply with a shift, Module 9's CIC needs no multiplier at all, Module 10's
      CORDIC does trigonometry with shifts and adds. A 4-point FFT joins the list.</p>`,
    },
    {
      kind: "callout",
      tone: "note",
      label: "Where the multipliers come back",
      html: `<p>At 8 points. <code>W¹ = e^(-jπ/4)</code> has real and imaginary parts of <code>√2/2 ≈ 0.7071</code>,
      which is irrational, has to be quantised to a fixed-point constant, and does need real multipliers. That is
      the moment an FFT stops being free — and it is worth knowing that the moment exists, because "the FFT needs
      no multiplier" is true at 4 points and badly wrong at 1024.</p>`,
    },
    { kind: "heading", level: 2, text: "28.4 — What a real FFT core involves" },
    {
      kind: "prose",
      html: `<p>Being straight about the gap between this module and a production core:</p>
      <ul>
        <li><strong>Complex arithmetic throughout</strong> — every value is a pair, every multiply is four real
        multiplies and two adds (or three multiplies with a well-known trick).</li>
        <li><strong>A twiddle ROM</strong> — <code>N/2</code> quantised complex constants, with all of Module 5's
        fixed-point questions about how many bits they need.</li>
        <li><strong>Bit-reversed addressing</strong> — cheap in wiring, fiddly in control.</li>
        <li><strong>Scheduling</strong> — a full parallel butterfly network for N=1024 is enormous, so real cores
        reuse a few butterflies across many cycles, reading and writing a memory. That is Module 15's resource
        sharing and Module 23's datapath control, at a scale where getting the addressing wrong is the default
        outcome.</li>
        <li><strong>Block floating point</strong> — each layer can grow the numbers, so fixed-point cores rescale
        between stages and track a shared exponent.</li>
      </ul>
      <p>Which is why, in a real project, you reach for Vivado's FFT IP core. The point of this module is not to
      compete with it — it is that after building a 4-point transform by hand you can read that core's
      configuration dialog and know what every option means.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "Try this yourself",
      html: `<p>Extend the worked example to 8 points. You will need <code>W¹</code> and <code>W³</code> as
      quantised fixed-point constants, real complex multipliers, and one more layer. Then compare your output
      against a Python <code>numpy.fft.fft</code> of the same integers and see how many bits of the answer survive
      — the answer depends entirely on how many fractional bits you gave the twiddles, which is Module 5's
      question arriving with real consequences.</p>`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — A complete 4-point FFT" },
    {
      kind: "prose",
      html: `<p>Two pipeline stages. The first splits by parity and computes two 2-point DFTs; the second applies
      the twiddles and produces the four bins. Latency is two cycles from <code>start</code>, with
      <code>done</code> pulsing on the cycle the outputs are valid.</p>`,
    },
    { kind: "code", file: "modules/28-fft/examples/ex1_fft4.vhd" },
    {
      kind: "prose",
      html: `<p>The testbench checks two transforms whose answers you can get on paper — and whose expected values
      came from Python's <code>cmath</code> against the textbook definition, not from the same arithmetic the
      design uses.</p>`,
    },
    { kind: "code", file: "modules/28-fft/examples/ex1_fft4_tb.vhd" },
    { kind: "run", exercise: "ex1_fft4", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "foundation",
      label: "The impulse test is the one to think about",
      html: `<p>Feed in <code>(1, 0, 0, 0)</code> and every bin comes out as 1. An impulse contains every frequency
      in equal measure — which is the frequency-domain statement of the same fact Module 7 used in the time domain,
      when an impulse into a FIR read out the coefficients directly.</p>
      <p>And <code>(5,5,5,5)</code> puts everything in bin 0, while <code>(10,-10,10,-10)</code> puts everything in
      bin 2. Constant is DC; alternating every sample is Nyquist. Four samples is enough to see the whole idea.</p>`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — the output stage" },
    {
      kind: "prose",
      html: `<p>Stage 1 is given: it splits the input by parity into <code>E0, E1, O0, O1</code>. Your job is stage
      2 — applying the twiddles and producing the four bins. Six assignments, no multiplier.</p>`,
    },
    { kind: "heading", level: 3, text: "Spec" },
    {
      kind: "prose",
      html: `<ol>
        <li><code>X0 = E0 + O0</code> and <code>X2 = E0 - O0</code>. Twiddle <code>W⁰ = 1</code>, so these are a
        plain sum and difference. Resize to <code>OUT_WIDTH</code> <em>before</em> adding, or the arithmetic
        happens at the narrower width and overflows — Module 5, section 5.11.</li>
        <li><code>X1 = E1 + (-j)·O1</code>. Work out what that gives as a (real, imaginary) pair using the
        swap-and-negate rule from 28.3. <code>O1</code> is real, so as a complex number it is
        <code>(O1, 0)</code>.</li>
        <li><code>X3 = E1 - (-j)·O1</code>.</li>
      </ol>
      <p>Derive the answer rather than looking it up — the whole exercise is the <code>-j</code>, and it is four
      lines of algebra.</p>`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "The failure mode to watch for",
      html: `<p>Getting one imaginary sign backwards produces a spectrum that is <em>mirrored</em>. Every magnitude
      is still correct, so a plot of <code>|X[k]|</code> looks perfect and nothing appears broken until you try to
      reconstruct the signal or measure a phase.</p>
      <p>The testbench's last check catches it without reference to the expected values: for a real input,
      <code>X3</code> must be the complex conjugate of <code>X1</code>. That is a property of the transform itself,
      so it still fails even if you have convinced yourself the table is wrong.</p>`,
    },
    {
      kind: "code",
      file: "modules/28-fft/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m28", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "exact", label: "I can explain why the FFT is exact rather than an approximation of the DFT" },
        { id: "split", label: "I understand the split-by-parity recursion and where the log2(N) layers come from" },
        { id: "bitrev", label: "I can explain why the inputs appear shuffled, and what bit-reversed addressing means" },
        { id: "mj", label: "I derived (re, im) → (im, −re) for multiplication by −j myself" },
        { id: "free", label: "I can say why a 4-point FFT needs no multiplier, and at what size that stops being true" },
        { id: "works", label: "All 43 checks pass, including the conjugate-symmetry one" },
      ],
    },
    {
      kind: "solution",
      html: `<p>Six lines and not a multiplier among them. If yours has one, the <code>-j</code> was treated as
      arithmetic rather than as wiring.</p>`,
      files: ["modules/28-fft/solutions/coursework_solution.vhd"],
    },
    {
      kind: "callout",
      tone: "note",
      label: "Where this sits in the course",
      html: `<p>Module 10 gets you sines and cosines without a multiplier; this one gets you a spectrum. Between
      them they are most of what a receiver's front end does with arithmetic — and Module 14's QPSK demodulator
      would use both.</p>`,
    },
  ],

  quiz: [
    {
      q: "The FFT computes a different, approximate answer compared to the direct DFT. True or false?",
      options: [
        "True — it trades some accuracy for speed",
        "False — it is an algebraic rearrangement giving the exact same result in O(N log N), and in fixed point it is usually MORE accurate because there are fewer operations to accumulate rounding through",
        "True, but only for non-power-of-two sizes",
        "False, but only because modern FPGAs have enough precision to hide the difference",
      ],
      correct: 1,
    },
    {
      q: "What is a butterfly?",
      options: [
        "A tool for visualising frequency spectra",
        "The 2-input, 2-output combine A+W·B, A−W·B that a radix-2 FFT is built from, repeated across log2(N) layers",
        "A window function applied before transforming",
        "An error-correction mechanism specific to fixed-point FFTs",
      ],
      correct: 1,
    },
    {
      q: "Why do the inputs to an FFT network appear in the order 0, 4, 2, 6, 1, 5, 3, 7?",
      options: [
        "It is an arbitrary convention that varies by implementation",
        "Splitting by parity repeatedly sorts indices by their least significant bit first, so each input lands at the position given by reversing its index bits — bit-reversed addressing",
        "To spread memory accesses evenly across banks",
        "To make the twiddle factors come out in ascending order",
      ],
      correct: 1,
    },
    {
      q: "Multiplying a complex value (re, im) by −j gives:",
      options: [
        "(−re, −im)",
        "(im, −re) — a swap and a negate, which in hardware is wiring and an inverter rather than a multiplier",
        "(−im, re)",
        "(re, −im), the complex conjugate",
      ],
      correct: 1,
    },
    {
      q: "A 4-point FFT needs no multiplier. At what point does that stop being true, and why?",
      options: [
        "It never stops being true; FFTs are always multiplier-free",
        "At 8 points, where W¹ = e^(−jπ/4) has irrational parts of about 0.7071 that must be quantised and genuinely multiplied",
        "At 1024 points, where the numbers stop fitting in a DSP block",
        "As soon as the input is complex rather than real",
      ],
      correct: 1,
    },
    {
      q: "You get one imaginary sign backwards. What do you see?",
      options: [
        "Obviously wrong output — large errors in every bin",
        "A mirrored spectrum: every magnitude still correct, so a |X[k]| plot looks perfect and nothing appears broken until you reconstruct the signal or measure a phase",
        "The transform fails to complete",
        "Only bin 0 is affected",
      ],
      correct: 1,
      explain:
        "Which is why the testbench checks conjugate symmetry — a property of the transform itself, independent of the expected-value table.",
    },
    {
      q: "Feeding (1, 0, 0, 0) into the 4-point FFT gives 1 in every bin. Why?",
      options: [
        "Because the twiddle factors are all 1 for an impulse",
        "An impulse contains every frequency in equal measure — the frequency-domain form of the same fact M07 used when an impulse into a FIR read out its coefficients",
        "Because the design has a bug at zero input",
        "Because the DFT of any input with a single non-zero sample is undefined",
      ],
      correct: 1,
    },
  ],
};

export default M28;
