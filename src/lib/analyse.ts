/* ============================================================
   analyse.ts — measured hardware vs the ideal model.

   The whole point of this file is one comparison: take the samples the
   hardware actually produced, run the same input through a
   floating-point model of what it's approximating, and report the
   difference.

   THE KEY IDEA
   ------------
   The stimulus is READ FROM THE VCD, not hardcoded. The simulation
   recorded both the input and the output, so the reference runs on
   exactly the samples the hardware saw. A hardcoded copy of the
   stimulus would be a second source of truth, free to drift from the
   testbench -- the same mistake the code listings used to make.

   SAMPLING
   --------
   A VCD is event-based; a filter is sample-based. Bridging them means
   picking the moments that count, which for synchronous logic is the
   active clock edge. Sampling anywhere else reads combinational glitches
   as data.

   No dependencies, so the tests run on plain Node.
   ============================================================ */

// Explicit .ts extensions: these are RUNTIME imports, and this module is
// exercised directly by node in tools/test_analyse.ts, which won't resolve
// extensionless relative paths. Vite and tsc both accept them
// (allowImportingTsExtensions is on), so this costs nothing and keeps the
// comparison logic testable without a bundler.
import type { Vcd, VcdSignal } from "./vcd.ts";
import { valueAt } from "./vcd.ts";
import { decode, errorStats, type QFormat, type ErrorStats } from "./fixed.ts";

export type Edge = "rising" | "falling";

/** Times of every active clock edge in the trace. */
export function clockEdges(clk: VcdSignal, edge: Edge = "rising"): number[] {
  const want = edge === "rising" ? "1" : "0";
  const other = edge === "rising" ? "0" : "1";
  const out: number[] = [];
  let prev: string | undefined;
  for (const [t, v] of clk.changes) {
    if (v === want && prev === other) out.push(t);
    prev = v;
  }
  return out;
}

/**
 * Sample a signal at a list of times.
 *
 * `skew` shifts the sampling instant. Real testbenches check outputs a
 * moment AFTER the edge (`wait for 1 ns`), because at the edge itself
 * the registered value is still the old one -- sampling exactly on the
 * edge reads the previous cycle and makes a correct design look
 * one-sample late.
 */
export function sampleAt(
  sig: VcdSignal,
  times: number[],
  q: QFormat,
  skew = 0,
): (number | null)[] {
  return times.map((t) => {
    const bits = valueAt(sig, t + skew);
    return bits === undefined ? null : decode(bits, q);
  });
}

export interface Comparison {
  /** Sample times, one per clock edge used. */
  times: number[];
  /** What the hardware produced. null where the bus was x/z. */
  measured: (number | null)[];
  /** What the ideal model produces from the same input. */
  reference: number[];
  /** The input the model was driven with, for display. */
  stimulus: (number | null)[];
  error: ErrorStats;
  /** Non-fatal problems worth surfacing rather than hiding. */
  warnings: string[];
}

export interface CompareOptions {
  clock: VcdSignal;
  input: VcdSignal;
  output: VcdSignal;
  inputFormat: QFormat;
  outputFormat: QFormat;
  /** Ideal model: same input samples in, expected output out. */
  model: (x: number[]) => number[];
  edge?: Edge;
  /**
   * Sampling offset from the edge for the OUTPUT, in VCD time units.
   * Positive: read the registered value after clock-to-Q.
   */
  skew?: number;
  /**
   * Sampling offset for the INPUT. Defaults to 0 -- ON the edge -- and
   * that difference from `skew` is not an oversight.
   *
   * A flip-flop captures the input that is present AT the edge and
   * presents its output shortly AFTER. Those are two different instants,
   * so one offset can't serve both. Sampling the input late is worse
   * than imprecise: a testbench typically drives the next stimulus a
   * moment after the edge it just checked, so reading the input at
   * `edge + skew` picks up the value for the NEXT cycle. The reference
   * is then computed from stimulus shifted one sample early, and a
   * perfectly correct design is reported as one sample late.
   *
   * That is exactly what Module 11 showed: max error 3.00 on a design
   * whose testbench passes every check.
   */
  inputSkew?: number;
  /**
   * Output lag in samples. A pipelined design produces y[n] some cycles
   * after x[n]; without this the comparison misreads latency as error.
   */
  latency?: number;
  /** Full-scale amplitude, for the ENOB figure. */
  fullScale?: number;
  /**
   * Reset signal. The comparison begins on the first edge AFTER this was
   * last asserted.
   *
   * Not cosmetic. A testbench that holds reset over the first edge feeds
   * a leading sample the design was never allowed to respond to; the
   * model has no reset and happily processes it, so every later sample
   * is offset. M13's CIC shows this plainly -- included, the decimated
   * sums come out 6 and 22; excluded, 10 and 26, which is what the
   * testbench actually checks.
   */
  reset?: { signal: VcdSignal; activeLow?: boolean };
  /**
   * Output-valid strobe. Where present, the output is only read on edges
   * where this is asserted.
   *
   * Required for anything that decimates: a CIC at R=4 produces one
   * meaningful output every fourth cycle and holds stale data in
   * between. Reading every edge would compare three quarters garbage.
   * The stimulus is still sampled on every edge, because the model
   * consumes the full-rate input and does its own decimating.
   */
  outputValid?: { signal: VcdSignal; activeLow?: boolean };
}

/** Is a single-bit signal asserted at time t? */
function asserted(
  gate: { signal: VcdSignal; activeLow?: boolean },
  t: number,
): boolean {
  const v = valueAt(gate.signal, t);
  return v === (gate.activeLow ? "0" : "1");
}

export function compare(o: CompareOptions): Comparison {
  const warnings: string[] = [];
  const edges = clockEdges(o.clock, o.edge ?? "rising");
  if (edges.length === 0) {
    warnings.push(
      `No ${o.edge ?? "rising"} edges found on ${o.clock.name} — is that the clock?`,
    );
  }

  const skew = o.skew ?? 0;
  const inputSkew = o.inputSkew ?? 0;

  // Drop everything up to and including the last edge under reset. The
  // design was held still through those; the model was not.
  let live = edges;
  if (o.reset) {
    let last = -1;
    edges.forEach((t, i) => {
      if (asserted(o.reset!, t + inputSkew)) last = i;
    });
    live = edges.slice(last + 1);
    if (live.length === 0) {
      warnings.push(
        `${o.reset.signal.name} is asserted on every clock edge — nothing to compare`,
      );
    } else if (last >= 0) {
      warnings.push(
        `Skipped ${last + 1} edge(s) held in reset`,
      );
    }
  }

  const stimulus = sampleAt(o.input, live, o.inputFormat, inputSkew);

  // The model always sees the full-rate stimulus; if the design
  // decimates, the model decimates too and the output is read only where
  // the design says it means something.
  const outEdges = o.outputValid
    ? live.filter((t) => asserted(o.outputValid!, t + skew))
    : live;
  if (o.outputValid && outEdges.length === 0) {
    warnings.push(
      `${o.outputValid.signal.name} is never asserted — no output samples to compare`,
    );
  }
  const measured = sampleAt(o.output, outEdges, o.outputFormat, skew);

  const unknownIn = stimulus.filter((v) => v === null).length;
  if (unknownIn > 0) {
    warnings.push(
      `${unknownIn} input sample(s) were x/z and treated as 0 for the model`,
    );
  }

  // The model needs real numbers. Unknown inputs become 0 — stated above
  // rather than done silently, because it IS an assumption.
  const x = stimulus.map((v) => v ?? 0);
  let reference = o.model(x);

  const lat = o.latency ?? 0;
  if (lat > 0) {
    // Shift the reference later by `lat` samples so it lines up with a
    // pipelined output. The leading samples have no counterpart.
    reference = [...Array<number>(lat).fill(0), ...reference].slice(0, x.length);
  }

  return {
    times: outEdges,
    measured,
    reference,
    stimulus,
    error: errorStats(measured, reference, o.fullScale),
    warnings,
  };
}

/**
 * Best-effort latency estimate.
 *
 * Tries each shift and keeps the one with the smallest RMS error. Useful
 * when you don't already know a design's pipeline depth — but reported,
 * never applied silently, because "shift until it matches" can hide a
 * genuine bug just as easily as it can reveal a pipeline stage.
 */
export function estimateLatency(
  measured: (number | null)[],
  reference: number[],
  maxLag = 8,
): { lag: number; rms: number } {
  // Score only where the two series genuinely OVERLAP.
  //
  // The previous version padded the reference with `lag` zeros and scored
  // the padding as if it were data. For a signal that grows, comparing
  // against zeros can look BETTER than comparing against the truth, so
  // large lags win by having less real reference left. Module 12's
  // accumulator hit this exactly: measured 5,10,15,-12,-7 against an
  // ideal climbing to 30, and the estimator confidently reported "the
  // error drops to 9.55 at latency 6" -- a lag at which it was comparing
  // against nothing at all.
  //
  // y[n] = model(x)[n - lag], so measured[i] pairs with reference[i-lag]
  // and indices below `lag` simply have no counterpart.
  const n = measured.length;
  // A lag that leaves only a couple of overlapping samples can win on
  // noise alone, so never consider shifting away more than half the data.
  const limit = Math.min(maxLag, Math.floor(n / 2));
  let best = { lag: 0, rms: Infinity };
  for (let lag = 0; lag <= limit; lag++) {
    const m = measured.slice(lag);
    const r = reference.slice(0, n - lag);
    const { rms, n: counted } = errorStats(m, r);
    if (counted === 0) continue;
    if (rms < best.rms) best = { lag, rms };
  }
  return best.rms === Infinity ? { lag: 0, rms: 0 } : best;
}

/**
 * How much better a lag must score before it is worth mentioning.
 *
 * Merely "better" is not evidence. A design that diverges from its model
 * -- Module 12's wrapping accumulator, say -- has some shift that happens
 * to score lower, because sliding the traces past each other changes
 * which large errors line up. That is arithmetic, not a pipeline stage.
 *
 * A REAL undeclared latency collapses the error almost to nothing: the
 * design is computing the right thing, just later. So require a fourfold
 * improvement. The accumulator's best shift improves rms by about 20%
 * and is correctly ignored; a genuine one-sample lag improves it to
 * zero and is reported.
 */
const HINT_RATIO = 0.25;

/**
 * A latency worth telling the user about, or null.
 *
 * Separated from estimateLatency so the JUDGEMENT is testable, not just
 * the arithmetic. Reporting a confident, wrong explanation for an error
 * is the failure mode this whole feature exists to avoid -- it already
 * happened once, when a sampling bug of mine was dutifully explained as
 * "a pipeline stage the declared latency doesn't account for".
 */
export function latencyHint(
  measured: (number | null)[],
  reference: number[],
  declaredLatency: number,
  currentRms: number,
  maxLag = 8,
): { lag: number; rms: number } | null {
  const guess = estimateLatency(measured, reference, maxLag);
  if (guess.lag === declaredLatency) return null;
  if (currentRms === 0) return null;         // already exact; nothing to explain
  if (guess.rms >= currentRms * HINT_RATIO) return null;
  return guess;
}

/** Signals that look like a clock: 1 bit, and toggling a lot. */
export function likelyClock(vcd: Vcd): VcdSignal | undefined {
  const ones = vcd.signals.filter((s) => s.width === 1);
  const byName = ones.find((s) => /^(clk|clock)$/i.test(s.name));
  if (byName) return byName;
  // Otherwise the busiest single-bit signal.
  return ones.slice().sort((a, b) => b.changes.length - a.changes.length)[0];
}
