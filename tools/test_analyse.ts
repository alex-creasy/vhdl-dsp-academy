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
import { fir } from "../src/lib/reference.ts";
import {
  clockEdges, sampleAt, compare, estimateLatency, likelyClock,
} from "../src/lib/analyse.ts";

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
   A fixture shaped like Module 7's FIR run: a 10 ns clock, an impulse of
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
