/* ============================================================
   glossary.ts — the reference terms, as data.

   Migrated from the legacy app.js GLOSSARY array. Each term
   points at the module that introduces it, so the glossary can
   link back into the course rather than being a dead-end list.
   ============================================================ */

import { z } from "zod";

export const GlossaryEntry = z.object({
  term: z.string().min(1),
  /** Module that introduces it, e.g. "m01". */
  module: z.string().regex(/^m\d{2}$/),
  /** HTML — definitions contain <code> spans. */
  def: z.string().min(1),
});
export type GlossaryEntry = z.infer<typeof GlossaryEntry>;

const RAW: GlossaryEntry[] = [
  {
    term: "entity",
    module: "m01",
    def: `The black-box interface of a VHDL design unit — its ports, with no behaviour. Paired with an architecture.`,
  },
  {
    term: "architecture",
    module: "m01",
    def: `The implementation bound to an entity — what actually happens electrically. Dataflow, behavioural, and structural are the three styles this course uses.`,
  },
  {
    term: "concurrent statement",
    module: "m01",
    def: `A statement outside any process (e.g. <code>y &lt;= a and b;</code>) that executes continuously and simultaneously with every other concurrent statement — no top-to-bottom order.`,
  },
  {
    term: "process",
    module: "m02",
    def: `A block of sequential (top-to-bottom) VHDL, the only place assignments happen in order. Runs whenever a signal in its sensitivity list changes.`,
  },
  {
    term: "sensitivity list",
    module: "m01",
    def: `The list of signals in <code>process(...)</code> that trigger the process to re-run. Must include every signal read inside, or simulation can disagree with synthesized hardware.`,
  },
  {
    term: "signal vs. variable",
    module: "m02",
    def: `A signal's new value isn't visible until the process suspends (models a real wire's delay); a variable updates immediately within the same process execution. This distinction is Module 2's central lesson.`,
  },
  {
    term: "rising_edge(clk)",
    module: "m02",
    def: `The standard VHDL idiom for detecting a clock's rising edge inside a process — the trigger for essentially every register in this course.`,
  },
  {
    term: "generic",
    module: "m06",
    def: `A way to parameterize an entity's port widths (or other values) at instantiation time, e.g. <code>DATA_WIDTH : integer := 8</code>, letting one entity serve many configurations.`,
  },
  {
    term: "for...generate",
    module: "m07",
    def: `Instantiates a variable number of identical hardware structures at elaboration time, based on a generic — e.g. one multiplier per FIR tap, however many taps there are.`,
  },
  {
    term: "component instantiation",
    module: "m01",
    def: `Wiring up a previously-defined entity as a sub-block inside another architecture (structural style), connecting its ports via a port map.`,
  },
  {
    term: "std_logic / std_logic_vector",
    module: "m01",
    def: `std_logic is a single 9-value wire ('0','1','Z','X','U'...); std_logic_vector is a bus (array) of them — not inherently numeric.`,
  },
  {
    term: "signed / unsigned",
    module: "m05",
    def: `numeric_std types that give std_logic_vector-like buses actual numeric meaning, enabling +, -, and * with correct two's-complement or unsigned semantics.`,
  },
  {
    term: "VHDL-2008",
    module: "m01",
    def: `The language standard this course targets throughout — notably allows readable 'out' ports and process(all) auto-sensitivity, among other conveniences over VHDL-93/2002.`,
  },
  {
    term: "delta cycle",
    module: "m01",
    def: `A zero-time simulation step used to propagate signal updates within a single simulated instant, before time itself advances. Why chained concurrent assignments 'settle' correctly within one clock edge.`,
  },
  {
    term: "testbench",
    module: "m04",
    def: `A simulation-only VHDL file that drives a design's inputs and checks its outputs, usually reporting PASS/FAIL. Never synthesized into real hardware.`,
  },
  {
    term: "fixed-point / Q format",
    module: "m05",
    def: `Representing fractional numbers using integer hardware by fixing an implied binary point position, e.g. Q1.7 — the standard way FPGAs handle non-integer DSP values.`,
  },
  {
    term: "saturation vs. wraparound",
    module: "m05",
    def: `Two ways a fixed-width value can misbehave on overflow: wraparound silently flips to the opposite sign (dangerous); saturation clamps at the max/min representable value (a deliberate, safer choice).`,
  },
  {
    term: "MAC (multiply-accumulate)",
    module: "m06",
    def: `The <code>acc &lt;= acc + (a * b)</code> pattern underlying FIR filters, correlators, and matrix multiplication — the reason FPGAs dedicate hard DSP48 silicon to it.`,
  },
  {
    term: "pipelining",
    module: "m06",
    def: `Splitting a long combinational chain into shorter registered stages to allow a higher clock frequency, at the cost of added latency (results take more cycles to appear).`,
  },
  {
    term: "latency vs. throughput",
    module: "m06",
    def: `Latency is how long one specific result takes to appear; throughput is how often a NEW result appears. Pipelining trades latency for either unchanged or improved throughput.`,
  },
  {
    term: "critical path / propagation delay",
    module: "m06",
    def: `The longest chain of gate delays between two registers — the clock period must exceed it, or timing fails. What Vivado's static timing analysis checks.`,
  },
  {
    term: "convolution / FIR filter",
    module: "m07",
    def: `A Finite Impulse Response filter computes each output as a weighted sum of current and past inputs — mathematically the discrete convolution of the input with the coefficient sequence.`,
  },
  {
    term: "IIR filter / feedback",
    module: "m08",
    def: `A filter whose output depends on past OUTPUTS as well as inputs (feedback), letting it achieve a given response with far fewer coefficients than FIR — at the cost of possible instability.`,
  },
  {
    term: "stability / poles",
    module: "m08",
    def: `An IIR filter is stable iff every pole of its transfer function lies strictly inside the unit circle in the z-plane. Fixed-point coefficient rounding can nudge a pole across that boundary.`,
  },
  {
    term: "Direct Form I / II",
    module: "m08",
    def: `Two standard IIR structures; Direct Form II rearranges the computation so feedforward and feedback paths share one delay line, needing fewer registers than Direct Form I.`,
  },
  {
    term: "CIC filter",
    module: "m09",
    def: `Cascaded Integrator-Comb filter — changes sample rate (decimation/interpolation) using only adders and delay registers, no multipliers at all.`,
  },
  {
    term: "decimation / interpolation",
    module: "m09",
    def: `Decimation lowers a signal's sample rate by discarding samples; interpolation raises it by manufacturing new ones in between.`,
  },
  {
    term: "CORDIC",
    module: "m10",
    def: `COordinate Rotation DIgital Computer — computes rotations, sin/cos, magnitude and phase using only shifts and adds, no multiplier.`,
  },
  {
    term: "DFT",
    module: "m28",
    def: `The Discrete Fourier Transform: <code>N</code> samples in, <code>N</code> frequency values out. Computed as written it is <code>O(N&sup2;)</code> \u2014 over a million complex multiplies at 1024 points, which is what the FFT exists to avoid.`,
  },
  {
    term: "metastability",
    module: "m11",
    def: `An unstable, briefly-undefined flip-flop output voltage caused by sampling a changing input during setup/hold time — the core risk any clock domain crossing must guard against.`,
  },
  {
    term: "double-flop synchronizer",
    module: "m11",
    def: `Two flip-flops in series, both clocked by the destination domain, with no logic between them — the standard technique for safely crossing a single-bit level signal between clock domains.`,
  },
  {
    term: "MTBF (synchronizer)",
    module: "m11",
    def: `Mean Time Between Failures — the statistical measure of how often a synchronizer might fail to resolve metastability in time; deeper synchronizer chains push MTBF higher.`,
  },
  {
    term: "Gray code",
    module: "m11",
    def: `A numbering scheme where only one bit changes between consecutive values — used for multi-bit CDC (e.g. async FIFO pointers) so a synchronizer never reads a spurious in-between value.`,
  },
  {
    term: "AXI4-Stream / TVALID / TREADY",
    module: "m12",
    def: `The standard point-to-point streaming interface. A transfer happens exactly when TVALID (source has data) AND TREADY (destination can accept) are both high on the same cycle.`,
  },
  {
    term: "backpressure",
    module: "m12",
    def: `A destination's ability to say 'not yet' (TREADY low), forcing the source to hold its data stable rather than advance — never dropping or duplicating data.`,
  },
  {
    term: "TLAST",
    module: "m12",
    def: `An optional AXI4-Stream signal marking the final beat of a packet, turning an otherwise endless stream into discrete framed transfers.`,
  },
  {
    term: "DDS (Direct Digital Synthesis)",
    module: "m13",
    def: `The standard hardware technique for generating a sine wave: a free-running phase accumulator indexes into a precomputed sine lookup table; frequency is set purely by the increment size.`,
  },
  {
    term: "LFSR",
    module: "m13",
    def: `Linear Feedback Shift Register — a shift register with XOR feedback from specific tap positions, producing a deterministic pseudo-random bit sequence with no multiplier.`,
  },
  {
    term: "QPSK / constellation / I-Q",
    module: "m14",
    def: `Quadrature Phase Shift Keying encodes 2 bits per symbol as one of 4 carrier phases, represented in hardware as an (I, Q) coordinate pair rather than an angle directly.`,
  },
  {
    term: "pulse shaping / Nyquist ISI criterion",
    module: "m14",
    def: `Lowpass-filtering I/Q streams before transmission to avoid spreading energy across frequencies; the Nyquist criterion requires a pulse shape that's zero at every OTHER symbol's sampling instant to avoid intersymbol interference.`,
  },
  {
    term: "resource sharing / time-multiplexing",
    module: "m15",
    def: `Reusing one multiplier for many taps by feeding it a different (data, coefficient) pair each cycle via a mux, trading throughput (more cycles per result) for far fewer resources.`,
  },
  {
    term: "DSP48 slice",
    module: "m06",
    def: `Dedicated hard silicon on AMD/Xilinx FPGAs (including the Zynq UltraScale+) purpose-built for fast multiply-accumulate, including a pre-adder and internal pipeline registers.`,
  },
  {
    term: "UART frame (start/data/stop bits)",
    module: "m16",
    def: `Asynchronous serial framing: a start bit (line low) signals a byte begins, 8 data bits follow LSB-first, then a stop bit (line high) confirms a clean end — no shared clock wire needed.`,
  },
  {
    term: "midpoint sampling",
    module: "m16",
    def: `Sampling a bit at the centre of its period — the point furthest from either surrounding edge — so two independently-clocked devices can tolerate small timing drift across a frame.`,
  },
  {
    term: "tri-state / 'Z' (high-impedance)",
    module: "m17",
    def: `A driver actively releasing a signal rather than driving 0 or 1, letting another driver (or a pull-up resistor) determine the line's value. Requires a resolved type like std_logic to combine correctly with other drivers.`,
  },
  {
    term: "debounce",
    module: "m17",
    def: `Filtering a mechanical switch's rapid spurious transitions ('bounce') by requiring a value to hold stable for N consecutive cycles before accepting it.`,
  },
  {
    term: "CPOL / CPHA (SPI modes)",
    module: "m18",
    def: `Clock Polarity (whether SCLK idles high or low) and Clock Phase (whether data is sampled on the first or second edge per bit) — together defining one of SPI's four numbered modes; Mode 0 (both 0) is the common default.`,
  },
  {
    term: "full duplex",
    module: "m18",
    def: `Data moving in both directions at once — in SPI, a bit shifts out on MOSI at the same instant a bit shifts in on MISO, every single clock.`,
  },
  {
    term: "open-drain",
    module: "m19",
    def: `A bus discipline where a device may only actively pull a wire LOW or release it (a pull-up brings it HIGH) — never drive HIGH itself. What lets multiple I2C devices safely share the same two wires.`,
  },
  {
    term: "I2C START/STOP condition",
    module: "m19",
    def: `SDA falling (START) or rising (STOP) while SCL is held HIGH — the one pair of transitions forbidden everywhere else in a transfer, making them unambiguous framing markers.`,
  },
  {
    term: "ACK / NACK",
    module: "m19",
    def: `A receiver-driven handshake bit after each I2C byte: the receiver pulls SDA low to acknowledge (ACK) or leaves it released, read as high, to decline (NACK).`,
  },
  {
    term: "duty cycle",
    module: "m20",
    def: `The fraction of each fixed PWM period spent high — the value that actually determines the signal's average, and therefore what a motor, LED, or filter downstream responds to.`,
  },
  {
    term: "double-buffering (glitchless update)",
    module: "m20",
    def: `Latching a new control value into the register actually used by logic ONLY at a safe boundary (e.g. a counter's wraparound), so a change arriving mid-cycle can't produce a corrupted, in-between output.`,
  },

  {
    term: "truncation (is floor)",
    module: "m05",
    def: `Dropping the low bits of a two's complement value rounds it toward <em>minus infinity</em>, not toward zero. Every value moves down, whatever its sign, so the error is a DC offset of about half an LSB rather than noise that cancels — which is why it accumulates through a filter instead of averaging out.`,
  },
  {
    term: "round half up",
    module: "m05",
    def: `Add half an output LSB, then truncate. Errors cancel in pairs except at an exact midpoint, which has no partner and always rounds up — leaving a positive bias around <code>1/512</code> LSB. One adder, and enough for most FPGA DSP.`,
  },
  {
    term: "convergent rounding",
    module: "m05",
    def: `Round-half-to-even: identical to round-half-up except that a tie goes to whichever neighbour is even, so ties cancel and the bias becomes exactly zero. What IEEE-754 floating point does by default. Worth the extra gate when errors accumulate over very many operations.`,
  },

  /* ---- modules 21-27 ---- */

  {
    term: "line buffer",
    module: "m21",
    def: `A memory holding one full image row, so a 3x3 window can see the pixel above the current one without re-reading the image. Two line buffers plus the incoming row give you all three rows at once — which is why 2D convolution is a memory problem before it is an arithmetic one.`,
  },
  {
    term: "window (kernel)",
    module: "m21",
    def: `The small neighbourhood — usually 3x3 — over which a 2D filter computes each output pixel. Every output depends on nine inputs, so the hardware question is how to have all nine available on the same clock.`,
  },
  {
    term: "tap balancing",
    module: "m21",
    def: `Adding registers on the short paths of a 2D pipeline so every value arriving at the adder was computed from the same window. A pipeline that is right in every stage and wrong overall is almost always unbalanced.`,
  },
  {
    term: "block RAM (BRAM)",
    module: "m22",
    def: `Dedicated on-chip memory blocks, separate from the LUT fabric. You don't instantiate them directly — you write a specific coding pattern and the synthesis tool <em>infers</em> them. Miss the pattern and the same code becomes hundreds of flip-flops instead.`,
  },
  {
    term: "read-first vs write-first",
    module: "m22",
    def: `What a RAM returns when the same address is read and written on the same clock: the OLD value (read-first) or the NEW one (write-first). Not a preference — it changes the timing of a readback by one cycle, which is exactly the kind of off-by-one that a testbench can get wrong instead of the design.`,
  },
  {
    term: "registered read latency",
    module: "m22",
    def: `Block RAM presents read data one clock AFTER the address, because the output port is registered. Any pipeline reading from BRAM has to account for that cycle, and code written as if the data were combinational will be one sample early everywhere.`,
  },
  {
    term: "FIFO full/empty ambiguity",
    module: "m22",
    def: `With read and write pointers into a circular buffer, equal pointers mean both completely empty and completely full. Resolving it — an extra wrap bit, or a separate count — is the actual design content of a FIFO.`,
  },
  {
    term: "valid / ready handshake",
    module: "m23",
    def: `A transfer happens on the one clock where both <code>valid</code> and <code>ready</code> are high. The producer may not withdraw <code>valid</code> while waiting, and <code>ready</code> must not depend combinationally on <code>valid</code> — that dependency is how the bus deadlocks.`,
  },
  {
    term: "back-pressure",
    module: "m23",
    def: `A consumer refusing data by holding <code>ready</code> low, and the stall propagating upstream. The reason a design that works at full rate can fail the moment anything downstream slows down.`,
  },
  {
    term: "skid buffer",
    module: "m23",
    def: `One register's worth of storage that absorbs the data already in flight when <code>ready</code> drops, so a pipeline can be registered on both directions without losing a word or creating a combinational path from <code>ready</code> back to <code>valid</code>.`,
  },
  {
    term: "comma",
    module: "m24",
    def: `A bit pattern the transmitter sends that cannot occur in encoded data — including across a word boundary — so a receiver shifting bits in continuously can find where words begin. Alignment is a state you enter, not a check you repeat.`,
  },
  {
    term: "source-synchronous",
    module: "m24",
    def: `Forwarding a clock alongside the data it belongs to, so both suffer the same trace delay. What replaces "sample in the middle of the bit" once a bit is only a nanosecond wide.`,
  },
  {
    term: "twiddle factor",
    module: "m28",
    def: `The complex constants <code>e^(-j·2π·k/N)</code> an FFT multiplies by. At <code>N=4</code> they are only <code>1</code> and <code>-j</code>, so a 4-point FFT needs no multiplier at all; at 8 they include <code>0.7071</code> and it stops being free.`,
  },
  {
    term: "butterfly",
    module: "m28",
    def: `The 2-in, 2-out combine <code>A+W·B</code>, <code>A−W·B</code> a radix-2 FFT is built from. <code>log2(N)</code> layers of these replace the <code>O(N²)</code> direct sum with <code>O(N log N)</code> — exactly, not approximately.`,
  },
  {
    term: "bit-reversed addressing",
    module: "m28",
    def: `Why an FFT's inputs appear as 0, 4, 2, 6, 1, 5, 3, 7. Splitting by parity repeatedly sorts indices by their least significant bit first, so each lands at the position given by reversing its index bits. Costs wiring, not logic.`,
  },
  {
    term: "R2SDF (radix-2 single-path delay feedback)",
    module: "m29",
    def: `The standard pipelined FFT shape: one butterfly per stage with a delay line between them, holding <code>N-1</code> words in total. Accepts one sample per clock forever, so it matches an ADC with no input buffer. The <code>N-1</code> words save no memory over buffering a block \u2014 what they buy is that no sample ever waits.`,
  },
  {
    term: "radix-4",
    module: "m29",
    def: `Splitting by four instead of two: <code>log4(N)</code> stages rather than <code>log2(N)</code>, so half as many passes through memory and fewer non-trivial twiddles. Its internal twiddles are 1, -j, -1, j \u2014 all free. Costs a bigger butterfly and requires N to be a power of four.`,
  },
  {
    term: "twiddle ROM",
    module: "m29",
    def: `The stored table of <code>W^k</code> constants. Symmetry means only an eighth of the circle needs storing; the rest is recovered with a sign flip and a real/imaginary swap. Twiddles need two to four MORE bits than the data path, because a twiddle error is multiplicative and compounds over every stage while data quantisation error is additive and averages out.`,
  },
  {
    term: "L1 vs L2 norm (headroom)",
    module: "m07",
    def: `A filter's worst-case gain is <code>&Sigma;|h|</code> (L1) \u2014 every tap lining up with a full-scale input. Its gain on noise-like signals is <code>sqrt(&Sigma;h&sup2;)</code> (L2). The gap is 4 to 8 dB of headroom you either spend guaranteeing no overflow, or use and accept a rare clip. What's wrong is not knowing which you chose.`,
  },
  {
    term: "rounding placement",
    module: "m06",
    def: `Rounding each product back to the data width costs <code>10&middot;log10(N)</code> dB against rounding once at the end \u2014 15 dB at 32 taps, 21 dB at 128. Independent errors add in power. A DSP48's 48-bit accumulator exists precisely so the wide version is free.`,
  },
  {
    term: "noise gain (feedback)",
    module: "m08",
    def: `An IIR recirculates its own rounding error, so the noise power is multiplied by <code>1/(1-a&sup2;)</code> for a pole at <code>a</code>. Each step of K in the leaky integrator doubles the time constant and costs about 3 dB \u2014 the smoother you make it, the noisier it gets, unless the state carries extra fractional bits.`,
  },
  {
    term: "matched filter",
    module: "m33",
    def: `The filter that maximises signal-to-noise ratio at the sampling instant when you know what you are looking for and the noise is white: the known signal, time-reversed. Provably optimal rather than merely a good choice \u2014 and since correlation is convolution with reversed coefficients, it is an ordinary FIR filter.`,
  },
  {
    term: "Barker code",
    module: "m33",
    def: `A short sequence whose autocorrelation is <code>N</code> at zero lag and 0 or &plusmn;1 everywhere else. Barker-7 is <code>+1 +1 +1 -1 -1 +1 -1</code>. That peak-to-sidelobe ratio is the whole reason to send a code rather than a pulse, and with &plusmn;1 coefficients the correlator needs no multiplier.`,
  },
  {
    term: "LMS",
    module: "m33",
    def: `Least Mean Squares: <code>w[k] += mu &middot; e[n] &middot; x[n-k]</code>. Each coefficient moves in proportion to the error AND to the sample it multiplied, so a tap that contributed to a wrong answer gets corrected. Step size is bounded by roughly <code>2/(N &middot; input power)</code> \u2014 which depends on the signal, so a design stable on a quiet input can diverge on a loud one.`,
  },
  {
    term: "polyphase decomposition",
    module: "m32",
    def: `Splitting a filter's coefficients by index parity (or mod M) so each branch runs at the OUTPUT rate rather than the input rate. Bit-identical results to filtering at full rate and discarding \u2014 the same multiplies, grouped so none is wasted.`,
  },
  {
    term: "Noble identities",
    module: "m32",
    def: `Filtering with <code>H(z^M)</code> then decimating equals decimating then filtering with <code>H(z)</code>, and the dual for interpolation. In words: a rate change can be moved to the cheap side of a filter, which is what polyphase arranges.`,
  },
  {
    term: "half-band filter",
    module: "m32",
    def: `A filter with its cutoff at exactly <code>fs/4</code>, which forces every even-indexed coefficient to zero except the centre. Roughly half the taps are free, and the even polyphase branch collapses to a single scaled delay \u2014 which is why cascaded half-band stages are the standard way to decimate by a power of two.`,
  },
  {
    term: "Farrow structure",
    module: "m32",
    def: `Resampling at a ratio that is irrational or varies at runtime: fixed sub-filters combined by a polynomial in the fractional delay, so the delay is an input rather than a design-time constant. The standard timing-recovery mechanism in a digital receiver.`,
  },
  {
    term: "windowed sinc",
    module: "m31",
    def: `The hand-computable FIR design method: the ideal lowpass is a sinc (the inverse transform of a rectangle), so truncate it, shift it to make it causal, and multiply by a window. Taps set the transition width; the window sets the stopband floor. The two are near-independent, and confusing them is the standard way to waste a week.`,
  },
  {
    term: "transition width",
    module: "m31",
    def: `The gap between passband and stopband edges, and the expensive part of any filter specification \u2014 halving it roughly doubles the tap count. Kaiser's estimate <code>N &asymp; (As-8)/(2.285&middot;&Delta;&omega;)</code> gives the order before you commit to an architecture.`,
  },
  {
    term: "equiripple / Parks-McClellan",
    module: "m31",
    def: `A filter design that spreads the error evenly across each band rather than leaving it tiny far into the stopband, so the worst case is minimised. Typically 20-30% fewer taps than a windowed sinc for the same spec. Iterative and numerical, which is why you call <code>scipy.signal.remez</code> rather than doing it by hand.`,
  },
  {
    term: "bilinear transform",
    module: "m31",
    def: `Converts an analogue filter prototype to a digital one, folding the entire left half of the s-plane inside the unit circle \u2014 so a stable analogue design stays stable. It warps frequencies, negligibly near DC and severely near <code>fs/2</code>, which is what prewarping compensates for.`,
  },
  {
    term: "cascaded biquads (SOS)",
    module: "m31",
    def: `Factoring a high-order IIR into second-order sections. In direct form every pole depends on every coefficient, so quantisation sensitivity compounds with order; in biquads each section's poles depend only on its own two coefficients. Same arithmetic, arranged so being slightly wrong is survivable.`,
  },
  {
    term: "spectral leakage",
    module: "m30",
    def: `The DFT can only assume its <code>N</code> samples are one period of something periodic. If the signal doesn't complete a whole number of cycles the block's ends don't match, and the transform of a discontinuity has energy everywhere. Survives infinite precision \u2014 it is a wrong question, not a rounding error.`,
  },
  {
    term: "window function",
    module: "m30",
    def: `A taper applied to a block before transforming, so its ends reach zero and there is no discontinuity to smear. One multiply per sample. Every window trades peak sidelobe against main-lobe width, and none wins both.`,
  },
  {
    term: "coherent gain",
    module: "m30",
    def: `The mean of a window's coefficients \u2014 what it does to a tone's amplitude. Hann's is 0.5, so a windowed sine reads half its true height and you divide by 0.5 to recover it. Forgetting this is the most common windowing mistake, and it looks like a units error rather than a bug.`,
  },
  {
    term: "scalloping loss",
    module: "m30",
    def: `How much a tone loses by sitting exactly between two bins: 3.9 dB for a rectangular window (a tone can read 36% low purely from where it landed), 0.01 dB for a flat-top. The entire reason instruments measuring amplitude use a flat-top and nothing else.`,
  },
  {
    term: "ENBW",
    module: "m30",
    def: `Equivalent noise bandwidth: how many bins' worth of noise each bin collects. What you divide by when converting a spectrum to a noise density, and why a noise measurement and a tone measurement need different corrections from the same data.`,
  },
  {
    term: "block floating point",
    module: "m30",
    def: `Keeping an FFT's datapath a fixed width but shifting only when a stage actually needs it, recording the shift count as one exponent shared by the whole block. Uniform hardware with close to full-growth precision \u2014 and the exponent must reach everything downstream, or the magnitudes are meaningless.`,
  },
  {
    term: "restoring division",
    module: "m25",
    def: `Binary long division in hardware: shift, compare, conditionally subtract, one quotient bit per step. There is no combinational divider because the second quotient bit depends on what the first one caused you to subtract.`,
  },
  {
    term: "start / busy / done",
    module: "m25",
    def: `The interface shape any operation takes when it needs more than one clock. <code>done</code> is a one-cycle strobe, never a level — leave it high and everything downstream counts one answer as several.`,
  },
  {
    term: "LUT (look-up table)",
    module: "m26",
    def: `A small truth table held in configuration memory — a 4-input LUT is 16 bits that can implement any function of those 4 inputs. "The FPGA implements your logic" means it loads INIT values into these, which is why a complicated expression costs no more than a simple one until it needs more inputs.`,
  },
  {
    term: "carry chain",
    module: "m26",
    def: `Dedicated silicon connecting adjacent logic cells vertically, bypassing general routing. It is why an adder is fast and why a wide comparison is cheap — and why the tool cares which column your adder lands in.`,
  },
  {
    term: "clock region",
    module: "m26",
    def: `A rectangular area of the device served by its own set of clock buffers. Clocks are cheap within a region and cost a global resource to cross one, which is a placement constraint hiding inside what looks like a purely logical decision.`,
  },
  {
    term: "synthesis vs implementation",
    module: "m27",
    def: `Synthesis decides WHAT logic you need (LUTs, flip-flops, DSPs) from your RTL. Implementation decides WHERE each piece goes and how it is wired — which is where delay is actually determined, and why post-synthesis timing estimates are guesses.`,
  },
  {
    term: "constraints file (XDC)",
    module: "m27",
    def: `The non-VHDL file that tells the tools what your clocks are, which pins things go to, and which paths not to analyse. Nothing in VHDL expresses a frequency, so without <code>create_clock</code> timing analysis has no paths to check — and reports no violations, which reads exactly like success.`,
  },
  {
    term: "slack (WNS)",
    module: "m27",
    def: `Required time minus arrival time on a path: positive is margin, negative is a timing failure. WNS is the worst of them across the whole design. Computed by adding up delays — timing analysis never simulates anything.`,
  },
  {
    term: "setup vs hold",
    module: "m27",
    def: `Setup asks whether data arrived early enough before the edge; hold asks whether it stayed stable long enough after it. Slowing the clock fixes setup and does nothing for hold, because hold is independent of clock period entirely.`,
  },
  {
    term: "clock enable",
    module: "m27",
    def: `A strobe that is high one cycle in N, gating a register that runs on the ONE system clock — the correct way to make something happen slowly. A clock divided in fabric simulates identically and is not a clock: no dedicated network, real skew, and a new clock domain per destination.`,
  },
  {
    term: "set_clock_groups -asynchronous",
    module: "m27",
    def: `The constraint that tells the tools two clocks are unrelated, so paths between them are neither analysed nor "fixed". Module 11's synchroniser is correct RTL and still fails on hardware without it — a bug that lives entirely in a file containing no VHDL.`,
  },
];

export const GLOSSARY: GlossaryEntry[] = RAW.map((e) => GlossaryEntry.parse(e));

/** Case-insensitive search over term and definition text. */
export function searchGlossary(query: string): GlossaryEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return GLOSSARY;
  const plain = (s: string) => s.replace(/<[^>]+>/g, " ").toLowerCase();
  return GLOSSARY.filter(
    (e) => e.term.toLowerCase().includes(q) || plain(e.def).includes(q),
  );
}
