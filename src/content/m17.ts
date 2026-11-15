/* ============================================================
   Module 17 — Building an FFT

   M16 establishes that the FFT is (N/2)·log2(N) butterflies. This
   module is about the fact that WHERE you put them is the entire
   engineering problem, and that the arithmetic is the easy part.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M17: ModuleInput = {
  id: "m17",
  index: 17,
  group: "DSP CORE",
  title: "Building an FFT: Architecture, Scheduling & Twiddles",
  tagline:
    "The algorithm fixes how many butterflies you need. Everything else — area, throughput, memory, and most of the design effort — comes from deciding where to put them.",

  theory: [
    { kind: "heading", level: 2, text: "17.1 — One algorithm, three machines" },
    {
      kind: "prose",
      html: `<p>Module 16 established the count: an <code>N</code>-point FFT is
      <code>(N/2)·log2(N)</code> butterfly operations. For <code>N = 1024</code> that is 5120. Nothing you do
      changes that number.</p>
      <p>What you choose is how many of those operations happen <em>at the same time</em> — and the answers sit at
      opposite ends of a very wide range. Build all 5120 butterflies and you get a transform every clock and a
      design nothing will fit. Build one and reuse it 5120 times and you get a tiny core that takes 5120 clocks.
      Build ten, one per stage, and samples stream through continuously.</p>`,
    },
    {
      kind: "viz",
      viz: "fftArchitectures",
      config: {},
      title: "INTERACTIVE — THE SAME TRANSFORM, THREE WAYS",
      caption:
        "Slide N and switch architecture. Hardware times time is nearly constant, because the algorithm's " +
        "butterfly count doesn't care how you arrange it. You are choosing where to spend, not how much.",
    },
    {
      kind: "callout",
      tone: "foundation",
      label: "The question that actually decides it",
      html: `<p>Not "how fast is it" but <strong>"where does the data come from?"</strong></p>
      <p>If samples arrive continuously from an ADC — radio, radar, instrumentation, audio — a pipelined core is
      almost always right, because it consumes one sample per clock forever and needs no input buffer at all.
      Anything else means storing a block while the previous one is transformed, and you have just added a memory
      bigger than the one you were trying to save.</p>
      <p style="margin-bottom:0">If the data is already in memory and arrives in bursts, a memory-based core is
      almost always right, because the buffering exists anyway and the butterfly is the only thing you are paying
      for.</p>`,
    },
    { kind: "heading", level: 2, text: "17.2 — Pipelined: the delay-feedback structure" },
    {
      kind: "prose",
      html: `<p>The pipelined shape deserves a closer look because it is the one that seems impossible at first.
      A butterfly needs two inputs that are <code>N/2</code> samples apart in the first stage, and samples arrive
      one at a time. How can it start?</p>
      <p>It stores them. Stage 1 has a delay line of <code>N/2</code> words: for the first <code>N/2</code>
      samples it does nothing but fill, and for the next <code>N/2</code> it pairs each arriving sample with the
      one from half a block ago. Stage 2's delay line is <code>N/4</code>, stage 3's <code>N/8</code>, and so on
      down to 1.</p>
      <p>The total storage is <code>N/2 + N/4 + … + 1 = N-1</code> words — one word less than simply buffering the
      whole block, so this structure is not saving memory. What it buys is that no sample ever waits: the core is
      always doing useful work, and its latency is one block rather than two.</p>`,
    },
    {
      kind: "callout",
      tone: "note",
      label: "R2SDF, R2MDC, R4SDF and other alphabet soup",
      html: `<p>The structure above is <strong>R2SDF</strong> — radix-2, single-path, delay feedback. You will
      meet the acronym in every FFT IP datasheet and it decodes exactly as it reads. <strong>MDC</strong>
      (multi-path delay commutator) uses two data paths and half the delay per stage, trading memory for
      multiplexing. <strong>R4</strong> variants use radix-4 butterflies.</p>
      <p style="margin-bottom:0">The names are worth knowing only so the datasheets stop being opaque. The ideas
      underneath are: how many samples in parallel, how much delay, and which radix.</p>`,
    },
    { kind: "heading", level: 2, text: "17.3 — Radix-4, and why bigger radices help" },
    {
      kind: "prose",
      html: `<p>Splitting by two is not the only option. Split by four and each stage handles four inputs at once,
      so an <code>N</code>-point transform needs <code>log4(N)</code> stages instead of <code>log2(N)</code> —
      half as many.</p>
      <p>Fewer stages means fewer twiddle multiplications overall, and it means fewer passes through memory in a
      memory-based core, which is often the real bottleneck. A radix-4 butterfly also has a pleasant property: its
      internal twiddles are <code>1, -j, -1, j</code>, all free, exactly as in Module 16's 4-point transform. The
      multiplies happen only <em>between</em> stages.</p>
      <p>The cost is a bigger, less regular butterfly, and the constraint that <code>N</code> must be a power of
      four. <strong>Split-radix</strong> mixes radix-2 and radix-4 to get the lowest known operation count for a
      power-of-two FFT, at the price of an irregular structure that is harder to pipeline — which is why it is
      common in software and rare in hardware.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "The general rule, and when it stops",
      html: `<p>Higher radix always reduces the number of stages and the number of non-trivial twiddles. It always
      increases butterfly complexity and forces <code>N</code> to be a power of the radix. Radix-4 is the usual
      sweet spot; radix-8 appears in very large transforms; beyond that the butterfly stops being a simple thing
      and the regularity that made the FFT attractive is gone.</p>`,
    },
    { kind: "heading", level: 2, text: "17.4 — The twiddle ROM" },
    {
      kind: "prose",
      html: `<p>Every non-trivial twiddle is a stored constant, and there are <code>N/2</code> distinct ones. At
      <code>N = 1024</code> with 18-bit real and imaginary parts that is 4.6 kB — real block RAM, which is
      Module 7's resource, and it competes with the data memory.</p>
      <p>Almost all of it is redundant, and the redundancy is the same unit-circle symmetry that made the FFT fast
      in the first place.</p>`,
    },
    {
      kind: "viz",
      viz: "twiddleRom",
      config: {},
      title: "INTERACTIVE — HOW LITTLE YOU ACTUALLY HAVE TO STORE",
      caption:
        "Each step folds the circle again. An eighth is enough to reconstruct every twiddle, using a sign flip " +
        "and a real/imaginary swap — an inverter and some wiring, the same currency as bit reversal.",
    },
    {
      kind: "callout",
      tone: "warn",
      label: "How many bits should a twiddle have?",
      html: `<p>More than the data, and this surprises people. A twiddle error is a <em>multiplicative</em> error:
      it scales and rotates every value passing through, and the effect accumulates over
      <code>log2(N)</code> stages. Data quantisation error is additive and averages out; twiddle error does not.</p>
      <p style="margin-bottom:0">The rule of thumb is two to four bits more than the data path. With 16-bit data,
      18-bit twiddles — which is why 18 shows up everywhere, and it is not a coincidence that Xilinx DSP48 blocks
      take an 18-bit operand.</p>`,
    },
    { kind: "heading", level: 2, text: "17.5 — Scheduling, and where the design effort really goes" },
    {
      kind: "prose",
      html: `<p>A memory-based core is one butterfly, one RAM and an address generator. The butterfly is fifty
      lines. The address generator is the module.</p>
      <p>Each stage reads pairs a different distance apart: stage 1 pairs samples <code>N/2</code> apart, stage 2
      <code>N/4</code>, and so on. The twiddle index changes with both the stage and the position within it. Two
      values must be read and two written every cycle, which means either a dual-port RAM or two banks with a
      conflict-free mapping.</p>
      <p>This is Module 8's datapath control at a scale where getting it wrong is the default outcome — and it is
      why FFT IP cores exist. Not because the arithmetic is hard.</p>`,
    },
    {
      kind: "callout",
      tone: "foundation",
      label: "The in-place property is what makes this possible",
      html: `<p>Module 16's walkthrough showed each butterfly overwriting both its rows from the same two values
      it just read. That is what lets a memory-based core hold exactly <code>N</code> words rather than two
      buffers — read two, compute, write the same two addresses back.</p>
      <p style="margin-bottom:0">It also means the two reads and two writes are to <em>known, paired</em>
      addresses, which is what makes a conflict-free two-bank scheme possible at all. An algorithm that wrote
      somewhere unpredictable would need a dual-port memory and twice the bandwidth.</p>`,
    },
    { kind: "heading", level: 2, text: "17.6 — Streaming interfaces, and the awkward truth about ordering" },
    {
      kind: "prose",
      html: `<p>A real core has an AXI4-Stream input and output (Module 23), a configuration channel for
      transform size and direction, and status flags for overflow and block exponent (Module 18).</p>
      <p>The awkward part is ordering. A decimation-in-time core wants bit-reversed input; a decimation-in-frequency
      core produces bit-reversed output. Something has to reorder, and doing it needs a whole extra block of
      memory and a whole block of latency — unless you can arrange not to.</p>
      <p>Two ways not to. Cascade a DIF forward transform with a DIT inverse and the reorderings cancel, which is
      what FFT-based convolution does. Or accept bit-reversed output and let whatever consumes it read in that
      order, which costs nothing if the consumer is computing magnitudes and doesn't care about order at all.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "Try this yourself",
      html: `<p>Open Vivado's FFT IP core and look at its configuration dialog. Every option in it is now something
      you can name: architecture (pipelined streaming / radix-4 burst / radix-2 lite), data and twiddle widths,
      scaling schedule versus block floating point, output ordering, and the optional cyclic-prefix insertion that
      exists because of OFDM.</p>
      <p style="margin-bottom:0">Configure the same transform three different ways and compare the resource
      estimates it reports. That comparison is this module, in the tool, on your part.</p>`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — What a twiddle ROM looks like in VHDL" },
    {
      kind: "prose",
      html: `<p>A quarter-wave twiddle table with the address arithmetic that reconstructs the rest. Small enough
      to check by hand — N=16, so four stored entries — and structured exactly like a real one.</p>`,
    },
    { kind: "code", file: "modules/17-fft-architecture/examples/ex1_twiddle_rom.vhd" },
    { kind: "code", file: "modules/17-fft-architecture/examples/ex1_twiddle_rom_tb.vhd" },
    { kind: "run", exercise: "ex1_twiddle_rom", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "Check one entry against a calculator",
      html: `<p><code>W¹</code> for N=16 is <code>e^(-j·2π/16)</code> = <code>cos(22.5°) - j·sin(22.5°)</code> =
      <code>0.9239 - 0.3827j</code>. In Q1.15 that is <code>30274</code> and <code>-12540</code>. The testbench
      checks all sixteen against values generated independently in Python — but doing one yourself is what makes
      the table stop being magic.</p>`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — a complex multiplier in three real multiplies" },
    {
      kind: "prose",
      html: `<p>Every butterfly contains one of these, so its cost is multiplied by <code>(N/2)·log2(N)</code>. At
      <code>N = 1024</code> that is 5120 complex multiplies per transform. Saving one real multiplier in four is
      not a micro-optimisation — it is a quarter of the DSP blocks in the design.</p>`,
    },
    { kind: "heading", level: 3, text: "Spec" },
    {
      kind: "prose",
      html: `<p>The definition is four multiplies:
      <code>(a + jb)(c + jd) = (ac − bd) + j(ad + bc)</code>. Karatsuba's form is three:</p>
      <p style="font-family:var(--font-mono);margin-left:14px">
        k1 = c·(a + b)<br>k2 = a·(d − c)<br>k3 = b·(c + d)<br><br>
        real = k1 − k3 &nbsp;&nbsp; imag = k1 + k2
      </p>
      <ol>
        <li>The three pre-adds, resized to <code>W+1</code> <em>before</em> adding.</li>
        <li>The three multiplies. <code>W</code> times <code>W+1</code> gives <code>2W+1</code> bits, which is
        exactly the output width — needing a resize would mean a width is wrong above.</li>
        <li>Register the two results.</li>
      </ol>
      <p>Multiply the identity out on paper first. It takes two minutes and it is the difference between
      implementing something you understand and copying something you hope is right.</p>`,
    },
    {
      kind: "fileRef",
      label: "Files for this exercise",
      files: [
        {
          path: "modules/17-fft-architecture/coursework/coursework_skeleton.vhd",
          note: "Skeleton to edit",
        },
        {
          path: "modules/17-fft-architecture/coursework/coursework_tb.vhd",
          note: "Self-checking testbench — don't edit",
        },
      ],
    },
    {
      kind: "code",
      file: "modules/17-fft-architecture/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m17", label: "Simulate your coursework attempt" },
    {
      kind: "callout",
      tone: "warn",
      label: "The two checks that catch a pairing error",
      html: `<p><code>k2</code> is <code>a·(d−c)</code>, not <code>c·(d−a)</code>. Swap a pairing and you get a
      multiplier that is <em>correct for purely real inputs</em> and wrong the moment anything is complex — so the
      first stage of an FFT passes and the second doesn't, and you go looking for the bug in the wrong stage.</p>
      <p style="margin-bottom:0">Hence the last two checks: multiplying by 1 must be the identity, and multiplying
      by j must rotate <code>(x, y)</code> to <code>(−y, x)</code>. Both are trivially true for a correct design
      and both fail loudly for a mis-paired one.</p>`,
    },
    {
      kind: "checklist",
      items: [
        { id: "three_arch", label: "I can name the three architectures and say which the data source decides" },
        { id: "sdf", label: "I understand why the delay-feedback structure works, and that its N-1 words save no memory" },
        { id: "radix4", label: "I can explain what radix-4 buys and what it costs" },
        { id: "rom", label: "I know why a twiddle ROM only needs an eighth of the circle" },
        { id: "twbits", label: "I can explain why twiddles need MORE bits than the data path" },
        { id: "sched", label: "I understand that the address generator, not the butterfly, is the hard part" },
        { id: "karatsuba", label: "I derived the three-multiply identity myself rather than copying it" },
        { id: "works", label: "My complex multiplier passes all three checks, including multiply-by-j" },
      ],
    },
    {
      kind: "solution",
      html: `<p>The algebra is in the file's footer: the <code>bc</code> term appears in both products and cancels
      out of one. That shared term is the entire saving.</p>`,
      files: ["modules/17-fft-architecture/solutions/coursework_solution.vhd"],
    },
    {
      kind: "callout",
      tone: "note",
      label: "What Module 18 does with this",
      html: `<p>Everything here has assumed the numbers fit. They don't: a butterfly can double a value, every
      stage, and a 1024-point transform can therefore grow by ten bits. Module 18 is about what to do with that,
      and about the other way an FFT gives a perfectly-computed wrong answer — the window.</p>`,
    },
  ],

  quiz: [
    {
      q: "What actually decides between a pipelined and a memory-based FFT core?",
      options: [
        "The number of DSP blocks available, because a pipelined core needs one multiplier per stage and a memory-based core needs only a single butterfly",
        "Which of the two is faster in absolute terms, since a pipelined core produces a result every cycle and a memory-based one takes many cycles per block",
        "Whether the transform length is a power of two: a pipelined core is built from fixed radix stages, whereas a memory-based one can take any length",
        "Where the data comes from — continuous ADC samples suit a pipelined core, which needs no input buffer; data already in memory suits a memory-based one",
      ],
      correct: 3,
      explain:
        "A pipelined core accepts one sample per clock and streams results out, so it suits samples that arrive continuously from an ADC: no block has to be captured first. A memory-based core runs one butterfly over a stored block many times, so it suits data that is already sitting in a RAM and is much smaller. Speed and DSP count follow from that choice, but the deciding question is the shape of the data flow.",
    },
    {
      q: "A pipelined (R2SDF) core holds N\u22121 words in its delay lines. What does that buy, given a whole-block buffer is only N words?",
      options: [
        "Relaxed twiddle precision, because a sample passes through fewer multipliers than it would in a memory-based core doing the same transform",
        "A substantial memory saving, since the delay lines are distributed across the stages and each is small enough to sit in LUT RAM",
        "Not memory — it buys that no sample ever waits: the core is always doing useful work, and latency is one block rather than two",
        "The ability to handle sizes that are not powers of two, because the delay line length is set per stage rather than by the transform size",
      ],
      correct: 2,
      explain:
        "The R2SDF delay lines total N/2 + N/4 + ... + 1 = N - 1 words, only one word less than buffering a block, so there is no real memory saving. What it buys is that the core consumes a sample every clock and is always doing useful work, with no sample waiting for a block to fill, so latency is one block instead of two. Twiddle precision and non-power-of-two sizes are unaffected.",
    },
    {
      q: "What does radix-4 buy over radix-2?",
      options: [
        "Better numerical accuracy at the same word length, because the four-way combine rounds once where two radix-2 stages would round twice",
        "Support for transform sizes that are not powers of two, since a radix-4 decomposition can absorb a leftover factor in its final stage",
        "A simpler butterfly: four inputs combine with one addition each, where a radix-2 butterfly needs a full complex multiply on both of its outputs",
        "Half as many stages, so fewer twiddle multiplies and fewer memory passes — and its internal twiddles are 1, \u2212j, \u22121, j, all free",
      ],
      correct: 3,
      explain:
        "A radix-4 stage does the work of two radix-2 stages, so a radix-4 FFT has half as many stages: fewer twiddle multiplies between stages and fewer passes through memory. Its internal factors are 1, -j, -1 and j, which are only swaps and negations, so the four-point combine itself is multiplier-free. It still needs power-of-four sizes (or a radix-2 stage to make up the difference), and accuracy is about the same.",
    },
    {
      q: "Why does a twiddle ROM only need to store an eighth of the circle?",
      options: [
        "Symmetry: a half-wave gives a sign flip, a quarter gives a real/imaginary swap, and reflection about 45\u00b0 gives the rest — all wiring, not storage",
        "Because only an eighth of the possible twiddles are reached for a power-of-two length, the rest of the table being addresses the counter never produces",
        "It does not: the full table is always needed, and the eighth-circle claim applies to the DFT's basis functions rather than to a stored ROM",
        "Because an FFT only ever uses twiddle factors from the first octant; angles beyond 45\u00b0 belong to the inverse transform rather than the forward one",
      ],
      correct: 0,
      explain:
        "Every twiddle is a point on the unit circle, and the circle's symmetries map one eighth of it to all the rest: adding half a turn negates, adding a quarter turn swaps real and imaginary parts with a sign change, and reflecting about 45° swaps them again. Each of these is wiring and negation, so storing 0° to 45° is enough to generate the whole set. A full-size FFT does use twiddles all round the circle; it simply does not need to store them all.",
    },
    {
      q: "Why do twiddle factors need MORE bits than the data path?",
      options: [
        "A twiddle error is multiplicative — it scales and rotates everything passing through and compounds over log2(N) stages, where data error is additive",
        "They do not: twiddles can safely carry fewer bits than the data, because their magnitude is always one and the error can only affect the angle",
        "Because the ROM they live in is block RAM, whose port width is fixed at 18 bits, so the stored value is widened to fill it whether or not it needs to be",
        "To match the DSP block's 18-bit operand port, which would otherwise sign-extend a narrower twiddle and waste a bit of the multiplier's range",
      ],
      correct: 0,
      explain:
        "Two to four bits more than the data is the rule of thumb — 18-bit twiddles with 16-bit data, which is also why DSP48 blocks take an 18-bit operand.",
    },
    {
      q: "In a memory-based FFT core, where does most of the design effort go?",
      options: [
        "The twiddle ROM, whose symmetry reduction has to be recomputed for each stage because the addresses arrive in a different order every pass",
        "The butterfly arithmetic, which has to be re-timed for every transform size so that the multiply and the two adds fit inside one clock period",
        "The address generator — each stage pairs samples a different distance apart, the twiddle index depends on stage and position, and the banks must not collide",
        "The AXI4-Stream wrapper, since back-pressure has to be propagated into a core whose internal schedule cannot simply be stalled mid-pass",
      ],
      correct: 2,
      explain:
        "Module 8's datapath control at a scale where getting it wrong is the default. It's why FFT IP cores exist — not because the arithmetic is hard.",
    },
    {
      q: "Why does the in-place property matter to a memory-based core specifically?",
      options: [
        "It reduces the number of twiddle factors needed, since a butterfly that overwrites its own operands can reuse the twiddle it has already fetched",
        "It removes the need for a bit-reversal pass, because a value written back to the address it was read from is already in the order the next stage expects",
        "It is what allows radix-4 butterflies, which read four operands at once and could not be scheduled if each needed a separate destination address",
        "It lets the core hold exactly N words rather than two buffers, and the reads and writes go to known paired addresses — which is what makes a two-bank scheme work",
      ],
      correct: 3,
      explain:
        "Because each butterfly writes its results back where it read its operands, a memory-based core needs exactly N words, not two N-word buffers, which halves its RAM. The read and write addresses also come in predictable pairs, so the RAM can be split into two banks that always hold one operand each, letting both be fetched in one cycle. In-place operation does not remove bit reversal or change the number of twiddles.",
    },
    {
      q: "How can an FFT-based convolution avoid any bit-reversal pass at all?",
      options: [
        "Store the twiddle factors in reversed order instead, so the reordering is absorbed into the ROM's addressing and costs nothing at run time",
        "Cascade a decimation-in-frequency forward transform with a decimation-in-time inverse: one produces bit-reversed output, the other wants it, and they cancel",
        "It cannot be avoided: the reordering is intrinsic to the decomposition, and every implementation pays for it somewhere between the two transforms",
        "Use a radix-4 core, whose four-way decomposition leaves the output in natural order and so needs no reordering pass in either direction",
      ],
      correct: 1,
      explain:
        "A decimation-in-frequency FFT takes natural-order input and produces bit-reversed output; a decimation-in-time FFT takes bit-reversed input and produces natural output. For a convolution you multiply bin by bin, which does not care about order, so DIF forward, multiply, then DIT inverse returns to natural order with no reordering pass anywhere. Storing the twiddles reversed does not fix the data order, and radix-4 still needs its own digit reversal.",
    },
    {
      q: "The three-multiply complex multiply works because:",
      options: [
        "It exploits the fact that a twiddle factor has magnitude one, so one of the four products can be recovered from the other three by normalisation",
        "It applies only when one of the two operands is purely real, which is the case for the first stage of a transform of a real-valued signal",
        "It approximates one of the four products with a shift-and-add, which is accurate enough for a twiddle whose value is known in advance",
        "The bc term appears in both the real and imaginary results, so computing it once and cancelling it out of one is exact — the same idea as Karatsuba",
      ],
      correct: 3,
      explain:
        "With k1 = c(a + b) = ac + bc, k2 = a(d - c) = ad - ac and k3 = b(c + d) = bc + bd: k1 - k3 = ac - bd and k1 + k2 = ad + bc, which are exactly the real and imaginary parts. The shared product k1 is computed once, and its unwanted term cancels algebraically in each result, so the method is exact for any operands. It is the complex-number version of Karatsuba's trick; no approximation or unit-magnitude assumption is involved.",
    },
    {
      q: "You mis-pair the operands in a Karatsuba complex multiplier. What's the symptom?",
      options: [
        "The design fails to elaborate, since the rearranged expression no longer type-checks once the operands are drawn from the wrong halves",
        "It stays correct for purely real inputs and fails once anything is complex — so an FFT's first stage passes and its second does not, pointing you at the wrong stage",
        "Only the sign of the imaginary part is affected, so magnitudes stay correct and the fault is invisible in any check that looks at |X[k]| alone",
        "Every result is obviously wrong from the first sample, because the shared sub-expression feeds both outputs and a mis-pairing corrupts both of them",
      ],
      correct: 1,
      explain:
        "With purely real inputs (b = d = 0), several of the terms that a mis-pairing confuses are zero, so a wrong formula can still give the right answer. As soon as both operands have imaginary parts, the error appears. In an FFT the first stage's twiddles are often trivial (1, or a swap), so it can pass while a later stage fails, pointing the debugging at the wrong stage. That is why the test cases need complex values on both operands.",
    },
  ],
};

export default M17;
