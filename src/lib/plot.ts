/* ============================================================
   plot.ts — the arithmetic behind the measured-vs-ideal plot.

   WHY THIS IS A SEPARATE FILE
   ---------------------------
   It used to live inside AnalysisPanel.tsx, which meant it could only
   be checked by looking at the screen. That is exactly where this
   project's most stubborn bugs have come from: code that runs, passes
   every test, and shows the wrong thing.

     - scaling a 0..6 signal to the full 14-bit format range, which
       rendered a correct impulse response as a flat line;
     - defaulting to Q0.13, which displayed 0..6 as 0.000..0.001;
     - an empty comparison reporting maxAbs 0, which reads as SUCCESS.

   None of those were catchable while the logic was tangled up in JSX.
   Here they are ordinary functions with ordinary assertions.

   No DOM, no Preact, no dependencies.
   ============================================================ */

/** Vertical range of a plot, with headroom. */
export interface Extent {
  /** Smallest and largest values present in the data. */
  lo: number;
  hi: number;
  /** The axis limits actually drawn, with headroom added. */
  bottom: number;
  top: number;
}

/**
 * Vertical extent covering both traces.
 *
 * Scaled to the DATA, not to the number format. A 14-bit bus carrying
 * values 0..6 has a format range of ±8192, and scaling to that drew a
 * correct impulse response as a flat line across zero. What a reader
 * needs to see is the shape of the signal that is actually there; how
 * much headroom remains is a separate question, reported in words.
 *
 * Zero is always included so the baseline is meaningful, and a constant
 * series still yields a finite range rather than dividing by zero.
 */
export function extentOf(
  measured: (number | null)[],
  reference: number[],
): Extent {
  const all: number[] = [0];
  measured.forEach((v) => {
    if (v !== null) all.push(v);
  });
  reference.forEach((v) => all.push(v));

  const hi = Math.max(...all);
  const lo = Math.min(...all);
  const span = hi - lo || 1; // constant series: an arbitrary but finite span
  return { lo, hi, bottom: lo - span * 0.1, top: hi + span * 0.1 };
}

/**
 * An SVG path through a series, lifting the pen wherever a sample is
 * unknown.
 *
 * x/z samples are gaps, not zeroes. Drawing a line through them would
 * invent data — the plot would show a clean trace dipping to zero, which
 * looks like a measurement rather than an absence of one.
 */
export function buildPath(
  values: (number | null)[],
  x: (i: number) => number,
  y: (v: number) => number,
): string {
  let d = "";
  let pen = false;
  values.forEach((v, i) => {
    if (v === null || v === undefined) {
      pen = false;
      return;
    }
    d += `${pen ? "L" : "M"}${x(i)},${y(v)} `;
    pen = true;
  });
  return d.trimEnd();
}

/** Sample-by-sample error, null where the measurement was unknown. */
export function errorSeries(
  measured: (number | null)[],
  reference: number[],
): (number | null)[] {
  return measured.map((m, i) => {
    const r = reference[i];
    return m === null || r === undefined ? null : m - r;
  });
}

/**
 * Symmetric peak for the error plot's axis.
 *
 * Floored at one LSB so that a zero-error trace draws a flat line on a
 * sensible scale instead of being magnified until quantisation noise
 * fills the frame.
 */
export function errorPeak(errs: (number | null)[], lsb: number): number {
  const mags = errs.filter((e): e is number => e !== null).map(Math.abs);
  return Math.max(...mags, lsb > 0 ? lsb : 1);
}

export type Verdict = "empty" | "exact" | "approx";

/**
 * What the panel should claim.
 *
 * `empty` exists because a comparison with no samples reports maxAbs 0,
 * which is indistinguishable from a perfect match by number alone. That
 * is the worst possible default: a misconfigured signal name or a valid
 * strobe that never fires would announce success. Zero samples is not
 * agreement, and this makes the distinction impossible to skip.
 */
export function verdictOf(n: number, maxAbs: number): Verdict {
  if (n === 0) return "empty";
  return maxAbs === 0 ? "exact" : "approx";
}

/**
 * Headroom: how much of the available number range the signal uses.
 * Reported alongside a data-scaled plot so "this fills the frame" is
 * never mistaken for "this fills the format".
 */
export function headroomPercent(peakAbs: number, formatMax: number): number {
  if (formatMax <= 0) return 0;
  return (peakAbs / formatMax) * 100;
}
