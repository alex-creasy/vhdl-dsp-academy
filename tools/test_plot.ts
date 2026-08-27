/* ============================================================
   test_plot.ts — the plot arithmetic.

       node --experimental-strip-types tools/test_plot.ts

   These assertions exist because of specific bugs that shipped. Each
   group names the one it guards. A test that can't fail on the original
   defect isn't worth writing, so where possible the assertion is
   against a number worked out by hand rather than against whatever the
   code currently returns.
   ============================================================ */

import {
  extentOf, buildPath, errorSeries, errorPeak, verdictOf, headroomPercent,
} from "../src/lib/plot.ts";

let fails = 0;
function chk(name: string, got: unknown, want: unknown, tol?: number) {
  const ok =
    tol !== undefined && typeof got === "number" && typeof want === "number"
      ? Math.abs(got - want) <= tol
      : JSON.stringify(got) === JSON.stringify(want);
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`}`);
  if (!ok) fails++;
}

/* ---------------------------------------------------------------- extent */

// The flat-plot bug: 0..6 in a 14-bit bus. The extent must follow the
// DATA. If it ever tracks the format again, this range explodes.
const e1 = extentOf([1, 2, 1, 0, 0, 3, 6, 3], [1, 2, 1, 0, 0, 3, 6, 3]);
chk("extent follows the data, not the format", [e1.lo, e1.hi], [0, 6]);
chk("headroom above", e1.top, 6.6, 1e-9);
chk("headroom below", e1.bottom, -0.6, 1e-9);
chk("plotted span is non-trivial", e1.top - e1.bottom > 6, true);

chk("zero is always included", extentOf([5, 6, 7], [5, 6, 7]).lo, 0);
chk("negative data extends downward", extentOf([-4, 2], [-4, 2]).lo, -4);

// A constant series has zero span. Dividing by it produced NaN
// coordinates and an invisible trace.
const flat = extentOf([3, 3, 3], [3, 3, 3]);
chk("a constant series still has a finite range", flat.top > flat.bottom, true);
chk("...and no NaN", Number.isFinite(flat.top) && Number.isFinite(flat.bottom), true);

const allZero = extentOf([0, 0], [0, 0]);
chk("an all-zero series doesn't collapse", allZero.top > allZero.bottom, true);

chk("unknown samples don't drag the range to zero",
  extentOf([null, null, 5], [5, 5, 5]).hi, 5);

chk("both traces are covered, not just one",
  extentOf([1, 2], [0, 99]).hi, 99);

/* ------------------------------------------------------------------ path */

const x = (i: number) => i * 10;
const y = (v: number) => 100 - v;

chk("a simple path", buildPath([0, 1, 2], x, y), "M0,100 L10,99 L20,98");

// x/z is an ABSENCE of data. Drawing through it would render invented
// values as if they'd been measured.
//
// These two expectations read "M30,97" and "M14,98" for a while, which
// no input to `x = i * 10` can produce. The module renumbering rewrote
// them: its regex was looking for module numbers and found a bare 20
// and a bare 10 inside an SVG path string. A rename pass that edits
// prose has no way to tell a cross-reference from a coordinate, so
// anywhere it touches code, the tests have to be run afterwards.
chk("unknown samples lift the pen",
  buildPath([1, null, 3], x, y), "M0,99 M20,97");
chk("a leading unknown doesn't start the path",
  buildPath([null, 2], x, y), "M10,98");
chk("an all-unknown series draws nothing", buildPath([null, null], x, y), "");
chk("an empty series draws nothing", buildPath([], x, y), "");
chk("a single point still emits a move", buildPath([4], x, y), "M0,96");

/* ----------------------------------------------------------------- error */

chk("error is measured minus reference",
  errorSeries([5, 4, 3], [1, 2, 3]), [4, 2, 0]);
chk("unknown measurement gives unknown error",
  errorSeries([5, null], [1, 1]), [4, null]);
chk("a missing reference gives unknown error",
  errorSeries([5, 5], [1]), [4, null]);

chk("peak is the largest magnitude", errorPeak([1, -4, 2], 0.5), 4);
chk("peak is floored at one LSB so zero error isn't magnified",
  errorPeak([0, 0, 0], 0.25), 0.25);
chk("nulls are ignored in the peak", errorPeak([null, 2], 0.5), 2);
chk("an all-null error series still yields a usable scale",
  errorPeak([null, null], 0.5), 0.5);

/* --------------------------------------------------------------- verdict */

chk("no error over real samples is an exact match", verdictOf(11, 0), "exact");
chk("any error is approximate", verdictOf(11, 0.25), "approx");

// The important one. An empty comparison reports maxAbs 0, which by
// number alone is indistinguishable from a perfect match -- so a
// mistyped signal name or a valid strobe that never fires would have
// announced SUCCESS.
chk("zero samples is not a match", verdictOf(0, 0), "empty");
chk("zero samples stays empty even with a stale maxAbs",
  verdictOf(0, 3), "empty");

/* -------------------------------------------------------------- headroom */

chk("headroom as a percentage of format range", headroomPercent(6, 8191), 0.073, 0.001);
chk("full scale is 100%", headroomPercent(8191, 8191), 100, 1e-9);
chk("a zero format range doesn't divide by zero", headroomPercent(5, 0), 0);

console.log(`\n${fails} failure(s).`);
process.exit(fails ? 1 : 0);
