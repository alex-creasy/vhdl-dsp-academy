/* ============================================================
   test_analyse.ts — measured-vs-ideal comparison.

       node --experimental-strip-types tools/test_analyse.ts

   This is the layer that will tell you "your filter tracks the ideal to
   within 0.4 LSB". If it's wrong it will say that confidently about a
   broken design, or report error where there is none — so the fixture
   below is a hand-built VCD of a KNOWN filter response, and the
   assertions are against arithmetic worked out independently.
   ============================================================ */

import { parseVcd } from "../src/lib/vcd.ts";
import { Q } from "../src/lib/fixed.ts";
import { fir, cicDecimate, runningSum, iirLeaky } from "../src/lib/reference.ts";
import {
  clockEdges, sampleAt, compare, estimateLatency, latencyHint, likelyClock,
} from "../src/lib/analyse.ts";
import { errorSeries } from "../src/lib/plot.ts";

let fails = 0;
function chk(name: string, got: unknown, want: unknown, tol?: number) {
  const ok =
    tol !== undefined && typeof got === "number" && typeof want === "number"
      ? Math.abs(got - want) <= tol
      : JSON.stringify(got) === JSON.stringify(want);
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`}`);
  if (!ok) fails++;
}

/* ---------------------------------------------------------------------
   A fixture shaped like Module 11's FIR run: a 10 ns clock, an impulse of
   1 then an impulse of 3, and the h=[1,2,1] response the hardware really
   produced (taken from an actual xsim transcript).
   --------------------------------------------------------------------- */

const X = [1, 0, 0, 0, 0, 3, 0, 0, 0, 0];
const Y = [1, 2, 1, 0, 0, 3, 6, 3, 0, 0];   // = fir(X, [1,2,1])

function bits(v: number, w: number) {
  const n = v < 0 ? (1 << w) + v : v;
  return n.toString(2).padStart(w, "0");
}

let vcdText = `$timescale 1ps $end
$scope module tb $end
$var wire 1 ! clk $end
$var wire 8 " x_in [7:0] $end
$var wire 14 # y_out [13:0] $end
$upscope $end
$enddefinitions $end
#0
0!
b00000000 "
b00000000000000 #
`;
// Initial values at #0 matter: a rising edge is a 0->1 TRANSITION, so
// without a prior 0 the first `1!` isn't an edge at all. Real simulators
// always dump initial state; omitting it here cost the first sample.
//
// clk rises at 5, 15, 25 ... ns. x applied just before each edge, y one
// ns after — the same shape the real testbench produces.
for (let i = 0; i < X.length; i++) {
  const rise = 5000 + i * 10000;
  vcdText += `#${rise - 1000}\nb${bits(X[i]!, 8)} "\n`;
  vcdText += `#${rise}\n1!\n`;
  vcdText += `#${rise + 1000}\nb${bits(Y[i]!, 14)} #\n`;
  vcdText += `#${rise + 5000}\n0!\n`;
}

const vcd = parseVcd(vcdText);
const clk = vcd.signals.find((s) => s.name === "clk")!;
const xin = vcd.signals.find((s) => s.name === "x_in")!;
const yout = vcd.signals.find((s) => s.name === "y_out")!;

chk("fixture parses cleanly", vcd.warnings, []);

/* ---------------------------------------------------------------- edges */

chk("one rising edge per sample", clockEdges(clk).length, 10);
chk("first edge at 5 ns", clockEdges(clk)[0], 5000);
chk("edges are 10 ns apart", clockEdges(clk)[1]! - clockEdges(clk)[0]!, 10000);
// The fixture drops the clock 5 ns after every rise, so there is one
// falling edge per rising edge.
chk("falling edges counted separately", clockEdges(clk, "falling").length, 10);
chk("falling edges are offset from rising",
  clockEdges(clk, "falling")[0]! - clockEdges(clk)[0]!, 5000);
chk("a signal that never toggles has no edges",
  clockEdges({ ...clk, changes: [[0, "1"]] }).length, 0);

/* -------------------------------------------------------------- sampling */

// Sampling ON the edge reads the OLD registered value — this is the
// mistake that makes a correct design look one sample late.
const onEdge = sampleAt(yout, clockEdges(clk), Q(14, 0), 0);
const afterEdge = sampleAt(yout, clockEdges(clk), Q(14, 0), 1000);
chk("skew=0 lags by one sample", onEdge[1], Y[0]);
chk("skew past the edge reads this cycle", afterEdge[1], Y[1]);
chk("full sampled output matches the hardware", afterEdge, Y);
chk("stimulus samples correctly", sampleAt(xin, clockEdges(clk), Q(8, 0), 1000), X);

/* -------------------------------------------------------------- compare */

const c = compare({
  clock: clk, input: xin, output: yout,
  inputFormat: Q(8, 0), outputFormat: Q(14, 0),
  model: (x) => fir(x, [1, 2, 1]),
  skew: 1000,
});

chk("one sample per edge", c.times.length, 10);
chk("measured is the hardware output", c.measured, Y);
chk("reference matches the model", c.reference, fir(X, [1, 2, 1]));
chk("a correct design shows zero error", c.error.maxAbs, 0);
chk("zero rms", c.error.rms, 0);
chk("no bias", c.error.mean, 0);
chk("all samples compared", c.error.n, 10);
chk("no warnings on a clean comparison", c.warnings, []);

/* ---- a WRONG design must show error, in proportion to the mistake ---- */

const wrong = compare({
  clock: clk, input: xin, output: yout,
  inputFormat: Q(8, 0), outputFormat: Q(14, 0),
  model: (x) => fir(x, [1, 3, 1]),        // middle tap wrong
  skew: 1000,
});
chk("wrong coefficients produce error", wrong.error.maxAbs > 0, true);
// h[1] differs by 1, so the impulse of 3 mismatches by 3.
chk("error magnitude is explainable", wrong.error.maxAbs, 3);

/* --------------------------------------------- real testbench timing ----
   The fixture above drives stimulus BEFORE the edge. A real VHDL
   testbench usually doesn't: the common shape is

       x_in <= inputs(i);
       wait until rising_edge(clk); wait for 1 ns;   -- check y here
                                                     -- loop: next x_in
                                                     -- lands at edge+1ns

   so the next input appears at exactly the instant we sample the output.
   Sampling the INPUT there too reads the next cycle's value, computes
   the reference from stimulus shifted one early, and reports a correct
   design as one sample late. Module 11 did precisely this: max error
   3.00, rms 1.95, on a design that passed all ten of its own checks.
   ------------------------------------------------------------------- */

let tbText = `$timescale 1ps $end
$scope module tb $end
$var wire 1 ! clk $end
$var wire 8 " x_in [7:0] $end
$var wire 14 # y_out [13:0] $end
$upscope $end
$enddefinitions $end
#0
0!
b${bits(X[0]!, 8)} "
b00000000000000 #
`;
for (let i = 0; i < X.length; i++) {
  const rise = 5000 + i * 10000;
  tbText += `#${rise}\n1!\n`;
  // y settles at the edge (zero-delay registered assignment, as real
  // simulators dump it); the NEXT x arrives 1 ns later.
  tbText += `b${bits(Y[i]!, 14)} #\n`;
  if (i + 1 < X.length) tbText += `#${rise + 1000}\nb${bits(X[i + 1]!, 8)} "\n`;
  tbText += `#${rise + 5000}\n0!\n`;
}

const tb = parseVcd(tbText);
const tbClk = tb.signals.find((s) => s.name === "clk")!;
const tbX = tb.signals.find((s) => s.name === "x_in")!;
const tbY = tb.signals.find((s) => s.name === "y_out")!;

const tbOpts = {
  clock: tbClk, input: tbX, output: tbY,
  inputFormat: Q(8, 0), outputFormat: Q(14, 0),
  model: (x: number[]) => fir(x, [1, 2, 1]),
  skew: 1000,
};

const good = compare(tbOpts);
chk("input read at the edge, not at output-skew", good.stimulus, X);
chk("output still read after the edge", good.measured, Y);
chk("correct design scores zero against a real testbench", good.error.maxAbs, 0);

// The regression itself: sampling the input at the output's offset.
const bad = compare({ ...tbOpts, inputSkew: 1000 });
chk("sampling input late loses the first sample", bad.stimulus[0], X[1]);
chk("...and manufactures error on a correct design", bad.error.maxAbs > 0, true);
chk("...which looks exactly like one sample of latency",
  estimateLatency(bad.measured, bad.reference).lag, 1);

/* ------------------------------------------------------------------ enob */

// A full scale of 1.0 was once the default. A signal swinging 0..6 then
// scored "ENOB -2.8 bits" -- confident, precise and meaningless.
chk("no ENOB when full scale wasn't stated", good.error.enob, null);
const scaled = compare({ ...tbOpts, inputSkew: 1000, fullScale: 8191 });
chk("ENOB reported when full scale is known", typeof scaled.error.enob, "number");
chk("and it is a plausible figure for 14 bits",
  scaled.error.enob! > 8 && scaled.error.enob! < 14, true);

/* ------------------------------------------- reset and valid gating ----
   A fixture shaped exactly like Module 13's CIC coursework: a reset held
   over the first edge, inputs 1..8, R=4, and a valid_out strobe that
   rises only on the 4th and 8th input. The testbench checks y=10 then
   y=26 -- the two boxcar sums.

   Both gates are load-bearing here, and each fails in its own way:
     - without reset, the leading zero shifts every window, giving 6
       and 22 instead of 10 and 26;
     - without valid, the comparison reads all eight edges, three
       quarters of which hold stale data between outputs.
   ------------------------------------------------------------------- */

const CIC_IN = [1, 2, 3, 4, 5, 6, 7, 8];
const CIC_OUT = [0, 0, 0, 10, 10, 10, 10, 26];   // held between strobes
const CIC_VLD = [0, 0, 0, 1, 0, 0, 0, 1];

let cicText = `$timescale 1ps $end
$scope module tb $end
$var wire 1 ! clk $end
$var wire 1 % reset $end
$var wire 1 & valid_out $end
$var wire 8 " x_in [7:0] $end
$var wire 16 # y_out [15:0] $end
$upscope $end
$enddefinitions $end
#0
0!
1%
0&
b00000000 "
b0000000000000000 #
`;
// Edge 0 is the reset edge: x is still 0 and the design is held.
cicText += `#5000\n1!\n#6000\n0%\nb${bits(CIC_IN[0]!, 8)} "\n#10000\n0!\n`;
for (let i = 0; i < CIC_IN.length; i++) {
  const rise = 15000 + i * 10000;
  cicText += `#${rise}\n1!\n`;
  cicText += `b${bits(CIC_OUT[i]!, 16)} #\n${CIC_VLD[i] ? "1" : "0"}&\n`;
  if (i + 1 < CIC_IN.length) {
    cicText += `#${rise + 1000}\nb${bits(CIC_IN[i + 1]!, 8)} "\n`;
  }
  cicText += `#${rise + 5000}\n0!\n`;
}

const cic = parseVcd(cicText);
const cs = (n: string) => cic.signals.find((x) => x.name === n)!;
const cicBase = {
  clock: cs("clk"), input: cs("x_in"), output: cs("y_out"),
  inputFormat: Q(8, 0), outputFormat: Q(16, 0),
  model: (x: number[]) => cicDecimate(x, 4),
  skew: 1000,
};

const cicGood = compare({
  ...cicBase,
  reset: { signal: cs("reset") },
  outputValid: { signal: cs("valid_out") },
});
chk("reset edge excluded from the stimulus", cicGood.stimulus.slice(0, 8), CIC_IN);
chk("output read only on valid", cicGood.measured, [10, 26]);
chk("reference is the two boxcar sums", cicGood.reference.slice(0, 2), [10, 26]);
chk("gated comparison is exact", cicGood.error.maxAbs, 0);
chk("reset skip is reported, not silent",
  cicGood.warnings.some((w) => /reset/.test(w)), true);

// Each gate removed on its own, to show it was doing something.
const noReset = compare({ ...cicBase, outputValid: { signal: cs("valid_out") } });
chk("without reset the windows shift", noReset.reference.slice(0, 2), [6, 22]);
chk("...and a correct design shows error", noReset.error.maxAbs > 0, true);

const noValid = compare({ ...cicBase, reset: { signal: cs("reset") } });
chk("without valid, stale samples are compared", noValid.measured.slice(0, 4), [0, 0, 0, 10]);
chk("...which manufactures error too", noValid.error.maxAbs > 0, true);

// Pointing `valid` at a signal that is low on every edge yields no
// samples at all. That must announce itself: a silent empty comparison
// would render as a blank plot and a maxAbs of 0, i.e. as SUCCESS.
const neverValid = compare({ ...cicBase, outputValid: { signal: cs("reset") } });
chk("a valid that never fires is warned about", 
  neverValid.warnings.some((w) => /never asserted/.test(w)), true);
chk("...and compares nothing rather than claiming a match",
  neverValid.error.n, 0);

/* ------------------------------------------------------- running sum */

chk("runningSum accumulates", runningSum([1, 2, 3, 4]), [1, 3, 6, 10]);
chk("runningSum of an empty series", runningSum([]), []);
chk("runningSum handles negatives", runningSum([5, -2, -4]), [5, 3, -1]);

/* --------------------------------------- the claims M12's captions make ----
   The captions assert specific numbers -- "every sample is LOW", "they
   separate by a full 32". Content that teaches a wrong number is worse
   than no content, so the claims are checked here rather than trusted.
   Fixtures mirror each testbench's timing: reset over edge 0, stimulus
   applied 1 ns after the edge, output settling on the edge.
   ------------------------------------------------------------------- */

function resetFixture(
  xs: number[], ys: number[], xw: number, yw: number,
): ReturnType<typeof parseVcd> {
  let t = `$timescale 1ps $end
$scope module tb $end
$var wire 1 ! clk $end
$var wire 1 % reset $end
$var wire ${xw} " x_in $end
$var wire ${yw} # y_out $end
$upscope $end
$enddefinitions $end
#0
0!
1%
b${bits(0, xw)} "
b${bits(0, yw)} #
`;
  // Edge 0 under reset; stimulus arrives 1 ns later, as the testbenches do.
  t += `#5000\n1!\n#6000\n0%\nb${bits(xs[0]!, xw)} "\n#10000\n0!\n`;
  for (let i = 0; i < xs.length; i++) {
    const rise = 15000 + i * 10000;
    t += `#${rise}\n1!\nb${bits(ys[i]!, yw)} #\n`;
    if (i + 1 < xs.length) t += `#${rise + 1000}\nb${bits(xs[i + 1]!, xw)} "\n`;
    t += `#${rise + 5000}\n0!\n`;
  }
  return parseVcd(t);
}

// --- ex1: leaky integrator, SHIFT=2, step of 100 ---
const leaky = resetFixture([100, 100, 100, 100, 100], [25, 43, 57, 67, 75], 8, 9);
const lg = (n: string) => leaky.signals.find((x) => x.name === n)!;
const lc = compare({
  clock: lg("clk"), input: lg("x_in"), output: lg("y_out"),
  inputFormat: Q(8, 0), outputFormat: Q(9, 0),
  model: (x) => iirLeaky(x, 0.25),
  skew: 1000, reset: { signal: lg("reset") },
});
chk("leaky: measured is what the testbench checks", lc.measured, [25, 43, 57, 67, 75]);
chk("leaky: ideal is the exponential approach",
  lc.reference.map((v) => Number(v.toFixed(4))),
  [25, 43.75, 57.8125, 68.3594, 76.2695]);
chk("leaky: the design does NOT match the ideal", lc.error.maxAbs > 0, true);
// The caption claims every sample is low and the bias is negative.
chk("leaky: no sample is ever HIGH (truncation only loses)",
  lc.measured.every((m, i) => m! <= lc.reference[i]!), true);
chk("leaky: the bias is negative, not noise", lc.error.mean < 0, true);
chk("leaky: error stays inside a couple of LSB", lc.error.maxAbs < 2, true);

// --- ex2: unbounded accumulator in a 5-bit register ---
const acc = resetFixture([5, 5, 5, 5, 5], [5, 10, 15, -12, -7], 5, 5);
const ag = (n: string) => acc.signals.find((x) => x.name === n)!;
const ac = compare({
  clock: ag("clk"), input: ag("x_in"), output: ag("y_out"),
  inputFormat: Q(5, 0), outputFormat: Q(5, 0),
  model: runningSum, skew: 1000, reset: { signal: ag("reset") },
});
chk("accumulator: ideal climbs without bound", ac.reference, [5, 10, 15, 20, 25]);
chk("accumulator: hardware wraps instead", ac.measured, [5, 10, 15, -12, -7]);
chk("accumulator: tracks perfectly until it overflows",
  ac.measured.slice(0, 3), ac.reference.slice(0, 3));
// The caption claims the gap is exactly 32 -- the full 5-bit number space.
chk("accumulator: the gap is exactly 2^5", ac.error.maxAbs, 32);
chk("accumulator: and it never recovers",
  errorSeries(ac.measured, ac.reference).slice(3), [-32, -32]);

/* ---------------------------------------------------------------- latency */

// A design one cycle late should be detected, not scored as broken.
const late = [0, ...Y].slice(0, Y.length);
chk("latency of 1 detected", estimateLatency(late, fir(X, [1, 2, 1])).lag, 1);
chk("no latency on an aligned pair",
  estimateLatency(Y, fir(X, [1, 2, 1])).lag, 0);
chk("latency shift removes the error",
  estimateLatency(late, fir(X, [1, 2, 1])).rms, 0);

const shifted = compare({
  clock: clk, input: xin, output: yout,
  inputFormat: Q(8, 0), outputFormat: Q(14, 0),
  model: (x) => fir(x, [1, 2, 1]),
  skew: 1000,
  latency: 2,
});
chk("declaring a latency that isn't there creates error",
  shifted.error.maxAbs > 0, true);

// A growing signal must not be "explained" by a lag that shifts the
// reference off the end. Module 12's accumulator produced exactly this:
// measured 5,10,15,-12,-7 against an ideal climbing to 30, and the old
// zero-padding estimator reported latency 6 with a lower rms than the
// truthful lag of 0 -- because at lag 6 it was comparing against nothing.
const divergent = [5, 10, 15, -12, -7, -7];
const climbing = runningSum([5, 5, 5, 5, 5, 5]);
// Some shift always scores lower for a diverging design -- sliding the
// traces changes which large errors line up. That is arithmetic, not a
// pipeline stage, so the HINT must stay silent even though the estimate
// itself finds a minimum.
const divergentRms = Math.sqrt(
  divergent.reduce((a, m, i) => a + (m - climbing[i]!) ** 2, 0) / divergent.length);
chk("a diverging design gets no latency explanation",
  latencyHint(divergent, climbing, 0, divergentRms), null);
chk("...even though a lower-scoring shift exists",
  estimateLatency(divergent, climbing).rms < divergentRms, true);
chk("...and lag never exceeds half the samples",
  estimateLatency([1, 2, 3, 4], [0, 0, 0, 0], 8).lag <= 2, true);
// Genuine latency must still be found, so the guard can't just disable it.
chk("real latency is still detected within the overlap",
  estimateLatency([0, 1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 6]).lag, 1);
// A genuine lag collapses the error to nothing, so it IS reported.
chk("a real one-sample lag is still explained",
  latencyHint([0, 1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 6], 0, 1)?.lag, 1);
chk("an already-exact comparison is never second-guessed",
  latencyHint([1, 2, 3], [1, 2, 3], 0, 0), null);
chk("...with zero error at that lag",
  estimateLatency([0, 1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 6]).rms, 0);

/* ------------------------------------------------------------ x/z inputs */

const withX = parseVcd(vcdText.replace('b00000001 "', "bxxxxxxxx \""));
const cx = compare({
  clock: withX.signals.find((s) => s.name === "clk")!,
  input: withX.signals.find((s) => s.name === "x_in")!,
  output: withX.signals.find((s) => s.name === "y_out")!,
  inputFormat: Q(8, 0), outputFormat: Q(14, 0),
  model: (x) => fir(x, [1, 2, 1]),
  skew: 1000,
});
chk("unknown input is warned about, not silently zeroed",
  cx.warnings.some((w) => /x\/z/.test(w)), true);

/* ------------------------------------------------------------ clock guess */

chk("finds the clock by name", likelyClock(vcd)?.name, "clk");
const noName = { ...vcd, signals: vcd.signals.map((s) =>
  s.name === "clk" ? { ...s, name: "sysclk_i" } : s) };
chk("falls back to the busiest 1-bit signal", likelyClock(noName)?.name, "sysclk_i");

const noClock = compare({
  clock: { ...clk, changes: [[0, "0"]] },
  input: xin, output: yout,
  inputFormat: Q(8, 0), outputFormat: Q(14, 0),
  model: (x) => fir(x, [1, 2, 1]),
});
chk("a signal with no edges warns rather than throwing",
  noClock.warnings.some((w) => /edges/.test(w)), true);

console.log(`\n${fails} failure(s).`);
process.exit(fails ? 1 : 0);
