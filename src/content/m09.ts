/* ============================================================
   Module 9 — DSP Foundations & Fixed-Point Representation

   Generated from the legacy app.js by tools/migrate_module.py,
   then verified against the original by tools/verify_migration.py.
   Safe to hand-edit from here on; re-running the converter would
   overwrite it.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M09: ModuleInput = {
  id: "m09",
  index: 9,
  group: "DSP CORE",
  title: "DSP Foundations & Fixed-Point Representation",
  tagline: "Real DSP theory from the ground up — sampling, convolution, frequency response, the z-transform and stability, then the fixed-point technique everything after this module is built on.",

  theory: [
    {
      kind: "callout",
      tone: "foundation",
      label: "FOUNDATION — TWO'S COMPLEMENT, EXPLICITLY",
      html: `Every module since Module 4 has cast values to <code>signed</code> without ever spelling out how negative
      numbers are actually represented — worth doing once, explicitly, since it underpins everything from here on.
      <strong>Two's complement</strong> is the standard way binary hardware represents signed integers: for an
      N-bit value, the most significant bit carries a <em>negative</em> weight instead of a positive one. For 4
      bits (weights -8, 4, 2, 1 from MSB to LSB): <code>0111</code> = 0+4+2+1 = 7 (the maximum positive value),
      while <code>1000</code> = -8+0+0+0 = -8 (the minimum, most negative value) — notice the range is asymmetric
      (-8 to +7, not -7 to +7), a direct consequence of there being no separate "negative zero." A quick trick
      worth internalizing: to negate a two's complement value, invert every bit and add 1 — e.g. 3 = <code>0011</code>,
      invert to <code>1100</code>, add 1 to get <code>1101</code> = -8+4+0+1 = -3. This is exactly what
      <code>numeric_std</code>'s <code>signed</code> type and all the arithmetic operators you've been using
      (<code>+</code>, <code>-</code>, <code>*</code>) implement automatically — you've been relying on this
      representation the whole course; now you know precisely what it is.`,
    },
    { kind: "heading", level: 2, text: "9.1 — Signals: continuous-time vs discrete-time" },
    { kind: "prose", html: `<p>A real-world quantity varying over time — voltage from a microphone, say — is a <strong>continuous-time
    signal</strong>, written <code>x(t)</code>: defined at every instant. The moment an ADC samples it, you get a
    <strong>discrete-time signal</strong>, written <code>x[n]</code>: a sequence of numbers indexed by integer
    <code>n</code>, with no meaning "between" samples. The gap between samples is the <strong>sampling period</strong>
    <code>T = 1/fs</code>, where <code>fs</code> is the <strong>sampling rate</strong> (samples per second).</p>

<p>Everything you've built so far in this course lives entirely in the discrete-time world — a VHDL register
    holds one sample, updated once per clock edge, and that clock edge <em>is</em> your sampling instant. The ADC/DAC
    boundary (converting real-world continuous signals into the <code>x_in</code> port of one of your entities, or
    back out again) is real analog hardware outside this course's scope — but everything downstream of that boundary
    is exactly what you've been designing.</p>` },
    { kind: "heading", level: 2, text: "9.2 — Sampling and the Nyquist-Shannon theorem" },
    { kind: "prose", html: `<p>There's a hard mathematical limit on what you can capture by sampling: the <strong>Nyquist-Shannon
    theorem</strong> states that to faithfully represent a signal, your sampling rate must exceed
    <strong>twice</strong> the highest frequency present in it — <code>fs &gt; 2·fmax</code>. Below that, information
    is destroyed permanently, not just degraded.</p>

<p>Here's why: every sampled signal's frequency spectrum consists of the original content centered at 0 Hz, plus
    exact mirror-image copies repeating every <code>fs</code> — a direct mathematical consequence of sampling, not a
    design choice. If the signal's content extends above <code>fs/2</code> (the <strong>Nyquist frequency</strong>),
    the original spectrum and its first copy overlap. Once overlapped, that energy is mathematically
    indistinguishable from real lower-frequency content — this is <strong>aliasing</strong>, and no filter applied
    afterward can undo it, because the information genuinely no longer exists separately.</p>` },
    { kind: "figure", svg: `<div style="margin:20px 0; background:var(--bg-panel); border:1px solid var(--grid-line); border-radius:6px; padding:16px;">
      <svg width="100%" viewBox="0 0 800 470" style="display:block;">
        <text x="40" y="28" fill="#E6EDF0" font-family="'JetBrains Mono',monospace" font-size="13" font-weight="600">SAMPLED ABOVE NYQUIST — spectral copies stay separated</text>
        <line x1="40" y1="170" x2="760" y2="170" stroke="#7C8A91" stroke-width="1"/>
        <text x="760" y="188" fill="#7C8A91" font-family="'JetBrains Mono',monospace" font-size="11" text-anchor="end">frequency</text>
        <path d="M 90 170 Q 150 90 210 170" fill="none" stroke="#39FF9F" stroke-width="2"/>
        <text x="150" y="192" fill="#39FF9F" font-family="'JetBrains Mono',monospace" font-size="11" text-anchor="middle">signal</text>
        <path d="M 420 170 Q 480 120 540 170" fill="none" stroke="#7C8A91" stroke-width="1.5" opacity="0.7"/>
        <text x="480" y="112" fill="#7C8A91" font-family="'JetBrains Mono',monospace" font-size="11" text-anchor="middle">copy at fs</text>
        <path d="M 660 170 Q 715 130 760 170" fill="none" stroke="#7C8A91" stroke-width="1.5" opacity="0.4"/>
        <line x1="315" y1="75" x2="315" y2="170" stroke="#4FB8FF" stroke-width="1" stroke-dasharray="4 3"/>
        <text x="315" y="65" fill="#4FB8FF" font-family="'JetBrains Mono',monospace" font-size="11" text-anchor="middle">fs/2 — clear gap</text>

        <text x="40" y="250" fill="#E6EDF0" font-family="'JetBrains Mono',monospace" font-size="13" font-weight="600">SAMPLED BELOW NYQUIST — aliasing occurs</text>
        <line x1="40" y1="390" x2="760" y2="390" stroke="#7C8A91" stroke-width="1"/>
        <text x="760" y="408" fill="#7C8A91" font-family="'JetBrains Mono',monospace" font-size="11" text-anchor="end">frequency</text>
        <path d="M 90 390 Q 170 280 250 390" fill="none" stroke="#FFB454" stroke-width="2"/>
        <text x="140" y="412" fill="#FFB454" font-family="'JetBrains Mono',monospace" font-size="11" text-anchor="middle">signal</text>
        <path d="M 200 390 Q 280 300 360 390" fill="none" stroke="#7C8A91" stroke-width="1.5" opacity="0.7"/>
        <rect x="200" y="330" width="50" height="60" fill="#FF6B6B" opacity="0.22"/>
        <text x="225" y="322" fill="#FF6B6B" font-family="'JetBrains Mono',monospace" font-size="11" text-anchor="middle">overlap</text>
        <line x1="225" y1="290" x2="225" y2="390" stroke="#4FB8FF" stroke-width="1" stroke-dasharray="4 3"/>
        <text x="225" y="280" fill="#4FB8FF" font-family="'JetBrains Mono',monospace" font-size="11" text-anchor="middle">fs/2</text>

        <text x="400" y="440" fill="#7C8A91" font-family="'JetBrains Mono',monospace" font-size="11" text-anchor="middle">Once overlapped, energy above fs/2 is mathematically indistinguishable</text>
        <text x="400" y="458" fill="#7C8A91" font-family="'JetBrains Mono',monospace" font-size="11" text-anchor="middle">from real content below it — no filter can undo this afterward.</text>
      </svg>
    </div>` },
    { kind: "prose", html: `<p>This is exactly why every real ADC sits behind an <strong>anti-aliasing filter</strong> (an analog lowpass
    removing everything above <code>fs/2</code> before sampling even happens) — and it's the precise, practical
    reason Module 13's CIC decimator matters: dropping the sample rate by a factor of 4 also drops the new Nyquist
    frequency by 4, so without the comb stages filtering first, decimation itself would introduce aliasing.</p>` },
    {
      kind: "viz",
      viz: "samplingAlias",
      config: {},
      title: "ANIMATED — THE SAME SAMPLES, TWO DIFFERENT SINES",
      caption: "Press PLAY and the signal's frequency climbs. Below fs/2 one sine fits the green dots. Above it a second, slower sine fits them exactly as well — and as the real frequency rises, the impostor walks back down. Pause anywhere and check any dot against both curves.",
    },
    { kind: "heading", level: 2, text: "9.3 — LTI systems and convolution" },
    { kind: "prose", html: `<p>Every filter in this course (and almost every filter you'll ever build) is a <strong>Linear Time-Invariant
    (LTI)</strong> system. Both properties are worth stating precisely, since together they're what makes the whole
    rest of this theory possible:</p>

<ul>
      <li><strong>Linearity</strong>: scaling or summing inputs scales or sums outputs the same way — if input
      <code>x1[n]</code> produces <code>y1[n]</code> and <code>x2[n]</code> produces <code>y2[n]</code>, then
      <code>a·x1[n] + b·x2[n]</code> produces <code>a·y1[n] + b·y2[n]</code>.</li>
      <li><strong>Time-invariance</strong>: shifting the input in time shifts the output the same way, with no other
      change — the system behaves identically regardless of when you apply the input.</li>
    </ul>

<p>Here's why this matters so much: any discrete-time signal can be decomposed into a sum of scaled, shifted
    impulses — <code>x[n] = Σ x[k]·δ[n-k]</code>, where <code>δ</code> is a single unit impulse. By linearity, the
    output is the same sum of scaled, shifted copies of the system's response to a single impulse (its
    <strong>impulse response</strong>, <code>h[n]</code>). That sum has a name:</p>` },
    {
      kind: "code",
      name: "convolution.txt",
      lang: "vhdl",
      source: `y[n] = Σ x[k]·h[n-k]   (equivalently:  y[n] = Σ h[k]·x[n-k])
        k                                       k`,
    },
    { kind: "prose", html: `<p>This is <strong>convolution</strong> — and it's exactly Module 11's FIR equation. It isn't a coincidence or an
    approximation; convolution is the <em>mathematically inevitable</em> consequence of any system being linear and
    time-invariant. This is also precisely why Module 11's testbenches could verify a filter by feeding it a single
    impulse and reading out the coefficients directly — the impulse response <em>is</em> the coefficient sequence,
    by definition, for a FIR filter.</p>` },
    {
      kind: "viz",
      viz: "convolutionSlide",
      config: {},
      title: "ANIMATED — CONVOLUTION, ONE OUTPUT SAMPLE AT A TIME",
      caption: "PLAY slides the kernel along; STEP moves it one place so you can check the arithmetic. Every product that makes up the highlighted output is written out underneath. Swap the kernel and the structure stays identical — only the three or four numbers in the orange row change.",
    },
    { kind: "heading", level: 2, text: "9.4 — Frequency response: what a filter actually does to a signal" },
    { kind: "prose", html: `<p>LTI systems have a remarkable property: feed one a pure sinusoid at some frequency, and the output is a
    sinusoid at <em>exactly the same frequency</em> — only scaled in amplitude and shifted in phase, never distorted
    into a different shape or frequency. (Sinusoids are the <strong>eigenfunctions</strong> of LTI systems, if you
    want the formal name for this — every frequency component passes through independently, unaffected by any other
    frequency present.) This is what makes "frequency response" a meaningful, well-defined concept at all: a filter
    can be fully characterized by how much it scales and phase-shifts every possible input frequency.</p>

<p>The <strong>frequency response</strong> <code>H(e^jω)</code> — a complex-valued function of frequency
    <code>ω</code> — captures both pieces at once: its magnitude <code>|H(e^jω)|</code> is the <strong>gain</strong>
    at that frequency (how much bigger or smaller the output is), and its angle is the <strong>phase shift</strong>.
    A lowpass filter has <code>|H|</code> near 1 for low frequencies and near 0 for high ones; Module 11's
    <code>[1,2,1]</code> kernel is exactly this shape. Plotting <code>|H(e^jω)|</code> against <code>ω</code> is
    literally "what does this filter do" made visual — this is what filter design tools show you, and it's the
    formal object behind every "lowpass/highpass/bandpass" description you'll ever read.</p>` },
    {
      kind: "viz",
      viz: "freqProbe",
      config: {},
      title: "ANIMATED — ONE SINE IN, ONE SINE OUT",
      caption: "Move the input frequency and compare the two waves: same frequency, different height, shifted by one sample. The curve on the right is this single measurement repeated across the band. Take it to fs/2 and the output disappears completely.",
    },
    { kind: "heading", level: 2, text: "9.5 — The z-transform, transfer functions, poles, and zeros" },
    { kind: "prose", html: `<p>The <strong>z-transform</strong> generalizes frequency response into a tool for actually analyzing a filter's
    structure. For a sequence <code>x[n]</code>, its z-transform is
    <code>X(z) = Σ x[n]·z⁻ⁿ</code>, where <code>z</code> is a complex variable. Any LTI system's difference equation
    (its VHDL update rule, essentially) can be rewritten as a <strong>transfer function</strong>
    <code>H(z) = Y(z)/X(z)</code> — a ratio of polynomials in <code>z</code>. For a general IIR filter (Module 12's
    equation):</p>` },
    {
      kind: "code",
      name: "transfer_function.txt",
      lang: "vhdl",
      source: `H(z) = (b0 + b1·z⁻¹ + b2·z⁻² + ...) / (1 + a1·z⁻¹ + a2·z⁻² + ...)`,
    },
    { kind: "prose", html: `<p>The roots of the numerator are the filter's <strong>zeros</strong> (frequencies where the output goes
    exactly to zero); the roots of the denominator are its <strong>poles</strong>. Poles and zeros between them
    entirely determine a filter's behavior — this is the actual mathematical object underneath every "1st-order",
    "2nd-order (biquad)", "pole", and "zero" term you'll encounter in DSP.</p>

<p>Crucially, setting <code>z = e^jω</code> (walking around the <strong>unit circle</strong> in the complex
    plane) turns the z-transform back into the frequency response from section 9.4 — <code>H(e^jω)</code> is just
    <code>H(z)</code> evaluated on that circle. A pole sitting close to the unit circle at some angle produces a
    sharp peak in the frequency response near that corresponding frequency; a zero close to the unit circle produces
    a sharp dip. This is the deep reason IIR filters can achieve sharp frequency responses with so few coefficients
    (Module 12, section 12.2) — a pole placed precisely can do a lot of frequency-shaping work that would take many,
    many FIR taps to approximate.</p>` },
    { kind: "heading", level: 2, text: "9.6 — Stability: the unit circle criterion, made concrete" },
    { kind: "prose", html: `<p>A causal, discrete-time LTI system is stable if and only if <strong>every pole lies strictly inside the unit
    circle</strong> — that is, every pole's magnitude <code>|pole| &lt; 1</code>. This is the precise, formal version
    of Module 12's stability discussion, and it's worth working through your own two Module 12 examples against it
    directly:</p>

<p><strong>The leaky integrator</strong> (<code>y[n] = y[n-1] + (x[n]-y[n-1])·2⁻ᴷ</code>) rearranges to
    <code>y[n] = (1-2⁻ᴷ)·y[n-1] + 2⁻ᴷ·x[n]</code>, giving transfer function
    <code>H(z) = 2⁻ᴷ / (1 - (1-2⁻ᴷ)·z⁻¹)</code> — a single pole at <code>z = 1-2⁻ᴷ</code>. For any
    <code>K ≥ 1</code>, that's strictly less than 1 in magnitude: <strong>inside</strong> the unit circle. Stable,
    exactly as the testbench demonstrated by converging.</p>

<p><strong>The unstable accumulator</strong> (<code>y[n] = y[n-1] + x[n]</code>) has transfer function
    <code>H(z) = 1/(1-z⁻¹)</code> — a single pole at <code>z = 1</code>, sitting <strong>exactly on</strong> the
    unit circle. This is the marginal case: not technically diverging to infinity for a bounded input the way a pole
    outside the circle would, but never settling either — precisely the unbounded growth (and eventual wraparound)
    your Example 2 testbench observed. A pole on the unit circle is the textbook boundary between stable and
    unstable, and this course's simplest possible example sits exactly on it.</p>` },
    {
      kind: "viz",
      viz: "poleZero",
      config: {},
      title: "INTERACTIVE — DRAG A POLE ACROSS THE UNIT CIRCLE",
      caption: "Take the radius slowly from 0.90 through 1.00 to 1.05. The response decays, then rings for ever, then grows without limit — and nothing about the input changed. The angle sets how fast it rings.",
    },
    { kind: "heading", level: 2, text: "9.7 — Linear phase and symmetric coefficients" },
    { kind: "prose", html: `<p>One more concrete payoff: a FIR filter whose coefficients are <strong>symmetric</strong>
    (<code>h[k] = h[N-1-k]</code>, front-to-back mirror image) has exactly <strong>linear phase</strong> — its phase
    shift grows linearly with frequency, which corresponds to every frequency component being delayed by the
    <em>same</em> amount of time (a constant <strong>group delay</strong>), rather than different frequencies being
    shifted by different amounts. That matters whenever a filter shouldn't distort a signal's timing relationships
    — audio and instrumentation are common cases. Module 11's <code>[1,2,1]</code> and <code>[1,2,3,2,1]</code>
    kernels are both symmetric — not a coincidence; it's a common, deliberate FIR design choice, and IIR filters
    generally <em>can't</em> achieve exact linear phase at all, which is one more real trade-off behind the
    FIR-vs-IIR decision from Module 12.</p>` },
    { kind: "heading", level: 2, text: "9.8 — Why FPGAs do DSP in fixed-point, not floating-point" },
    { kind: "prose", html: `<p>Floating-point hardware (dedicated exponent/mantissa handling, normalization, rounding modes) is expensive in
    silicon and largely unnecessary for most signal-processing pipelines, where the dynamic range of a signal is
    usually well understood in advance. FPGA fabric — including the DSP48 hard macros baked into your Zynq
    UltraScale+ device — is fundamentally built around fast, cheap, fixed-point multiply-accumulate. Learning to
    think in fixed-point isn't a workaround; it's the native language of FPGA DSP.</p>` },
    { kind: "heading", level: 2, text: "9.9 — Q format notation" },
    { kind: "prose", html: `<p>This course uses the convention <strong>Qm.n</strong>: <code>m</code> bits for the integer part (whose MSB
    doubles as the sign bit for signed numbers) and <code>n</code> bits for the fractional part, for a total width
    of <code>m+n</code> bits. Example: <strong>Q1.7</strong> — 1 integer bit (used entirely as sign), 7 fractional
    bits, 8 bits total, representing real values from -1.0 up to (but not including) +1.0.</p>` },
    {
      kind: "callout",
      tone: "warn",
      label: "CONVENTIONS VARY — CHECK THE SOURCE",
      html: `Not every datasheet or paper uses Qm.n the same way — some exclude the sign bit from <code>m</code> entirely.
      Always check how a specific source defines it before trusting a number; this course is internally consistent,
      but "Q1.15" in one document isn't guaranteed to mean the same bit layout in another.`,
    },
    {
      kind: "viz",
      viz: "fixedPoint",
      config: {},
      title: "INTERACTIVE — CLICK BITS, MOVE THE BINARY POINT",
      caption: "Click any bit to toggle it; drag the slider to move the binary point. The same 8 raw bits mean completely different real-world values depending on the Q format you've decided they're in — and that decision lives only in your head and your comments, never in the hardware.",
    },
    { kind: "heading", level: 2, text: "9.10 — The scaling relationship" },
    { kind: "prose", html: `<p>The hardware only ever stores a plain two's-complement integer. The "binary point" is a bookkeeping fiction —
    it exists in your head and your documentation, not in the silicon. The relationship is simple:</p>` },
    {
      kind: "code",
      name: "scaling.txt",
      lang: "vhdl",
      source: `real_value = raw_two's_complement_integer * 2^(-n)

-- Example, Q1.7 (n=7):
-- raw = 64   ->  real value = 64  * 2^-7 = 0.5
-- raw = -64  ->  real value = -64 * 2^-7 = -0.5
-- raw = 127  ->  real value = 127 * 2^-7 = 0.9921875  (the maximum representable value)
-- raw = -128 ->  real value = -128 * 2^-7 = -1.0        (the minimum representable value)`,
    },
    { kind: "prose", html: `<p>Every fixed-point operation you'll ever write — add, multiply, filter — is genuinely just ordinary two's
    complement integer arithmetic. The Q format only tells you (and whoever reads your code) how to <em>interpret</em>
    the result; VHDL itself has no idea a binary point exists unless you use the dedicated <code>ieee.fixed_pkg</code>
    package (VHDL-2008's <code>sfixed</code>/<code>ufixed</code> types), which tracks it automatically. This course
    sticks to plain <code>numeric_std</code> (<code>signed</code>/<code>unsigned</code>) throughout, since that's
    what you'll see in the overwhelming majority of real production RTL — but it's worth knowing
    <code>ieee.fixed_pkg</code> exists for when a design's arithmetic chain gets complex enough that manual
    bit-counting becomes error-prone.</p>` },
    { kind: "heading", level: 2, text: "9.11 — Bit growth: addition" },
    { kind: "prose", html: `<p>Adding two Qm.n numbers can produce a result needing one more integer bit than either input — same intuition
    as adding two 4-digit decimal numbers sometimes needing a 5th digit. The standard fix, seen in this module's
    Example 1, is to <code>resize</code> (sign-extend) both operands by one bit before adding, so the extra headroom
    genuinely exists:</p>` },
    {
      kind: "code",
      name: "bit_growth_add.vhd",
      lang: "vhdl",
      source: `signal a_s, b_s : signed(7 downto 0);   -- Q2.6 inputs
signal sum_s    : signed(8 downto 0);   -- Q3.6 output — one bit wider
sum_s <= resize(a_s, 9) + resize(b_s, 9);`,
    },
    { kind: "heading", level: 2, text: "9.12 — Bit growth: multiplication" },
    { kind: "prose", html: `<p>Multiplying a Qm1.n1 value by a Qm2.n2 value produces a full-precision result in
    <strong>Q(m1+m2).(n1+n2)</strong> — widths simply add. Two Q1.7 values multiply to a full Q2.14 (16-bit) result.
    <code>numeric_std</code>'s signed multiply does this automatically:</p>` },
    {
      kind: "code",
      name: "bit_growth_mult.vhd",
      lang: "vhdl",
      source: `signal a_s, b_s       : signed(7 downto 0);   -- Q1.7
signal product_full  : signed(15 downto 0);   -- Q2.14 — width is 8+8, automatically
product_full <= a_s * b_s;`,
    },
    { kind: "prose", html: `<p>Unlike addition, multiplication's bit growth is <em>exact</em> — no information is lost in the full-width
    product. The precision loss happens afterward, when you round that wide result back down to a usable width,
    which is exactly what Example 2 does.</p>` },
    { kind: "heading", level: 2, text: "9.13 — Rounding modes, and what each one costs" },
    { kind: "prose", html: `<p>Once you need to go from a wide result back to a narrower fixed width, you must decide what happens to the
    extra low bits. There are three answers worth knowing, and they differ by well under one LSB on any single
    value — which is precisely why the difference between them is easy to dismiss and expensive to ignore.</p>` },
    { kind: "heading", level: 3, text: "Truncation — and the thing nobody tells you about it" },
    { kind: "prose", html: `<p>Dropping the low bits is free: it is a bit-slice, no adder, no logic at all. What it does numerically is
    less obvious. In two's complement, discarding low bits is <strong>floor</strong> — it rounds toward minus
    infinity, <em>not</em> toward zero.</p>

<p>That distinction matters more than it looks. If truncation chopped toward zero, positive values would round
    down and negative values would round up, and over a signal that swings both ways the errors would largely
    cancel. Floor does no such thing: <em>every</em> value moves down, by an average of half an LSB, regardless of
    sign. That is a DC offset injected into your signal, not noise, and it does not average away no matter how
    long you wait.</p>` },
    {
      kind: "callout",
      tone: "warn",
      label: "A value a hair below zero truncates to −1",
      html: `<p>Not to 0. A raw value of <code>-1</code> in Q9.7 is <code>-0.0078</code>, and truncating it gives
      <code>-1</code> — a full output LSB away from where you expected. Anyone carrying intuition over from C's
      integer division, which rounds toward zero, gets this wrong exactly once and remembers it. Example 3's
      testbench checks it explicitly.</p>`,
    },
    { kind: "heading", level: 3, text: "Round half up — one adder, most of the benefit" },
    { kind: "prose", html: `<p>Add half an output LSB before flooring. Values below the midpoint still round down, values above round up,
    and the errors now cancel almost perfectly:</p>` },
    {
      kind: "code",
      name: "round_half_up.vhd",
      lang: "vhdl",
      source: `rounded_full <= product_full + to_signed(64, 16);  -- 64 = 2^6, half of the 7 bits being dropped
result <= std_logic_vector(rounded_full(14 downto 7));  -- now truncate — but it's already rounded`,
    },
    { kind: "prose", html: `<p>"Almost" is doing real work in that sentence. Every value except an exact midpoint has a partner on the
    other side whose error is equal and opposite. The midpoint has no partner — it is equidistant from both
    neighbours, and this rule always sends it up. So a small positive bias survives, about <code>1/512</code> of an
    LSB with 8 bits dropped: roughly 250 times smaller than truncation's, and for most designs the end of the
    story.</p>` },
    { kind: "heading", level: 3, text: "Convergent rounding — for when it isn't" },
    { kind: "prose", html: `<p>Also called round-half-to-even, and it is what IEEE-754 floating point does by default. Same as round-half-up
    except at an exact midpoint, where it goes to whichever neighbour is <strong>even</strong>. Ties then go up
    half the time and down half the time, and the last of the bias disappears — exactly zero, not approximately.</p>

<p>The implementation is one gate more than round-half-up: add <em>one less</em> than half, then add 1 again only
    when the code below the midpoint is odd. Example 3 has it in three lines.</p>` },
    {
      kind: "viz",
      viz: "roundingModes",
      config: {},
      title: "INTERACTIVE — SLIDE TO A MIDPOINT AND WATCH THEM DISAGREE",
      caption:
        "Away from a tie all three modes that round at all agree; land exactly on a .5 and they split. The three means underneath are swept over every representable input rather than sampled, so they are exact — and truncation's is nearly half an LSB, downward, always.",
    },
    {
      kind: "callout",
      tone: "note",
      label: "You can measure this, not just believe it",
      html: `<p>Example 3 below sweeps every input and accumulates each mode's total error, so the bias arrives as
      three integers you can derive by hand: <code>-65280</code>, <code>+256</code>, <code>0</code>.</p>
      <p>And Module 12's leaky integrator truncates on every sample. Run it with waveforms and the analysis panel
      reports a bias of about <strong>-0.9</strong> over six samples — negative, every time, never positive. That
      is this section's claim as a measurement, in a design you already built. Then drive it with 512 samples of
      noise from the stimulus generator and watch what the bias does once the error is fed back through the
      filter's own state rather than landing once.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "So which should you use?",
      html: `<p>Truncate when the signal never crosses zero and a constant offset is harmless, or when you genuinely
      cannot spare the adder — a decision, not a default. Round half up almost everywhere else. Reach for
      convergent when errors accumulate over very many operations and the residual matters: long filter chains,
      integrators, anything summing thousands of samples where <code>1/512</code> LSB per operation stops being
      negligible.</p>
      <p>The honest summary is that most FPGA DSP uses round-half-up and is fine. The reason to know all three is
      to recognise the day the bias in your output is not a bug in your filter.</p>`,
    },
    { kind: "heading", level: 2, text: "9.14 — Saturation vs wraparound" },
    { kind: "prose", html: `<p>Recall Module 4's callout about <code>count_i + 1</code> silently wrapping on overflow — fine for a
    free-running counter, but genuinely dangerous for a signal you're going to listen to or actuate: an unsaturated
    overflow in audio, for instance, doesn't gently clip, it wraps from a large positive value straight to a large
    negative one — an audible, ugly glitch. <strong>Saturation</strong> clamps to the maximum or minimum
    representable value instead, which degrades far more gracefully. This module's coursework builds exactly this.</p>` },
    {
      kind: "viz",
      viz: "saturation",
      config: {},
      title: "INTERACTIVE — WATCH AN OVERFLOW WRAP",
      caption: "5-bit signed, range −16…15. Push a and b until their sum won't fit. Saturation clamps to the rail; wraparound flips to completely the wrong sign — silently, with no error. That difference is the whole reason saturating adders exist.",
    },
    {
      kind: "callout",
      tone: "note",
      label: "A REAL, WELL-KNOWN GOTCHA",
      html: `This module's Example 2 (rounding multiplier) deliberately does <em>not</em> saturate, and calls out a specific
      corner case where that bites: multiplying the most negative representable value by itself
      (-1.0 × -1.0 in Q1.7) produces a true result of exactly +1.0 — which doesn't exist in Q1.7's range. Real
      production multiply blocks handle this with saturation logic, same idea as this module's coursework. Worth
      reading that example's code comments once you get there.`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "GOING FURTHER — HOW MANY BITS DO YOU ACTUALLY NEED?",
      html: `<p style="margin-bottom:10px;"><strong>The SNR-vs-bit-width formula.</strong> Fixed-point word width isn't
      an arbitrary choice — it directly sets your signal's achievable dynamic range. For a signal quantized to N
      bits, the theoretical maximum signal-to-noise ratio from quantization alone is:</p>`,
    },
    {
      kind: "code",
      name: "snr_formula.txt",
      lang: "vhdl",
      source: `SNR (dB) = 6.02*N + 1.76`,
    },
    { kind: "prose", html: `<p style="margin-bottom:10px;">Each additional bit buys roughly 6 dB of dynamic range — this is precisely why
      16-bit CD audio (SNR ≈ 98 dB) sounds meaningfully cleaner than 8-bit audio (SNR ≈ 50 dB), and why
      professional audio work often uses 24-bit (SNR ≈ 146 dB) internally even though the final release is 16-bit —
      extra headroom during processing (especially through many cascaded filter stages, exactly the kind you've
      been building since Module 11) avoids quantization noise compounding across every operation. This formula is
      the actual engineering justification behind "how many bits should my accumulator/filter/DAC be" — not
      guesswork.</p>

<p style="margin-bottom:0;"><strong>Where <code>ieee.fixed_pkg</code> earns its keep.</strong> This course
      used plain <code>numeric_std</code> throughout (matching most real production RTL), manually tracking the
      binary point in comments and variable names. VHDL-2008's <code>ieee.fixed_pkg</code> package offers
      <code>sfixed</code>/<code>ufixed</code> types that track the binary point automatically through arithmetic —
      genuinely useful once a design has many chained operations at different Q formats, where manual bit-counting
      becomes error-prone. The trade-off is a less universally-recognized style (plenty of production codebases
      still default to plain <code>numeric_std</code>, which is why this course does too) — worth knowing it exists
      and reaching for it once a design's fixed-point bookkeeping gets genuinely hard to track by hand.</p>

    </div>` },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — Fixed-point addition, handled by widening" },
    { kind: "prose", html: `<p>Adds two Q2.6 signed values, widening the output by one bit so overflow is structurally impossible.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/09-fixed-point/examples/ex1_fixed_add_widen.vhd", note: "On disk at" },
      ],
    },
    { kind: "code", file: "modules/09-fixed-point/examples/ex1_fixed_add_widen.vhd", lang: "vhdl" },
    { kind: "heading", level: 2, text: "Example 2 — Fixed-point multiplication, with round-half-up" },
    { kind: "prose", html: `<p>Multiplies two Q1.7 values and rounds the full-precision Q2.14 product back down to Q1.7 — see the code
    comments (and section 9.7 above) for the deliberately-unhandled saturation corner case.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/09-fixed-point/examples/ex2_fixed_mult_round.vhd", note: "On disk at" },
      ],
    },
    { kind: "code", file: "modules/09-fixed-point/examples/ex2_fixed_mult_round.vhd", lang: "vhdl" },
    { kind: "run", exercise: "ex2_fixed_mult_round", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "WORTH WATCHING",
      html: `Run this one with the GUI/waveform option and look at the exact-half-way test case (raw 64 × 65) — you should
      see the rounded result land on 33, not 32, which is the round-half-up behaviour from section 9.6 actually
      doing something, not just a theoretical claim.`,
    },
    { kind: "heading", level: 2, text: "Example 3 — Three rounding modes, and their measured bias" },
    { kind: "prose", html: `<p>One entity, one 16-bit input, three 8-bit outputs: truncated, round-half-up, and convergent. Purely
    combinational, which is what makes the next part possible.</p>` },
    { kind: "code", file: "modules/09-fixed-point/examples/ex3_rounding_modes.vhd" },
    { kind: "prose", html: `<p>The testbench does something the others in this course don't. It doesn't check individual results against a
    table — it sweeps <strong>every</strong> input across two whole output codes and accumulates each mode's total
    error, because bias is a property of a distribution and cannot be seen in any single sample. No rounding is ever
    wrong by more than an LSB; the question is whether the errors cancel, and only the sum answers it.</p>` },
    { kind: "code", file: "modules/09-fixed-point/examples/ex3_rounding_modes_tb.vhd" },
    { kind: "run", exercise: "ex3_rounding_modes", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "foundation",
      label: "Derive the three numbers before you run it",
      html: `<p>Errors are counted in input units — 256ths of an output LSB — summed over <code>x = 0…511</code>.</p>
      <ul>
        <li><strong>Truncation: −65280.</strong> Every input rounds down by its own remainder, so per output code
        the total is <code>−(0+1+…+255) = −32640</code>, twice over. That is a mean of <code>−0.498</code> LSB.</li>
        <li><strong>Round half up: +256.</strong> Everything cancels in pairs except the exact midpoint, which
        always goes up: <code>+128</code> per code.</li>
        <li><strong>Convergent: 0.</strong> The midpoint goes down for the even code and up for the odd one, so
        even that residue cancels. Exactly zero, which is why the testbench asserts it rather than allowing a
        tolerance.</li>
      </ul>
      <p>Doing this on paper first is the point of the example. If the simulator disagrees with your arithmetic,
      one of you is wrong and it is worth finding out which.</p>`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — Q1.7 Saturating Adder" },
    { kind: "prose", html: `<p><strong>Target time: ~30 minutes.</strong> Example 1 solved bit growth by widening the output. This exercise
    solves the same underlying problem the opposite way: keep the output the same width, and saturate instead of
    overflowing.</p>` },
    { kind: "heading", level: 2, text: "Spec" },
    { kind: "prose", html: `<p>Build <code>fixed_add_saturate</code>: two Q1.7 signed inputs, one Q1.7 signed output (same width as the
    inputs, unlike Example 1). The 9-bit widened sum (identical setup to Example 1 — given to you) is used only to
    <em>detect</em> whether the true sum fits in 8 bits:</p>

<ul>
      <li>If the widened sum exceeds <strong>127</strong> (Q1.7's max), output should saturate to <strong>127</strong>.</li>
      <li>If it's below <strong>-128</strong> (Q1.7's min), output should saturate to <strong>-128</strong>.</li>
      <li>Otherwise, output is just the lower 8 bits of the widened sum, unchanged.</li>
    </ul>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/09-fixed-point/coursework/coursework_skeleton.vhd", note: "Skeleton to edit" },
        { path: "modules/09-fixed-point/coursework/coursework_tb.vhd", note: "Self-checking testbench (don't edit)" },
      ],
    },
    {
      kind: "code",
      file: "modules/09-fixed-point/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m09", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "normal", label: "in-range sums pass through unchanged" },
        { id: "posboundary", label: "exactly 127 does NOT incorrectly saturate" },
        { id: "possaturate", label: "sums above 127 correctly saturate to 127" },
        { id: "negsaturate", label: "sums below -128 correctly saturate to -128" },
        { id: "floor", label: "I know that truncation is floor, not chop-toward-zero, and why that makes the bias systematic" },
        { id: "bias", label: "I derived Example 3's three totals on paper before running it" },
      ],
    },
    {
      kind: "solution",
      files: [
        "modules/09-fixed-point/solutions/coursework_solution.vhd",
      ],
      html: `<p>Reference solution on disk at: — try it yourself first.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH GOAL — OPTIONAL",
      html: `Widen the design to Q1.15 (16-bit) instead of Q1.7, updating the saturation constants accordingly (the
      solution's generic-based <code>2**(DATA_WIDTH-1)</code> approach makes this a one-line generic-map change,
      not a rewrite — worth confirming that's actually true by trying it). Using the SNR formula from the theory
      tab, what dynamic range does Q1.15 buy you over Q1.7, in dB?`,
    },
  ],

  quiz: [
    {
      q: "In this course's Qm.n convention, what does Q1.7 mean?",
      options: [
        "17 bits in total, matching the digits in the name, with the binary point sitting between them",
        "1 integer bit (doubling as sign) and 7 fractional bits, 8 bits total, range roughly -1.0 to +0.992",
        "A floating-point format with a 1-bit exponent and a 7-bit mantissa, giving 8 bits and a wide range",
        "1 fractional bit and 7 integer bits, 8 bits total, so the range runs from -64 up to +63.5 in steps of a half",
      ],
      correct: 1,
      explain:
        "In this course's Qm.n, m counts the integer bits including the sign and n the fractional bits. Q1.7 is 8 bits weighted -1, 1/2, 1/4 ... 1/128, so it runs from -1.0 up to 1 - 1/128, about 0.992.",
    },
    {
      q: "What does VHDL's numeric_std actually store for a fixed-point signal — is the binary point represented in hardware?",
      options: [
        "No — it's a plain two's complement integer; the binary point is bookkeeping that lives in your comments and documentation, never in the silicon",
        "The binary point is recorded as metadata in the .vhd file and used by the synthesiser, but it has no effect during simulation",
        "Only ieee.fixed_pkg can represent fixed-point at all; numeric_std has no way to express a fractional value and should not be used for one",
        "Yes: numeric_std carries a dedicated binary-point field alongside the vector, and the simulator uses it to align operands automatically",
      ],
      correct: 0,
      explain:
        "`signed` and `unsigned` are arrays of bits read as two's complement or plain binary integers. Where the binary point sits is a convention you keep track of; the hardware adds and multiplies integers either way. (VHDL-2008's fixed_pkg does carry the point in the type, through negative indices, but numeric_std does not.)",
    },
    {
      q: "Multiplying a Q1.7 value by another Q1.7 value produces a full-precision result in what format?",
      options: [
        "Q1.7 — a multiplier hands back the same format it was given",
        "It depends on the values: small operands need fewer output bits",
        "Q2.14 — widths add: (1+1) integer bits, (7+7) fractional bits",
        "Q1.14 — only the fractional bits add, since the sign bit is shared",
      ],
      correct: 2,
      explain:
        "A product's width is the sum of the operand widths: 8 x 8 gives 16 bits. Integer bits add (1 + 1 = 2) and fractional bits add (7 + 7 = 14), so Q2.14. The second integer bit is needed for one case only: -1 x -1 = +1, which Q1.14 cannot hold.",
    },
    {
      q: "Why does truncation (versus round-half-up) matter more as you chain more fixed-point operations together (e.g. many filter taps)?",
      options: [
        "Truncation introduces a small systematic downward bias that accumulates across many operations, while rounding is roughly unbiased",
        "It doesn't — truncation and rounding differ on individual values but average out to the same result once enough operations are chained",
        "The distinction only applies to floating-point, where the exponent moves; fixed-point drops the same bits every time and so cannot drift",
        "Truncation only ever disturbs the sign bit, so the magnitude is unaffected and the error cannot grow with the number of stages",
      ],
      correct: 0,
      explain:
        "Truncation in two's complement always rounds down, so each operation's error averages about half an output LSB below zero instead of zero. Chained through many taps those errors add up into a DC offset. Rounding's errors average out close to zero, so only the noise grows, not a bias.",
    },
    {
      q: "In two's complement, dropping the low bits of a value rounds it which way?",
      options: [
        "Toward zero, the way C's integer division does, so positive and negative errors are symmetric about the origin",
        "Toward zero for positive values and away from zero for negative ones, which is what makes the error look like added noise",
        "To the nearest representable value, since the discarded bits are below the resolution of the result and cannot shift it either way",
        "Toward minus infinity — it's floor, so EVERY value moves down regardless of sign, which is why the bias is a DC offset rather than noise",
      ],
      correct: 3,
      explain:
        "If it chopped toward zero, positive and negative errors would largely cancel over a signal that swings both ways. Floor gives them no chance to.",
    },
    {
      q: "Round-half-up still leaves a tiny positive bias. Where does it come from?",
      options: [
        "From negative values taking a different path through the rounding logic, so the error is not symmetric about zero the way it is for positives",
        "It doesn't: round-half-up is exactly unbiased, which is the whole reason it is preferred over truncation in fixed-point arithmetic",
        "From the adder overflowing on large values, which wraps them to the bottom of the range and pulls the long-run average upward",
        "From the exact midpoint, which has no partner on the other side to cancel against and always rounds up — about 1/512 LSB with 8 bits dropped",
      ],
      correct: 3,
      explain:
        "Every discarded bit pattern except one has a partner the same distance from the midpoint on the other side, and their errors cancel. The exact midpoint (discarded bits 1000...0) has no partner and always rounds up, by half an LSB. With 8 bits dropped it is 1 pattern in 256, so the mean error is 1/2 x 1/256 = 1/512 LSB.",
    },
    {
      q: "What does convergent (round-half-to-even) rounding do differently, and what does it buy?",
      options: [
        "Only ties change: they go to whichever neighbour is even, so ties round up half the time and down half the time and the residual bias becomes zero",
        "It rounds toward zero rather than to nearest, which needs no adder at all and is therefore cheaper in hardware than round-half-up",
        "It pulls every result, not just ties, toward an even code, which halves the effective output resolution but removes the bias entirely",
        "It converges on the nearest representable value over several cycles, trading latency for an error that is smaller than one LSB",
      ],
      correct: 0,
      explain:
        "Convergent rounding changes only what happens at an exact tie: it goes to the even neighbour, so ties split evenly up and down and the 1/512 LSB bias of round-half-up disappears. Every other value rounds to nearest exactly as before, so no resolution is lost; the cost is a little extra logic to look at the LSB.",
    },
    {
      q: "Why is saturation generally preferred over silent wraparound for a real signal (e.g. audio), even though both are just different ways of handling overflow?",
      options: [
        "Wraparound is in fact preferred in production DSP, because the wrapped value carries the original bits and can be recovered downstream",
        "Saturation clamps to the nearest representable value and degrades gracefully; wraparound flips a large positive into a large negative, which is audible",
        "Saturation is required by the IEEE numeric_std standard for all signed arithmetic, so wraparound is non-conformant and some tools will reject it",
        "There is no real difference: both produce identical output for in-range values, and overflow is rare enough in practice not to matter",
      ],
      correct: 1,
      explain:
        "Saturation clamps an overflow to the nearest representable value, so the error is as small as it can be. Wraparound turns a slight overflow into a full-scale jump of the opposite sign, which in audio is a loud click. numeric_std itself wraps; saturation is logic you add.",
    },
    {
      q: "(Stretch) Using SNR(dB) = 6.02*N + 1.76, roughly how much does one additional bit of word width improve dynamic range?",
      options: [
        "About 20 dB",
        "About 1 dB",
        "About 6 dB",
        "No measurable effect on dynamic range",
      ],
      correct: 2,
      explain:
        "Each extra bit doubles the number of levels, and 20 log10(2) is about 6.02 dB. Strictly the formula is the quantisation SNR of a full-scale sine wave, which is the usual working figure for a datapath's dynamic range.",
    },
  ],
};

export default M09;
