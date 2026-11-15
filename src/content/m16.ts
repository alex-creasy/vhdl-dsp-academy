/* ============================================================
   Module 16 — The FFT

   Split out of M14, which used to be "CORDIC & FFT Concepts" and
   covered both badly: CORDIC got four sections and a coursework, the
   FFT got two sections and an apology for having no exercise.

   The scope here is deliberate and stated in the module itself. A
   general N-point FFT core is production work. A FIXED 4-point one is
   small enough to trace on paper, needs only the twiddles 1 and -j,
   and therefore needs no multiplier at all -- which turns out to be the
   most interesting thing in the module rather than a limitation of it.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M16: ModuleInput = {
  id: "m16",
  index: 16,
  group: "DSP CORE",
  title: "The FFT",
  tagline:
    "The same answer as the DFT, computed in a fraction of the work — and at four points, computed with no multiplier whatsoever.",

  theory: [
    { kind: "heading", level: 2, text: "16.1 — What a frequency-domain question actually is" },
    {
      kind: "prose",
      html: `<p>Before any equation: what are we asking? Given a sequence of samples, we want to know
      <em>how much of each frequency is in it</em>. That is the whole ambition, and there is a way to answer it
      that a schoolchild could invent.</p>
      <p>To find out whether a signal contains a 400 Hz tone, multiply it by a 400 Hz tone and add up the result.
      If the two line up, the products are consistently positive and the sum grows. If they do not, the products
      swing above and below zero and cancel. That is it. That is the Discrete Fourier Transform.</p>`,
    },
    {
      kind: "viz",
      viz: "dftCorrelation",
      config: {},
      title: "INTERACTIVE — SLIDE THE TEST FREQUENCY AND WATCH IT CANCEL",
      caption:
        "The bars are the actual products the actual equation sums. Match the frequencies and nothing cancels; " +
        "mismatch them and the sum collapses to almost nothing. The DFT is not detecting anything clever \u2014 " +
        "it is relying on mismatched sinusoids averaging to zero.",
    },
    {
      kind: "callout",
      tone: "foundation",
      label: "Why complex, and why that is easier rather than harder",
      html: `<p>Correlating against a cosine has a flaw: a signal that is a <em>sine</em> at the same frequency
      correlates to zero, because they are a quarter cycle apart and the products cancel. Present, and invisible.</p>
      <p>The fix is to test against both a cosine and a sine, and keep both answers. Those two numbers are the
      real and imaginary parts of one complex number, and the reason Euler's formula shows up everywhere in this
      subject:</p>
      <p style="text-align:center;font-family:var(--font-mono)">e<sup>-jθ</sup> = cos θ &minus; j&middot;sin θ</p>
      <p style="margin-bottom:0">The complex exponential is not a sophistication. It is a bookkeeping device for
      carrying two correlations at once, and its magnitude tells you how much of that frequency is present while
      its angle tells you the phase. Try the imaginary toggle on the diagram above with a sine input and you will
      see exactly why one correlation is not enough.</p>`,
    },
    { kind: "heading", level: 2, text: "16.2 — The DFT, and why nobody computes it directly" },
    {
      kind: "prose",
      html: `<p>Module 9 introduced the frequency response as the z-transform evaluated on the unit circle. The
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
    { kind: "heading", level: 2, text: "16.3 — Split by parity, and keep splitting" },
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
      <p>If that shape feels familiar it should: Module 14's CORDIC is the same idea — a small structure, repeated,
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
    {
      kind: "viz",
      viz: "fftRecursion",
      config: {},
      title: "PRESS SPLIT — DIVIDE AND CONQUER, ONE LAYER AT A TIME",
      caption:
        "Keep splitting until every group holds one sample, because the DFT of a single sample IS that sample. " +
        "All the work has moved into the combining passes on the way back up \u2014 and the leaves arrive in " +
        "bit-reversed order as a consequence of the splitting, not as a design choice.",
    },
    { kind: "heading", level: 2, text: "16.4 — Where the saving actually comes from" },
    {
      kind: "prose",
      html: `<p>"Exploit symmetry in the twiddle factors" is the sentence every textbook uses and it explains
      nothing. There are exactly two symmetries, both visible on the unit circle, and between them they are the
      entire <code>O(N log N)</code>.</p>
      <ul>
        <li><strong>Periodicity:</strong> <code>W<sup>k+N</sup> = W<sup>k</sup></code>. Go all the way round and
        you are back where you started, so the direct sum keeps recomputing the same handful of constants.</li>
        <li><strong>Half-wave symmetry:</strong> <code>W<sup>k+N/2</sup> = -W<sup>k</sup></code>. The far side of
        the circle is the near side negated \u2014 so half of the products in the direct sum are the negatives of
        the other half, and computing both is doing the same multiply twice and throwing one away.</li>
      </ul>
      <p>The butterfly is precisely the structure that computes such a pair <em>once</em>: <code>A + W·B</code>
      and <code>A - W·B</code> share the multiply. That is the saving. Not a trick, not an approximation \u2014
      just declining to multiply the same two numbers twice.</p>`,
    },
    {
      kind: "viz",
      viz: "twiddleWheel",
      config: {},
      title: "INTERACTIVE — THE ROOTS OF UNITY, AND WHICH ONES ARE FREE",
      caption:
        "Every twiddle is a point on the unit circle, so every twiddle is a pure rotation \u2014 magnitude " +
        "exactly 1, which is why a butterfly can at most double a value and never more. Slide N and k and watch " +
        "which land on an axis: those are free, and at N=4 all of them do.",
    },
    { kind: "heading", level: 2, text: "16.5 — Four points, and the multipliers vanish" },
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
      appears in a resource report. The same theme has run through the whole DSP half of this course — Module 12's
      leaky integrator replaced a multiply with a shift, Module 13's CIC needs no multiplier at all, Module 14's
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
    { kind: "heading", level: 2, text: "16.6 — The whole algorithm, one butterfly at a time" },
    {
      kind: "prose",
      html: `<p>Everything above is the argument. This is the algorithm actually running: an 8-point transform,
      in place, butterfly by butterfly. Press PLAY, or scrub to the step you want to sit on.</p>`,
    },
    {
      kind: "viz",
      viz: "fftWalkthrough",
      config: {},
      title: "WALKTHROUGH — AN 8-POINT FFT, IN PLACE",
      caption:
        "The real algorithm on real numbers, not a schematic standing in for one \u2014 the final frame agrees " +
        "with a direct DFT to fifteen decimal places, which the test suite checks. Notice that both rows of each " +
        "butterfly are overwritten from the same two old values: that is what lets an FFT work IN PLACE, and it " +
        "is why a production core is a memory plus one butterfly rather than the whole network in silicon.",
    },
    {
      kind: "callout",
      tone: "note",
      label: "Decimation in time, and its mirror image",
      html: `<p>What you just watched splits the <em>input</em> by parity, which is <strong>decimation in
      time</strong> (DIT): bit-reversed input, natural-order output, twiddles applied before the butterfly.</p>
      <p>Split the <em>output</em> by parity instead and you get <strong>decimation in frequency</strong> (DIF):
      natural input, bit-reversed output, twiddles applied after. Identical operation count, identical results.</p>
      <p style="margin-bottom:0">The reason to know both: cascade a DIF forward transform with a DIT inverse and
      the two reorderings cancel, so neither needs a bit-reversal pass. Convolution via FFT does exactly this, and
      it is why some cores appear to need no reordering at all.</p>`,
    },
    { kind: "heading", level: 2, text: "16.7 — Inside one butterfly" },
    {
      kind: "prose",
      html: `<p>The complex multiply is where a fixed-point FFT's cost and its error both live, so it is worth
      taking apart rather than writing as one line of algebra.</p>`,
    },
    {
      kind: "viz",
      viz: "butterflyStep",
      config: {},
      title: "WALKTHROUGH — FOUR MULTIPLIES, OR THREE",
      caption:
        "Step through it. The four-multiply form is the definition; the three-multiply form trades two extra " +
        "adds for one fewer multiply, which on an FPGA is a real trade because DSP blocks are scarce and adders " +
        "are not. The last step is where the bit growth comes from.",
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "Three multiplies instead of four",
      html: `<p>The standard complex multiply <code>(a+jb)(c+jd) = (ac-bd) + j(ad+bc)</code> is four real
      multiplies and two adds. Karatsuba's identity does it in three:</p>
      <p style="font-family:var(--font-mono);margin-left:14px">
        k1 = c&middot;(a + b)<br>
        k2 = a&middot;(d &minus; c)<br>
        k3 = b&middot;(c + d)<br>
        result = (k1 &minus; k3) + j&middot;(k1 + k2)
      </p>
      <p>Three multiplies, five adds. Verify it on paper before believing it \u2014 the course's test suite checks
      it on three cases, and doing it yourself once is worth more.</p>
      <p style="margin-bottom:0">Whether it is a win depends entirely on what you have run out of. If the design
      is DSP-limited it is free area; if it is LUT-limited it makes things worse. That is Module 2's utilisation
      report deciding an arithmetic question.</p>`,
    },
    { kind: "heading", level: 2, text: "16.8 — What a real FFT core involves" },
    {
      kind: "prose",
      html: `<p>Being straight about the gap between this module and a production core:</p>
      <ul>
        <li><strong>Complex arithmetic throughout</strong> — every value is a pair, every multiply is four real
        multiplies and two adds (or three multiplies with a well-known trick).</li>
        <li><strong>A twiddle ROM</strong> — <code>N/2</code> quantised complex constants, with all of Module 9's
        fixed-point questions about how many bits they need.</li>
        <li><strong>Bit-reversed addressing</strong> — cheap in wiring, fiddly in control.</li>
        <li><strong>Scheduling</strong> — a full parallel butterfly network for N=1024 is enormous, so real cores
        reuse a few butterflies across many cycles, reading and writing a memory. That is Module 32's resource
        sharing and Module 8's datapath control, at a scale where getting the addressing wrong is the default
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
      — the answer depends entirely on how many fractional bits you gave the twiddles, which is Module 9's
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
    { kind: "code", file: "modules/16-fft/examples/ex1_fft4.vhd" },
    {
      kind: "prose",
      html: `<p>The testbench checks two transforms whose answers you can get on paper — and whose expected values
      came from Python's <code>cmath</code> against the textbook definition, not from the same arithmetic the
      design uses.</p>`,
    },
    { kind: "code", file: "modules/16-fft/examples/ex1_fft4_tb.vhd" },
    { kind: "run", exercise: "ex1_fft4", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "foundation",
      label: "The impulse test is the one to think about",
      html: `<p>Feed in <code>(1, 0, 0, 0)</code> and every bin comes out as 1. An impulse contains every frequency
      in equal measure — which is the frequency-domain statement of the same fact Module 11 used in the time domain,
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
        happens at the narrower width and overflows — Module 9, section 9.11.</li>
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
      kind: "fileRef",
      label: "Files for this exercise",
      files: [
        {
          path: "modules/16-fft/coursework/coursework2_skeleton.vhd",
          note: "Skeleton to edit",
        },
        {
          path: "modules/16-fft/coursework/coursework_skeleton.vhd",
          note: "Skeleton to edit",
        },
        {
          path: "modules/16-fft/coursework/coursework2_tb.vhd",
          note: "Self-checking testbench — don't edit",
        },
        {
          path: "modules/16-fft/coursework/coursework_tb.vhd",
          note: "Self-checking testbench — don't edit",
        },
      ],
    },
    {
      kind: "code",
      file: "modules/16-fft/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m16", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "exact", label: "I can explain why the FFT is exact rather than an approximation of the DFT" },
        { id: "split", label: "I understand the split-by-parity recursion and where the log2(N) layers come from" },
        { id: "bitrev", label: "I can explain why the inputs appear shuffled, and what bit-reversed addressing means" },
        { id: "mj", label: "I derived (re, im) → (im, −re) for multiplication by −j myself" },
        { id: "free", label: "I can say why a 4-point FFT needs no multiplier, and at what size that stops being true" },
        { id: "works", label: "All 43 checks pass, including the conjugate-symmetry one" },
        { id: "corr", label: "I can explain the DFT as a correlation, and why mismatched frequencies cancel" },
        { id: "complex", label: "I can say why one correlation isn't enough, and what the imaginary part is for" },
        { id: "symmetry", label: "I can name the two twiddle symmetries and show how the butterfly exploits both" },
        { id: "inplace", label: "I understand why an FFT can work in place, and what that means for a real core" },
        { id: "ditdif", label: "I know the difference between decimation in time and in frequency, and why cascading them cancels the reordering" },
        { id: "bitrev_hw", label: "My address generator produces a genuine permutation, and I can say why reversing a bus is free" },
      ],
    },
    {
      kind: "solution",
      html: `<p>Six lines and not a multiplier among them. If yours has one, the <code>-j</code> was treated as
      arithmetic rather than as wiring.</p>`,
      files: ["modules/16-fft/solutions/coursework_solution.vhd"],
    },
    { kind: "heading", level: 2, text: "Coursework 2 — bit-reversed addressing" },
    {
      kind: "prose",
      html: `<p>The recursion leaves the samples in the order 0, 4, 2, 6, 1, 5, 3, 7. Something has to produce
      that order, and how much it costs decides whether decimation-in-time is a reasonable thing to build a core
      around at all.</p>`,
    },
    {
      kind: "viz",
      viz: "bitReversal",
      config: {},
      title: "INTERACTIVE — WATCH AN INDEX TURN INTO ITS REVERSE",
      caption:
        "Drag the index and watch the bits cross over. Notice that the permutation is its own inverse: whatever " +
        "3 maps to, that value maps back to 3. An in-place FFT can therefore reorder with simple pairwise swaps " +
        "and no second buffer.",
    },
    { kind: "heading", level: 3, text: "Spec" },
    {
      kind: "prose",
      html: `<ol>
        <li>A combinational reverser: bit <code>i</code> of the input becomes bit
        <code>ADDR_BITS-1-i</code> of the output. A <code>for … generate</code> says it directly.</li>
        <li>An ordinary up-counter, respecting <code>reset</code> and <code>en</code>.</li>
        <li>The counter's output, reversed, driving <code>addr</code>.</li>
      </ol>
      <p>Before writing any of it, work out what part 1 costs in gates. The answer is the point of the
      exercise.</p>`,
    },
    {
      kind: "callout",
      tone: "foundation",
      label: "It costs nothing, and that is why the algorithm is usable",
      html: `<p>Reversing a bus is not an operation. It is a choice about which wire goes where, resolved at
      elaboration, and it appears in no timing report and no utilisation report. A counter whose outputs are
      connected backwards <em>is</em> a bit-reversed address generator.</p>
      <p style="margin-bottom:0">If it cost a barrel shifter, nobody would use decimation-in-time. A great deal of
      FPGA design turns on this distinction between things that are computed and things that are wired \u2014
      Module 1's LUTs and Module 16's twiddle by <code>-j</code> are the same observation from other
      directions.</p>`,
    },
    {
      kind: "code",
      file: "modules/16-fft/coursework/coursework2_skeleton.vhd",
      name: "coursework2_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework2_m16", label: "Simulate coursework 2" },
    {
      kind: "callout",
      tone: "warn",
      label: "The check that matters is the permutation one",
      html: `<p>The testbench verifies the exact sequence, but it also verifies that every address appears
      <em>exactly once</em>. A reverser that maps two indices to the same address would silently read one sample
      twice and never read another \u2014 and the resulting spectrum would look entirely plausible. Wrong, smooth,
      and impossible to spot by eye.</p>
      <p style="margin-bottom:0">It also checks that <code>en</code> low genuinely freezes the address. A design
      that ignores <code>en</code> produces a perfect sequence at the wrong times, which surfaces as a memory
      corruption bug three modules away from its cause.</p>`,
    },
    {
      kind: "solution",
      html: `<p>Two <code>for … generate</code> loops and a counter. If your reverser has a process, a loop
      variable or a temporary signal in it, it is doing at runtime what could have been done by the wiring.</p>`,
      files: ["modules/16-fft/solutions/coursework2_solution.vhd"],
    },
    {
      kind: "callout",
      tone: "note",
      label: "Where this sits in the course",
      html: `<p>Module 14 gets you sines and cosines without a multiplier; this one gets you a spectrum. Between
      them they are most of what a receiver's front end does with arithmetic — and Module 25's QPSK demodulator
      would use both.</p>`,
    },
  ],

  quiz: [
    {
      q: "The FFT computes a different, approximate answer compared to the direct DFT. True or false?",
      options: [
        "False, but only because modern FPGAs carry enough precision to hide a difference that would show up in a narrower fixed-point datapath",
        "True for non-power-of-two sizes, where the mixed-radix decomposition does not divide evenly and the remainder has to be approximated",
        "False — it is an algebraic rearrangement giving the same result in O(N log N), and in fixed point it is usually MORE accurate, with fewer roundings",
        "True — it trades a little accuracy for a large speed-up, which is why a direct DFT is still used where precision matters more than throughput",
      ],
      correct: 2,
      explain:
        "The FFT computes exactly the same sum as the direct DFT; it only rearranges the arithmetic so that shared partial sums are computed once, cutting the work from N² to about N·log2(N) operations. Mathematically the answer is identical for any size. In fixed point it is usually more accurate, because each output passes through about log2(N) roundings instead of N. The speed is gained without trading away accuracy.",
    },
    {
      q: "What is a butterfly?",
      options: [
        "An error-correction step specific to fixed-point FFTs, which redistributes the rounding error between the real and imaginary halves",
        "The 2-input, 2-output combine A+W\u00b7B, A\u2212W\u00b7B that a radix-2 FFT is built from, repeated across log2(N) layers",
        "A window function applied to the input block before transforming, so named for the shape of its taper at the two ends",
        "A way of plotting a spectrum in which positive and negative frequencies are drawn as mirrored wings about the centre bin",
      ],
      correct: 1,
      explain:
        "A radix-2 butterfly takes two values A and B and outputs A + W·B and A - W·B, where W is a twiddle factor; it is named for the crossing lines in the usual diagram. An N-point FFT is log2(N) layers of N/2 butterflies. It is not a window function, an error correction step or a plotting style.",
    },
    {
      q: "Why do the inputs to an FFT network appear in the order 0, 4, 2, 6, 1, 5, 3, 7?",
      options: [
        "It makes the twiddle factors come out in ascending order of angle, so a single counter can address the twiddle ROM directly without a lookup",
        "It is an arbitrary convention that differs between implementations; any consistent ordering of the inputs produces the same spectrum",
        "Splitting by parity repeatedly sorts indices by their least significant bit first, so each input lands at the position given by reversing its index bits",
        "It spreads the memory accesses evenly across the RAM banks, which is what lets both operands of a butterfly be fetched in the same cycle",
      ],
      correct: 2,
      explain:
        "Decimation in time splits the input into even and odd samples, then splits each half again, and so on; each split sorts by the next bit up, starting from the least significant. After log2(N) splits each input's position is its index with the bits reversed: 1 = 001 becomes 100 = 4, so input 4 sits second, and so on. Any other order would need different butterflies, so it is not an arbitrary convention.",
    },
    {
      q: "Multiplying a complex value (re, im) by \u2212j gives:",
      options: [
        "(im, \u2212re) — a swap and a negate, which in hardware is wiring and an inverter rather than a multiplier",
        "(\u2212re, \u2212im) — a negation of both parts, since multiplying twice by j is what produces the half turn",
        "(re, \u2212im) — the complex conjugate, which is the reflection of the value in the real axis",
        "(\u2212im, re) — a swap and a negate on the other component, which is the quarter turn in the opposite direction",
      ],
      correct: 0,
      explain:
        "(re + j·im)·(-j) = -j·re - j²·im = im - j·re, so the result is (im, -re): swap the two parts and negate the new imaginary part. In hardware that is crossed wires and a negation, no multiplier. Multiplying by +j would give (-im, re), the quarter turn the other way, and (re, -im) is the conjugate, which is a reflection, not a rotation.",
    },
    {
      q: "A 4-point FFT needs no multiplier. At what point does that stop being true, and why?",
      options: [
        "At 1024 points, where the accumulated word growth stops fitting a single DSP block and the twiddle multiply has to be split across two",
        "As soon as the input is complex rather than real, since a complex sample cannot be combined with another by wiring and negation alone",
        "At 8 points, where W\u00b9 = e^(\u2212j\u03c0/4) has irrational parts of about 0.7071 that must be quantised and genuinely multiplied",
        "It never stops being true: every twiddle factor is a power of j, so an FFT of any size can be built from swaps, negations and adds",
      ],
      correct: 2,
      explain:
        "Up to 4 points, every twiddle factor is a power of -j: 1, -j, -1 and j, all of which are swaps and negations. An 8-point FFT also needs W¹ = e^(-jπ/4) = 0.7071 - 0.7071j, and its parts are irrational, so they must be quantised to a fixed-point constant and genuinely multiplied. Larger sizes need more such factors, so the claim that twiddles are always powers of j is false from N = 8 on.",
    },
    {
      q: "In one sentence, what is a single DFT bin?",
      options: [
        "A correlation: multiply the signal by a test sinusoid at that frequency and add up the products",
        "A running average of the signal taken over exactly one period of that bin's frequency",
        "A filter that passes one frequency and blocks all the others, applied to the block of samples",
        "The signal's instantaneous value at that sample, re-expressed in the frequency domain",
      ],
      correct: 0,
      explain:
        "And when the test frequency doesn't match, the products swing above and below zero and cancel. That cancellation is the entire mechanism.",
    },
    {
      q: "Why correlate against a complex exponential rather than just a cosine?",
      options: [
        "It halves the number of bins that have to be computed, because a complex correlation covers the positive and negative frequency of each pair at once",
        "Complex arithmetic maps better onto a DSP slice, which can compute a real and an imaginary product in the same cycle, so the complex form is simply faster",
        "A sine at the same frequency correlates to ZERO against a cosine — present and invisible. Testing against both catches any phase, and the pair are the real and imaginary parts",
        "It is a mathematical convention carried over from continuous-time analysis and has no practical consequence for a real-valued input signal",
      ],
      correct: 2,
      explain:
        "Correlating a signal against cos(ωn) measures only its cosine component at ω; a sine at the same frequency correlates to zero, so a pure tone could be present and invisible depending on its phase. Correlating against e^(-jωn) = cos(ωn) - j·sin(ωn) measures both at once, as the real and imaginary parts, so the magnitude reveals the tone whatever its phase. It is the phase problem, not speed or convention, that forces the complex form.",
    },
    {
      q: "\"Exploit symmetry in the twiddle factors\" means, concretely:",
      options: [
        "W^(k+N) = W^k and W^(k+N/2) = \u2212W^k — half the direct sum's products are the negatives of the other half, so a butterfly does the pair with ONE multiply",
        "The input block must be symmetric about its centre for the decomposition to hold, which is why a window is applied before transforming",
        "The FFT's output is conjugate-symmetric for a real input, so only the lower half of the bins is computed and the upper half is mirrored",
        "The twiddle factors are symmetric about the real axis, so only half of them have to be stored and the rest are read out conjugated",
      ],
      correct: 0,
      explain:
        "Twiddle factors repeat and flip: W^(k+N) = W^k, and W^(k+N/2) = -W^k, so the product W·B is used once added and once subtracted. That is why a butterfly computes A + W·B and A - W·B with a single multiply. Conjugate symmetry of a real input's output is a separate, real saving, but it is not what the FFT's speed-up comes from.",
    },
    {
      q: "Why can an FFT work in place, with no second buffer?",
      options: [
        "Each butterfly overwrites both its rows using only the two old values it just read, so nothing still needed is destroyed — a real core is a memory plus one butterfly",
        "It cannot: every FFT needs a second buffer, and implementations that appear to work in place are quietly ping-ponging between two halves of one RAM",
        "Because the twiddle factors live in a separate ROM, the sample memory is free to be rewritten as the layers advance without any risk of a collision",
        "Because bit-reversed addressing visits each location exactly once per layer, so a value is never read again after the cycle in which it is overwritten",
      ],
      correct: 0,
      explain:
        "Each butterfly reads two values, computes two results from them and writes the results back to the same two locations, and no other butterfly in that layer needs the old values. So the transform can overwrite its own data layer by layer in one N-word memory. That is why a memory-based FFT core is a RAM plus one butterfly unit and an address generator. It is not secretly ping-ponging; bit reversal concerns the order of inputs, not why overwriting is safe.",
    },
    {
      q: "What's the difference between decimation in time and decimation in frequency?",
      options: [
        "DIT splits the input by parity (bit-reversed in, natural out); DIF splits the output. Same operation count — and cascading one of each cancels the reordering",
        "DIF is an approximation that trades some accuracy for a shorter critical path, which is why DIT is preferred where precision matters",
        "DIT handles real-valued inputs and DIF complex ones, so a real signal is transformed with DIT and a baseband I/Q pair with DIF",
        "DIT requires a power-of-two length whereas DIF works for any length, which is what makes DIF the usual choice for arbitrary block sizes",
      ],
      correct: 0,
      explain:
        "Decimation in time splits the input samples by parity, so its input is in bit-reversed order and its output is natural; decimation in frequency splits the output bins, so its input is natural and its output is bit-reversed. Both do the same number of operations and are equally exact. A DIF transform followed by a DIT inverse therefore hands over data in exactly the order the second wants, so neither needs a reordering pass.",
    },
    {
      q: "A complex multiply can be done with three real multiplies instead of four. When is that worth doing on an FPGA?",
      options: [
        "Never in practice: the three-multiply form is algebraically equal but numerically worse, because the shared sub-expression is rounded twice",
        "Only when the inputs are real-valued, where one of the four products is zero anyway and the rearrangement costs nothing to apply",
        "When the design is short of DSP blocks and has LUTs spare: it trades one multiply for two extra adds. If it is LUT-limited instead, it makes things worse",
        "Always, since fewer arithmetic operations is strictly better and the two additional additions are absorbed into the DSP slice's own adder",
      ],
      correct: 2,
      explain:
        "Karatsuba's form computes the complex product with three real multiplies and five adds, against four multiplies and two adds, so it gives up a multiplier for extra adders. That is a win when DSP blocks are the scarce resource and LUTs are spare, and a loss when LUTs are scarce. Note that the option slightly undercounts the cost: it is three extra adds, not two (or one, if the twiddle's pre-adds are precomputed). It is exact, not numerically worse, and not always better.",
    },
    {
      q: "How much does reversing an address bus cost in hardware?",
      options: [
        "A lookup table of 2^ADDR_BITS entries, which is why bit-reversed addressing is only practical for small transform sizes",
        "One clock cycle of latency per address bit, since the bits have to be shifted out of one register and into another in reverse order",
        "A barrel shifter, which is the reason bit reversal is usually the most expensive single part of an FFT implementation",
        "Nothing — it is a choice about which wire goes where, resolved at elaboration, and appears in no timing or utilisation report",
      ],
      correct: 3,
      explain:
        "If it cost a barrel shifter nobody would use decimation-in-time. A lot of FPGA design turns on the difference between things computed and things wired.",
    },
    {
      q: "You get one imaginary sign backwards. What do you see?",
      options: [
        "Only bin 0 is affected, since that is the one bin whose twiddle factor is purely real and therefore sensitive to the imaginary sign",
        "The transform fails to complete: the conjugate-symmetry check in the datapath detects the inconsistency and holds the done flag low",
        "A mirrored spectrum: every magnitude still correct, so a |X[k]| plot looks perfect and nothing seems broken until you reconstruct or measure a phase",
        "Obviously wrong output, with large errors in every bin, because the sign error propagates through every layer of butterflies that follows it",
      ],
      correct: 2,
      explain:
        "Which is why the testbench checks conjugate symmetry — a property of the transform itself, independent of the expected-value table.",
    },
    {
      q: "Feeding (1, 0, 0, 0) into the 4-point FFT gives 1 in every bin. Why?",
      options: [
        "Because every twiddle factor multiplies a zero except the first, so each bin reduces to the single non-zero sample passed straight through",
        "Because the DFT of an input with only one non-zero sample is undefined, and the all-ones result is what the fixed-point datapath produces instead",
        "An impulse contains every frequency in equal measure — the frequency-domain form of the fact M11 used when an impulse into a FIR read out its coefficients",
        "Because the design has a corner-case bug at zero input, which is why the testbench uses a step rather than an impulse for its main check",
      ],
      correct: 2,
      explain:
        "A single impulse contains every frequency equally: each DFT bin is the sum of x[n]·W^(nk), and with only x[0] = 1 non-zero, every bin is W^0 = 1. This is the frequency-domain view of Module 11's result, where an impulse into a FIR filter read out its coefficients, and the flat spectrum is what an impulse looks like. The DFT of an impulse is well defined, and the result is correct, not a bug.",
    },
  ],
};

export default M16;
