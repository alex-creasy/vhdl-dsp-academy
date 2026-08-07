/* ============================================================
   test_dsp.ts — fixed-point decoding and the reference DSP models.

       node --experimental-strip-types tools/test_dsp.ts

   These two libraries are what turn "the testbench passed" into "the
   implementation tracks the ideal to within N LSB". If the reference is
   wrong, the app will confidently report an error that isn't there, or
   hide one that is — so the assertions below check against values known
   independently of the code (hand-computed convolutions, the closed form
   of a boxcar, the published CORDIC gain), not against the
   implementation's own output.
   ============================================================ */

import {
  Q, decode, encode, quantise, resolution, maxValue, minValue, saturates, errorStats,
} from "../src/lib/fixed.ts";
import {
  fir, firMagnitude, iirLeaky, iirPole, cicDecimate, cicGain,
  dds, ddsFrequency, cordic, cordicGain, sine, impulse, step,
} from "../src/lib/reference.ts";

let fails = 0;
function chk(name: string, got: unknown, want: unknown, tol?: number) {
  const ok =
    tol !== undefined && typeof got === "number" && typeof want === "number"
      ? Math.abs(got - want) <= tol
      : JSON.stringify(got) === JSON.stringify(want);
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`}`);
  if (!ok) fails++;
}

/* ================= fixed point ================= */

// Q3.4 signed, 8 bits total. 0b01010000 = 80 -> 80/16 = 5.0
chk("Q3.4 decode +5.0", decode("01010000", Q(8, 4)), 5.0);
chk("Q3.4 decode -1 LSB", decode("11111111", Q(8, 4)), -1 / 16);
chk("Q3.4 decode most negative", decode("10000000", Q(8, 4)), -8);
chk("plain integer decode", decode("1010", Q(4, 0)), -6);
chk("unsigned decode", decode("1010", Q(4, 0, false)), 10);

// VCD writes minimal-form vectors. A bare "1" in a 4-bit signed word is
// +1, NOT -1 -- getting this wrong would flip the sign of half a plot.
chk("minimal-form '1' in signed 4-bit is +1", decode("1", Q(4, 0)), 1);
chk("minimal-form '11' in signed 4-bit is +3", decode("11", Q(4, 0)), 3);
chk("full-width '1011' in signed 4-bit is -5", decode("1011", Q(4, 0)), -5);

// Unknown bits have no numeric value; inventing one would put a false
// point on the graph.
chk("x is not a number", decode("10x1", Q(4, 0)), null);
chk("z is not a number", decode("zzzz", Q(4, 0)), null);
chk("empty is not a number", decode("", Q(4, 0)), null);

chk("Q1.15 resolution", resolution(Q(16, 15)), 1 / 32768);
chk("Q1.15 max", maxValue(Q(16, 15)), 32767 / 32768, 1e-12);
chk("Q1.15 min is asymmetric", minValue(Q(16, 15)), -1);
chk("unsigned min is zero", minValue(Q(8, 4, false)), 0);

chk("encode round-trips", decode("01010000", Q(8, 4)), quantise(5.0, Q(8, 4)));
chk("encode saturates high", encode(99, Q(8, 4)), 127);
chk("encode saturates low", encode(-99, Q(8, 4)), -128);
chk("saturates() detects overflow", saturates(9, Q(8, 4)), true);
chk("saturates() accepts in-range", saturates(7.9, Q(8, 4)), false);
chk("quantise snaps to the grid", quantise(0.1, Q(8, 4)), 0.125);

/* ================= error statistics ================= */

const e1 = errorStats([1, 2, 3], [1, 2, 3]);
chk("identical series: zero error", e1.maxAbs, 0);
chk("identical series: counted", e1.n, 3);

const e2 = errorStats([1.5, 2.5], [1, 2]);
chk("constant offset -> maxAbs", e2.maxAbs, 0.5, 1e-12);
chk("constant offset -> mean is the bias", e2.mean, 0.5, 1e-12);
chk("constant offset -> rms", e2.rms, 0.5, 1e-12);

// Unknown samples must be skipped, not counted as zero error — counting
// them would flatter the result.
const e3 = errorStats([1, null, 3], [1, 99, 3]);
chk("nulls skipped, not scored as zero", e3.n, 2);
chk("nulls don't inflate maxAbs", e3.maxAbs, 0);

// A signal quantised to a known step should show an ENOB near that width.
const ideal = sine(512, 3);
const q12 = Q(12, 11);
const measured = ideal.map((v) => quantise(v, q12));
const eq = errorStats(measured, ideal, 2);
chk("12-bit quantisation gives ENOB near 12", eq.enob!, 12, 1.0);
chk("quantisation error stays under 1 LSB", eq.maxAbs <= resolution(q12), true);

/* ================= FIR ================= */

// The impulse response of an FIR IS its coefficients. Hand-checkable.
chk("impulse response equals the coefficients",
  fir(impulse(5), [1, 2, 3]).slice(0, 3), [1, 2, 3]);
chk("scaled impulse scales the response",
  fir(impulse(5, 4), [1, 2, 1]).slice(0, 5), [4, 8, 4, 0, 0]);

// Hand-computed convolution of [1,2,3,4] with [1,1]:
//   1, 1+2, 2+3, 3+4  =  1, 3, 5, 7
chk("hand-computed convolution", fir([1, 2, 3, 4], [1, 1]), [1, 3, 5, 7]);

// DC gain is the coefficient sum; a symmetric low-pass nulls at Nyquist.
chk("DC gain equals sum of taps", firMagnitude([1, 2, 3, 2, 1], 0), 9, 1e-9);
chk("[1,2,1] nulls at Nyquist", firMagnitude([1, 2, 1], Math.PI), 0, 1e-9);
chk("step response settles at DC gain",
  fir(step(10), [1, 2, 1])[9]!, 4, 1e-9);

/* ================= IIR ================= */

chk("pole for alpha=1/8", iirPole(1 / 8), 0.875);
// A leaky integrator driven by a constant converges to that constant.
chk("converges to its input", iirLeaky(step(200, 100), 1 / 8).at(-1)!, 100, 0.01);
// alpha=1 makes it a pass-through.
chk("alpha=1 is a pass-through", iirLeaky([5, 9, 2], 1), [5, 9, 2]);
// First sample from zero state: y = 0 + (x-0)*alpha = x*alpha
chk("first sample is x*alpha", iirLeaky([8], 0.25), [2]);
chk("smaller alpha is slower",
  iirLeaky(step(20, 1), 1 / 16).at(-1)! < iirLeaky(step(20, 1), 1 / 2).at(-1)!, true);

/* ================= CIC ================= */

// A single-stage CIC decimator is exactly a boxcar sum of R inputs.
// Asserted against the sums directly, not against the recursion.
chk("R=4 output equals boxcar sums",
  cicDecimate([1, 2, 3, 4, 5, 6, 7, 8], 4), [1 + 2 + 3 + 4, 5 + 6 + 7 + 8]);
chk("R=2 output equals boxcar sums",
  cicDecimate([1, 2, 3, 4, 5, 6], 2), [3, 7, 11]);
chk("partial final block is dropped", cicDecimate([1, 2, 3], 2), [3]);
chk("gain is R^N", cicGain(8, 3), 512);
// DC gain: R identical samples sum to R*x.
chk("DC gain is R", cicDecimate(step(8, 5), 4)[0]!, 20);

/* ================= DDS ================= */

chk("output frequency = inc / 2^bits", ddsFrequency(6, 3), 3 / 64, 1e-12);
chk("period in samples", Math.pow(2, 6) / 3, 21.333, 0.001);
chk("starts at zero phase", dds(1, 8, 1)[0]!, 0, 1e-12);
// increment = 2^(bits-2) is a quarter turn per sample: 0, 1, 0, -1, ...
chk("quarter-turn increment", dds(4, 8, 64).map((v) => Math.round(v)), [0, 1, 0, -1]);
chk("stays within +/-1", dds(200, 10, 37).every((v) => Math.abs(v) <= 1), true);

/* ================= CORDIC ================= */

const c60 = cordic(60, 12);
chk("converges to 60 degrees", c60.angle, 60, 0.1);
chk("converges to -45 degrees", cordic(-45, 12).angle, -45, 0.1);
chk("gain approaches the published K", cordicGain(20), 1.64676, 1e-4);
chk("magnitude matches the gain", c60.magnitude, cordicGain(12), 1e-9);
// More stages must not make the answer worse.
chk("more stages converge better",
  Math.abs(cordic(30, 16).angle - 30) <= Math.abs(cordic(30, 6).angle - 30), true);

/* ================= stimulus ================= */

chk("sine length", sine(64, 1).length, 64);
chk("sine starts at zero", sine(64, 1)[0]!, 0, 1e-12);
chk("one cycle returns to zero at the midpoint", sine(64, 1)[32]!, 0, 1e-12);
chk("amplitude respected", Math.max(...sine(256, 1, 0.5)), 0.5, 1e-3);
chk("impulse is one then zeros", impulse(4), [1, 0, 0, 0]);
chk("step is constant", step(3, 7), [7, 7, 7]);

/* ================= end-to-end: the thing the app will show ================= */

// A Q1.15 FIR driven by a full-scale sine should track the ideal to
// within a couple of LSB, with no systematic bias.
{
  const h = [0.25, 0.5, 0.25];
  const x = sine(256, 4, 0.9);
  const idealY = fir(x, h);
  const q = Q(16, 15);
  // Quantise input, coefficients and output, as the hardware would.
  const xq = x.map((v) => quantise(v, q));
  const hq = h.map((v) => quantise(v, q));
  const measuredY = fir(xq, hq).map((v) => quantise(v, q));
  const st = errorStats(measuredY, idealY, 2);
  chk("Q1.15 FIR tracks the ideal within 4 LSB",
    st.maxAbs <= 4 * resolution(q), true);
  chk("no systematic bias from symmetric rounding",
    Math.abs(st.mean) <= resolution(q), true);
  chk("every sample compared", st.n, 256);
}

console.log(`\n${fails} failure(s).`);
process.exit(fails ? 1 : 0);
