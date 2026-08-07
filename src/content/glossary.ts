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
    term: "FFT / DFT / butterfly",
    module: "m10",
    def: `The Fast Fourier Transform computes the exact same result as the direct Discrete Fourier Transform in O(N log N) instead of O(N&sup2;), built from simple 2-in/2-out 'butterfly' combine operations.`,
  },
  {
    term: "twiddle factor",
    module: "m10",
    def: `One of the complex e^(-j&middot;2&pi;&middot;k/N) constants an FFT butterfly multiplies by — the value Euler's formula reduces to a cos/sin pair.`,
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
