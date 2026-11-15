/* ============================================================
   Module 25 — Digital Modulation (QPSK)

   Generated from the legacy app.js by tools/migrate_module.py,
   then verified against the original by tools/verify_migration.py.
   Safe to hand-edit from here on; re-running the converter would
   overwrite it.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M25: ModuleInput = {
  id: "m25",
  index: 25,
  group: "INTEGRATION",
  title: "Digital Modulation (QPSK)",
  tagline: "Where fixed-point, MACs, FIR filtering, and DDS all converge into an actual communications building block.",

  theory: [
    { kind: "heading", level: 2, text: "25.1 — What digital modulation is" },
    { kind: "prose", html: `<p><strong>Modulation</strong> is how digital bits become a signal that can actually be transmitted — mapping
    bits onto some property of a carrier wave (its amplitude, phase, or both) that a receiver can later decode back
    into bits. <strong>QPSK</strong> (Quadrature Phase Shift Keying) is one of the simplest, most widely used digital
    modulation schemes: every symbol carries 2 bits, encoded as one of 4 possible carrier phases.</p>` },
    { kind: "heading", level: 2, text: "25.2 — The constellation, and I/Q representation" },
    { kind: "prose", html: `<p>Rather than thinking directly in terms of "phase," it's far more convenient — and directly what hardware
    implements — to represent each symbol as a point on a 2D plane: an <strong>In-phase (I)</strong> and
    <strong>Quadrature (Q)</strong> coordinate. QPSK's constellation has exactly 4 points, one per possible 2-bit
    value, all at the same distance from the origin (constant envelope — every symbol has equal amplitude, only the
    quadrant differs):</p>` },
    {
      kind: "code",
      name: "qpsk_constellation.txt",
      lang: "vhdl",
      source: `  bits    I      Q
  "00"  +100   +100
  "01"  -100   +100
  "11"  -100   -100
  "10"  +100   -100`,
    },
    { kind: "prose", html: `<p>This module's Example 1 (the symbol mapper) is exactly this lookup, and it's <strong>Gray-coded</strong> —
    adjacent constellation points differ by only 1 bit, so if a receiver ever mistakes one phase for its nearest
    neighbor (the most likely kind of noise-induced error), that mistake costs only 1 bit wrong, not 2.</p>` },
    {
      kind: "callout",
      tone: "foundation",
      label: "FOUNDATIONS: WHY (I, Q) COORDINATES REPRESENT A PHASE",
      html: `If "carrier phase" feels abstract: picture a rotating arrow (a <strong>phasor</strong>) of fixed length,
      spinning at the carrier frequency. At any instant, that arrow's horizontal component is "I" and its vertical
      component is "Q" — exactly <code>(cos θ, sin θ)</code> for whatever angle θ it currently points at (the same
      cos/sin pair Module 14's CORDIC and Module 24's DDS both know how to generate). Changing which of the 4 QPSK
      angles the arrow points at, symbol by symbol, is "phase shift keying" made concrete — and reading off just its
      (I, Q) snapshot at each symbol instant is a complete, hardware-friendly description of that angle, with no
      trigonometry needed once the mapping table (14.2) is built.`,
    },
    {
      kind: "viz",
      viz: "qpsk",
      config: {},
      title: "INTERACTIVE — THE QPSK CONSTELLATION",
      caption: "Click any constellation point (or use the buttons). Its two nearest neighbours highlight in orange — each differs by exactly one bit, which is Gray coding doing its job: the most likely kind of receiver error costs you 1 wrong bit rather than 2.",
    },
    { kind: "heading", level: 2, text: "25.3 — Why pulse shaping matters" },
    { kind: "prose", html: `<p>Jumping instantly between constellation points — a hard discontinuity every symbol — wastes bandwidth: sharp
    edges in time correspond to energy spread across many frequencies (this is the frequency-domain intuition from
    Module 9's theory, applied directly here), which can spill outside your allocated transmission channel and
    interfere with neighbors. <strong>Pulse shaping</strong> — lowpass-filtering the I and Q streams before
    transmission — smooths those transitions. Real systems typically use a specifically-shaped filter (a
    "raised-cosine" filter, chosen for particular spectral properties), but any lowpass FIR does the same
    <em>job</em>, which is exactly why this module's Example 2 and coursework reuse Module 11's simple
    <code>[1,2,1]</code> kernel directly rather than building something new.</p>` },
    {
      kind: "viz",
      viz: "pulseShape",
      config: {},
      title: "PULSE SHAPING — BEFORE AND AFTER",
      caption: "The dashed trace is what raw symbol transitions look like: instantaneous jumps. Those sharp edges are exactly what spreads energy across neighbouring frequencies. The solid trace is the same stream through Module 11's [1,2,1] FIR.",
    },
    { kind: "heading", level: 2, text: "25.4 — The full modulation equation" },
    { kind: "prose", html: `<p>Once you have pulse-shaped I and Q streams, the actual transmitted signal is produced by mixing each with a
    carrier and summing:</p>` },
    {
      kind: "code",
      name: "iq_modulation_equation.txt",
      lang: "vhdl",
      source: `tx[n] = I[n]·cos(2*pi*fc*n/fs) - Q[n]·sin(2*pi*fc*n/fs)`,
    },
    { kind: "prose", html: `<p>Two multiplies and a subtract — literally a MAC-shaped computation (Module 10), driven by sine and cosine
    carriers you already know how to generate (Module 24's DDS produces the sine table directly; cosine is just the
    same table read with a quarter-cycle phase offset — or Module 14's CORDIC, rotation mode, computing both at
    once).</p>` },
    {
      kind: "callout",
      tone: "note",
      label: "WHY THE FINAL MIXING STAGE ISN'T BUILT HERE",
      html: `This module's coursework builds the complete baseband I/Q stage — mapper plus pulse shaping — which is a
      genuine, real sub-block of an actual QPSK transmitter. The final carrier-mixing step above is straightforward
      to describe and conceptually simple given everything else in this course, but verifying it correctly by hand
      (multiplying pulse-shaped values against DDS sine/cosine samples across many cycles) crosses into the same
      "harder to verify with full confidence" territory Module 14 flagged honestly for FFT. The theory above gives
      you everything you'd need to build and test it yourself as a genuine extension — ask if you'd like help with it.`,
    },
    { kind: "heading", level: 2, text: "25.5 — Everything this module actually reuses" },
    { kind: "prose", html: `<p>Worth pausing on how much of this module is genuine reuse, not new material: Module 9's fixed-point
    reasoning (I/Q amplitude values), Module 10's MAC shape (the mixing equation), Module 11's exact FIR entity
    (pulse shaping, compiled directly from its own folder), Module 24's DDS (carrier generation), and Module 14's
    CORDIC (an alternative way to get the same carriers). A real QPSK transmitter genuinely is built this way — as
    an assembly of well-understood, independently verified DSP building blocks, not one enormous bespoke design.</p>` },
    {
      kind: "callout",
      tone: "stretch",
      label: "GOING FURTHER — WHY RAISED-COSINE, SPECIFICALLY",
      html: `<p style="margin-bottom:10px;">14.3 mentioned real systems use a "raised-cosine" pulse shape rather than an
      arbitrary lowpass filter — the reason is precise, not stylistic. The <strong>Nyquist ISI criterion</strong>
      says a pulse shape avoids <strong>Intersymbol Interference</strong> (one symbol's shaped pulse bleeding into
      the sampling instant of a neighboring symbol) if it equals exactly zero at every OTHER symbol's sampling
      instant, while still being 1 at its own. A raised-cosine filter is one of the standard, well-characterized
      pulse shapes satisfying that property, with a tunable <strong>roll-off factor</strong> trading transmitted
      bandwidth against how gently the pulse tails off — a genuine, deliberate design knob, not an arbitrary
      constant.</p>
      <p style="margin-bottom:0;"><strong>A related receiver-side idea:</strong> real QPSK receivers apply a
      <strong>matched filter</strong> — the time-reversed version of the transmit pulse shape — which is the
      mathematically optimal filter for pulling a known pulse shape back out of additive noise, and a genuinely
      standard pairing with the pulse shaping this module builds on the transmit side.</p>`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — QPSK symbol mapper" },
    { kind: "prose", html: `<p>2 bits in, one of 4 constellation points out — Gray-coded, constant-envelope.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/25-qpsk-modulation/examples/ex1_qpsk_symbol_mapper.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex1_qpsk_symbol_mapper.vhd (core)",
      lang: "vhdl",
      source: `i_out <= std_logic_vector(to_signed(100, 8))  when bits_in = "00" else
         std_logic_vector(to_signed(-100, 8)) when bits_in = "01" else
         std_logic_vector(to_signed(-100, 8)) when bits_in = "11" else
         std_logic_vector(to_signed(100, 8));   -- bits_in = "10"`,
    },
    { kind: "run", exercise: "ex1_qpsk_mapper", label: "Simulate this example" },
    { kind: "heading", level: 2, text: "Example 2 — Pulse shaping, reusing Module 11 directly" },
    { kind: "prose", html: `<p>No new design file — this testbench compiles <code>fir_generic</code> straight from Module 11's own folder
    and feeds it a sequence of raw I-channel values, demonstrating what pulse shaping does to one channel before
    the coursework adds the symbol mapper and the parallel Q channel.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/11-fir-filters/examples/ex2_fir_generic.vhd", note: "DUT (from Module 11)" },
        { path: "modules/25-qpsk-modulation/examples/ex2_iq_pulse_shape_tb.vhd", note: "Testbench (this module)" },
      ],
    },
    { kind: "run", exercise: "ex2_iq_pulse_shape", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "FIRST CROSS-MODULE REUSE IN THIS COURSE",
      html: `Every previous coursework reused components from within the SAME module. This is the first time a testbench
      pulls a design file in from a different module's folder entirely — exactly how a real project accumulates a
      library of trusted, reusable blocks over its lifetime, rather than rebuilding the same thing repeatedly.`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH — TRY THIS YOURSELF",
      html: `Feed Example 2's pulse-shaping testbench the actual output of Example 1 (all 4 constellation points, in
      sequence, rather than a hand-picked I-channel sequence) and observe the shaped output smoothing the hard jumps
      between +100 and -100. This is precisely 14.3's "sharp transitions spread energy across frequencies" problem,
      made visible on a real constellation sequence rather than an abstract one.`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — QPSK Baseband I/Q Generator" },
    { kind: "prose", html: `<p><strong>Target time: ~30 minutes.</strong> Combines Example 1 (the mapper) with TWO instances of Module 11's
    <code>fir_generic</code> — one per channel — into a complete baseband I/Q stage.</p>` },
    { kind: "heading", level: 2, text: "Spec" },
    { kind: "prose", html: `<ol>
      <li>Instantiate <code>qpsk_symbol_mapper</code>, producing <code>i_raw</code>/<code>q_raw</code> from
      <code>bits_in</code>.</li>
      <li>Instantiate <code>fir_generic</code> <strong>twice</strong> (default generics both times) — once fed by
      <code>i_raw</code> producing <code>i_shaped</code>, once fed by <code>q_raw</code> producing
      <code>q_shaped</code>.</li>
    </ol>

<p>Both filter instances are genuinely independent hardware — two separate delay lines, two separate sets of
    multipliers — even though they share identical structure and coefficients.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/25-qpsk-modulation/coursework/coursework_skeleton.vhd", note: "Skeleton to edit" },
        { path: "modules/25-qpsk-modulation/coursework/coursework_tb.vhd", note: "Self-checking testbench (don't edit)" },
        { path: "modules/25-qpsk-modulation/examples/ex1_qpsk_symbol_mapper.vhd", note: "Also needed: and (compile both too)" },
        { path: "modules/11-fir-filters/examples/ex2_fir_generic.vhd" },
      ],
    },
    {
      kind: "code",
      file: "modules/25-qpsk-modulation/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m25", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "mapper", label: "symbol mapper instantiated and wired correctly" },
        { id: "firi", label: "I-channel FIR instantiated and wired correctly" },
        { id: "firq", label: "Q-channel FIR instantiated and wired correctly (a genuinely separate instance, not shared)" },
        { id: "testbench", label: "coursework_tb.vhd runs clean across all 6 test symbols" },
      ],
    },
    {
      kind: "solution",
      files: [
        "modules/25-qpsk-modulation/solutions/coursework_solution.vhd",
      ],
      html: `<p>Reference solution on disk at: — try it yourself first.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH GOAL — OPTIONAL",
      html: `Instantiate Module 24's <code>lfsr4</code> and add a small zero-centered noise value (13's -8 offset trick)
      onto <code>i_raw</code> and <code>q_raw</code> BEFORE the pulse-shaping FIRs, then observe on a waveform how
      much of that noise the FIR stage attenuates versus how much survives into <code>i_shaped</code>/<code>q_shaped</code>.
      This connects Module 24's noisy stimulus directly to a realistic use for it — checking how a communications
      chain's own filtering affects noise riding on the signal it's meant to carry.`,
    },
  ],

  quiz: [
    {
      q: "In QPSK, how many bits does each transmitted symbol carry?",
      options: [
        "4 bits",
        "It varies with the carrier frequency",
        "2 bits",
        "1 bit",
      ],
      correct: 2,
      explain:
        "QPSK has four constellation points, one in each quadrant, and log2(4) = 2, so each symbol carries 2 bits: one bit chooses the sign of I and the other the sign of Q. BPSK, with two points, carries 1 bit and 16-QAM, with sixteen, carries 4. The carrier frequency has nothing to do with the bits per symbol.",
    },
    {
      q: "Why is QPSK's constellation mapping Gray-coded (adjacent points differ by only 1 bit)?",
      options: [
        "It is required by international radio regulations covering the spectral mask a phase-modulated transmitter has to stay inside",
        "It makes the transmitter's carrier easier to generate, since consecutive symbols differ by a single bit and so by a single phase step",
        "It is a historical convention carried over from early modem designs and has no measurable effect on the error rate today",
        "If the receiver mistakes one phase for its nearest neighbour — much the likeliest error — that mistake costs one wrong bit rather than two",
      ],
      correct: 3,
      explain:
        "Noise most often pushes a received point into the neighbouring quadrant, not the opposite one. Gray coding labels the points so that neighbours differ in only one bit (00, 01, 11, 10 going round), so that common mistake costs one bit error rather than two. Only the diagonal, much less likely error costs two bits. It is about bit error rate, not regulations or carrier generation.",
    },
    {
      q: "Why does jumping instantly between constellation points (no pulse shaping) waste bandwidth?",
      options: [
        "It causes no real problem: the transmit filter downstream removes the out-of-band energy, which is why real designs can jump directly",
        "A sharp discontinuity in time corresponds to energy spread across many frequencies, which can spill outside the allocated channel",
        "It only matters for amplitude modulation: a phase discontinuity has constant envelope, so the transmitted power stays within the channel",
        "The instant transition needs a faster sample clock than the receiver runs at, so the receiver has to oversample and widen its front end",
      ],
      correct: 1,
      explain:
        "A jump from one constellation point to another is a step in I and Q, and a step contains energy at all frequencies, falling off only slowly, so the transmitted spectrum is far wider than the symbol rate needs and spills into neighbouring channels. Pulse shaping smooths the transitions so the energy stays in the allocated band. A phase jump also changes I and Q abruptly, so constant envelope does not help, and the pulse-shaping filter is the cure, not something that happens anyway.",
    },
    {
      q: "The final I/Q-to-carrier modulation equation is tx[n] = I[n]*cos(...) - Q[n]*sin(...). What kind of computation is this?",
      options: [
        "A pure lookup, the product of the two terms being read out of a table indexed by symbol and phase",
        "A shift-only operation, since the carrier samples are powers of two at the four phases QPSK uses",
        "A comparison, structurally like Module 6's priority encoder, choosing which carrier sample to emit",
        "Structurally a MAC — two multiplies combined with a subtract, exactly Module 10's building block",
      ],
      correct: 3,
      explain:
        "The modulator multiplies I by one carrier sample and Q by another and combines the two products with a subtraction, which is exactly a multiply-accumulate: two multiplies feeding an adder, Module 10's building block. The carrier samples are general sine and cosine values from a DDS, not powers of two, so it cannot be done with shifts or a comparison, and the products depend on data, so a single lookup table will not do it.",
    },
    {
      q: "Why does this module's coursework stop at the baseband I/Q stage rather than also building the final carrier-mixing step?",
      options: [
        "A real QPSK transmitter performs the mixing in the analogue front end, so there is no carrier-mixing stage in the digital design to build",
        "The mixing step cannot be expressed in VHDL, because the carrier frequency is not an integer multiple of the sample rate in any practical case",
        "It would need a different device: the multiply rate at carrier frequency exceeds what the DSP slices on a Zynq UltraScale+ part can sustain",
        "Verifying it by hand — pulse-shaped values against DDS carrier samples over many cycles — crosses into harder-to-check territory, the scoping choice M14 also made",
      ],
      correct: 3,
      explain:
        "Checking the baseband stage by hand is manageable: each pulse-shaped I or Q value is a short convolution. Adding the carrier mix means checking many cycles of products of pulse-shaped values against DDS samples, which can no longer reasonably be verified by hand, so the coursework stops where checking is still tractable, the same choice Module 14 made. The step is perfectly expressible in VHDL, and many real transmitters do mix digitally.",
    },
    {
      q: "(Stretch) What does the Nyquist ISI criterion require of a pulse-shaping filter, specifically?",
      options: [
        "That it be zero at every OTHER symbol's sampling instant while being one at its own, so neighbouring symbols do not interfere",
        "That it use the same coefficients as Module 11's [1, 2, 1] kernel, which is the shortest response satisfying the zero-crossing condition",
        "That it introduce a known, fixed amount of intersymbol interference, which the receiver then subtracts using its own matched filter",
        "That it occupy the widest bandwidth the channel allows, since a wider pulse in frequency is a narrower one in time and overlaps less",
      ],
      correct: 0,
      explain:
        "The Nyquist criterion requires the overall pulse to be 1 at its own symbol's sampling instant and exactly 0 at every other symbol's sampling instant. The pulses then overlap in time, which saves bandwidth, but at each sampling instant only one symbol contributes, so there is no intersymbol interference. Raised-cosine pulses are the usual family meeting it. It does not ask for maximum bandwidth or a specific short kernel.",
    },
  ],
};

export default M25;
