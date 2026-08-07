/* ============================================================
   AnalysisPanel.tsx — measured vs ideal, on one set of axes.

   "PASS" tells you the vectors the testbench chose happened to match.
   This tells you how the implementation actually behaves against the
   arithmetic it approximates — which is the question a design review
   asks, and the one the app couldn't answer before.

   Deliberately thin. Everything with a right answer lives in
   ~/lib/analyse (the comparison) and ~/lib/plot (the geometry), both of
   which are tested without a DOM. What's left here is markup.

   Needs a VCD, so it only appears after RUN + WAVEFORM. Until then it
   says so rather than rendering an empty frame.
   ============================================================ */

import { useEffect, useMemo, useState } from "preact/hooks";
import { getExercise } from "~/lib/exercises";
import { parseVcd, formatTime, type Vcd } from "~/lib/vcd";
import { Q, resolution, maxValue } from "~/lib/fixed";
import { fir, iirLeaky, cicDecimate, runningSum } from "~/lib/reference";
import { compare, latencyHint, type Comparison } from "~/lib/analyse";
import {
  extentOf, buildPath, errorSeries, errorPeak, verdictOf, headroomPercent,
} from "~/lib/plot";

type ModelSpec =
  | { fn: "fir"; coefficients: number[] }
  | { fn: "iirLeaky"; alpha: number }
  | { fn: "cicDecimate"; rate: number }
  | { fn: "runningSum" };

interface Props {
  /** Exercise whose VCD to analyse. Path is derived from its snapshot. */
  exercise: string;
  clock: string;
  input: string;
  output: string;
  inputFracBits: number;
  outputFracBits: number;
  model: ModelSpec;
  latency: number;
  skew: number;
  inputSkew: number;
  reset?: string;
  resetActiveLow: boolean;
  valid?: string;
  validActiveLow: boolean;
  title?: string;
  caption?: string;
}

const W = 900;
const H = 240;
const L = 62;
const R = 12;
const T = 14;
const B = 30;

function modelFn(m: ModelSpec): (x: number[]) => number[] {
  switch (m.fn) {
    case "fir":
      return (x) => fir(x, m.coefficients);
    case "iirLeaky":
      return (x) => iirLeaky(x, m.alpha);
    case "cicDecimate":
      return (x) => cicDecimate(x, m.rate);
    case "runningSum":
      return runningSum;
  }
}

function describe(m: ModelSpec): string {
  switch (m.fn) {
    case "fir":
      return `FIR, h = [${m.coefficients.join(", ")}]`;
    case "iirLeaky":
      return `leaky integrator, alpha = ${m.alpha} (pole at ${1 - m.alpha})`;
    case "cicDecimate":
      return `CIC decimator, R = ${m.rate}`;
    case "runningSum":
      return "running sum (no leak, unbounded)";
  }
}

export default function AnalysisPanel(props: Props) {
  const [showError, setShowError] = useState(false);
  const [vcdText, setVcdText] = useState<string | null>(null);
  const [loadState, setLoadState] = useState<"idle" | "loading" | "absent">("idle");

  // Fetch the VCD ourselves rather than taking it from the run panel.
  // The path is deterministic from the exercise's snapshot, so this
  // decouples the two components entirely — the analysis works whether
  // the run happened a second ago or last week, and re-checks on focus
  // so it picks up a run you've just done.
  const ex = getExercise(props.exercise);
  const vcdPath = ex ? `.sim_work/${ex.snapshot}.vcd` : null;

  useEffect(() => {
    if (!vcdPath) return;
    let cancelled = false;
    const load = async () => {
      setLoadState("loading");
      try {
        const r = await fetch("/" + vcdPath, { cache: "no-store" });
        if (!r.ok) throw new Error("absent");
        const t = await r.text();
        if (!cancelled) { setVcdText(t); setLoadState("idle"); }
      } catch {
        if (!cancelled) { setVcdText(null); setLoadState("absent"); }
      }
    };
    load();
    addEventListener("focus", load);
    return () => { cancelled = true; removeEventListener("focus", load); };
  }, [vcdPath]);

  // An explicit discriminant rather than relying on `in` narrowing, which
  // widened and left tsc unable to tell the two shapes apart.
  type Result =
    | { ok: false; missing: string[]; available: string[] }
    | { ok: true; comparison: Comparison; vcd: Vcd; outWidth: number };

  const result = useMemo<Result | null>(() => {
    if (!vcdText) return null;
    const vcd: Vcd = parseVcd(vcdText);
    const find = (n: string) => vcd.signals.find((s) => s.name === n);

    // A declared-but-absent reset or valid is a hard error, not something
    // to quietly ignore: silently dropping the gate would compare the
    // wrong samples and report a confident wrong number.
    const required = [props.clock, props.input, props.output];
    if (props.reset) required.push(props.reset);
    if (props.valid) required.push(props.valid);
    const missing = required.filter((n) => !find(n));
    if (missing.length > 0) {
      return { ok: false, missing, available: vcd.signals.map((s) => s.name) };
    }

    const yout = find(props.output)!;
    const c = compare({
      clock: find(props.clock)!,
      input: find(props.input)!,
      output: yout,
      inputFormat: Q(find(props.input)!.width, props.inputFracBits),
      outputFormat: Q(yout.width, props.outputFracBits),
      model: modelFn(props.model),
      latency: props.latency,
      skew: props.skew,
      inputSkew: props.inputSkew,
      reset: props.reset
        ? { signal: find(props.reset)!, activeLow: props.resetActiveLow }
        : undefined,
      outputValid: props.valid
        ? { signal: find(props.valid)!, activeLow: props.validActiveLow }
        : undefined,
      // Full scale is the output FORMAT's range, not the data's. ENOB
      // means "how many of your bits survive"; scoring it against the
      // signal that happens to be present would answer a different
      // question and flatter a small test vector.
      fullScale: maxValue(Q(yout.width, props.outputFracBits)),
    });
    return { ok: true, comparison: c, vcd, outWidth: yout.width };
  }, [vcdText, props.clock, props.input, props.output, props.latency, props.skew,
      props.inputSkew, props.outputFracBits, props.inputFracBits,
      props.reset, props.valid, props.resetActiveLow, props.validActiveLow]);

  const head = (
    <div class="analysis-head">
      {props.title ?? "Measured vs ideal"}
      <span class="analysis-model">{describe(props.model)}</span>
    </div>
  );

  if (!vcdText) {
    return (
      <div class="analysis">
        {head}
        <div class="analysis-empty">
          {loadState === "loading"
            ? "Looking for waveform data…"
            : <>Run this exercise with <b>RUN + WAVEFORM</b> above, and this will
               compare the hardware's output against {describe(props.model)},
               sample by sample.</>}
        </div>
      </div>
    );
  }

  if (!result || !result.ok) {
    const missing = result?.missing ?? [];
    const available = result?.available ?? [];
    return (
      <div class="analysis">
        {head}
        <div class="analysis-empty">
          Couldn't find{" "}
          {missing.map((m, i) => (
            <>{i > 0 && ", "}<code>{m}</code></>
          ))}{" "}
          in the waveform. Signals present: {available.join(", ") || "none"}.
        </div>
      </div>
    );
  }

  const c: Comparison = result.comparison;
  const outFormat = Q(result.outWidth, props.outputFracBits);
  const lsb = resolution(outFormat);
  const verdict = verdictOf(c.error.n, c.error.maxAbs);

  const ext = extentOf(c.measured, c.reference);
  const n = Math.max(c.measured.length, c.reference.length);
  const x = (i: number) => L + (i / Math.max(1, n - 1)) * (W - L - R);
  const y = (v: number) =>
    T + (1 - (v - ext.bottom) / (ext.top - ext.bottom)) * (H - T - B);

  const errs = errorSeries(c.measured, c.reference);
  const peak = errorPeak(errs, lsb);
  const errY = (e: number) => T + (H - T - B) * (0.5 - (e / peak) * 0.45);

  const used = headroomPercent(Math.max(Math.abs(ext.hi), Math.abs(ext.lo)),
                               maxValue(outFormat));
  const hint = latencyHint(c.measured, c.reference, props.latency, c.error.rms);
  const outIdle = (result.vcd.signals.find((s) => s.name === props.output)?.changes.length ?? 0) <= 1;

  return (
    <div class="analysis">
      {head}

      {verdict === "empty" ? (
        // Zero samples reports maxAbs 0, which by number alone is
        // indistinguishable from a perfect match. Saying so plainly
        // beats announcing a success that never happened.
        <div class="analysis-verdict approx">
          {outIdle ? (
            <>
              <b>Nothing to compare yet.</b> <code>{props.output}</code> never
              changes in this run — the design isn't driving an output. If this
              is coursework, that's expected until you've written it.
            </>
          ) : (
            <>
              <b>Nothing was compared.</b> <code>{props.output}</code> does
              change, but no samples were selected — so this is not a match,
              it's an absence of data. Check the reset and valid conditions.
            </>
          )}
        </div>
      ) : verdict === "exact" ? (
        <div class="analysis-verdict exact">
          <b>Exact match.</b> Every one of the {c.error.n} samples equals the
          ideal model — expected when the arithmetic is integer and nothing
          rounds.
        </div>
      ) : (
        <div class="analysis-verdict approx">
          <b>max error {c.error.maxAbs.toPrecision(3)}</b> ({(c.error.maxAbs / lsb).toFixed(2)} LSB)
          {" · "}rms {c.error.rms.toPrecision(3)}
          {" · "}bias {c.error.mean.toPrecision(2)}
          {Math.abs(c.error.mean) > lsb / 4 && (
            <span class="analysis-note">
              {" "}— a non-zero bias means rounding is systematic, not noise
            </span>
          )}
          {c.error.enob !== null && <> · ENOB ≈ {c.error.enob.toFixed(1)} bits</>}
        </div>
      )}

      {verdict !== "empty" && hint && (
        <div class="analysis-warn">
          The error drops to {hint.rms.toPrecision(3)} if the output is treated as{" "}
          <b>{hint.lag} sample(s) late</b>. That usually means a pipeline stage the
          declared latency ({props.latency}) doesn't account for — worth checking
          before assuming the design is wrong.
        </div>
      )}

      {c.warnings.map((w) => (
        <div class="analysis-warn" key={w}>{w}</div>
      ))}

      <svg class="analysis-svg" viewBox={`0 0 ${W} ${H}`}>
        <line class="sigplot-axis" x1={L} y1={T} x2={L} y2={H - B} />
        <line class="sigplot-axis" x1={L} y1={H - B} x2={W - R} y2={H - B} />

        {showError ? (
          <>
            <line class="sigplot-zero" x1={L} y1={T + (H - T - B) / 2}
                  x2={W - R} y2={T + (H - T - B) / 2} />
            <path class="analysis-err" d={buildPath(errs, x, errY)} />
            <text class="sigplot-tick" x={L - 6} y={T + 4} text-anchor="end">
              +{peak.toPrecision(2)}
            </text>
            <text class="sigplot-tick" x={L - 6} y={H - B} text-anchor="end">
              −{peak.toPrecision(2)}
            </text>
          </>
        ) : (
          <>
            {ext.bottom <= 0 && ext.top >= 0 && (
              <line class="sigplot-zero" x1={L} y1={y(0)} x2={W - R} y2={y(0)} />
            )}
            {/* Measured as a wide soft band, ideal as a thin dashed line
                on top. Coincidence is the GOOD outcome, so it has to be
                legible — z-order alone just hides one trace or the
                other. */}
            <path class="analysis-measured" d={buildPath(c.measured, x, y)} />
            <path class="analysis-ideal" d={buildPath(c.reference, x, y)} />
            <text class="sigplot-tick" x={L - 6} y={T + 4} text-anchor="end">
              {ext.top.toPrecision(3)}
            </text>
            <text class="sigplot-tick" x={L - 6} y={H - B} text-anchor="end">
              {ext.bottom.toPrecision(3)}
            </text>
          </>
        )}

        <text class="sigplot-tick" x={L} y={H - B + 14} text-anchor="start">
          sample 0
        </text>
        <text class="sigplot-tick" x={W - R} y={H - B + 14} text-anchor="end">
          {Math.max(0, n - 1)} ({formatTime(c.times.at(-1) ?? 0, result.vcd.timescale)})
        </text>
      </svg>

      <div class="analysis-legend">
        {!showError && (
          <>
            <span class="key measured">measured</span>
            <span class="key ideal">ideal</span>
          </>
        )}
        <button class="btn-secondary" type="button" onClick={() => setShowError(!showError)}>
          {showError ? "SHOW BOTH TRACES" : "SHOW ERROR ONLY"}
        </button>
        <span class="analysis-meta">
          {c.error.n} samples · 1 LSB = {lsb} · uses {used < 0.1 ? "<0.1" : used.toFixed(1)}% of
          the {result.outWidth}-bit range
        </span>
      </div>

      {props.caption && <div class="analysis-caption">{props.caption}</div>}
    </div>
  );
}
