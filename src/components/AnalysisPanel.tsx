/* ============================================================
   AnalysisPanel.tsx — measured vs ideal, on one set of axes.

   "PASS" tells you the vectors the testbench chose happened to match.
   This tells you how the implementation actually behaves against the
   arithmetic it approximates — which is the question a design review
   asks, and the one the app couldn't answer before.

   Needs a VCD, so it only appears after RUN + WAVEFORM. Until then it
   says so rather than rendering an empty frame.
   ============================================================ */

import { useEffect, useMemo, useState } from "preact/hooks";
import { getExercise } from "~/lib/exercises";
import { parseVcd, formatTime, type Vcd } from "~/lib/vcd";
import { Q, resolution, maxValue } from "~/lib/fixed";
import { fir, iirLeaky, cicDecimate } from "~/lib/reference";
import { compare, estimateLatency, type Comparison } from "~/lib/analyse";

type ModelSpec =
  | { fn: "fir"; coefficients: number[] }
  | { fn: "iirLeaky"; alpha: number }
  | { fn: "cicDecimate"; rate: number };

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

  // An explicit discriminant rather than relying on `in` narrowing. The
  // two outcomes have no field in common, so `"missing" in result` LOOKS
  // like it should narrow -- but the inferred union widened and tsc
  // flagged both fields as possibly undefined. A tag costs one property
  // and makes the narrowing something the compiler can't get wrong.
  type Result =
    | { ok: false; missing: string[]; available: string[] }
    | { ok: true; comparison: Comparison; vcd: Vcd; outWidth: number };

  const result = useMemo<Result | null>(() => {
    if (!vcdText) return null;
    const vcd: Vcd = parseVcd(vcdText);
    const find = (n: string) => vcd.signals.find((s) => s.name === n);
    const clk = find(props.clock);
    const xin = find(props.input);
    const yout = find(props.output);
    if (!clk || !xin || !yout) {
      return {
        ok: false,
        missing: [props.clock, props.input, props.output].filter((n) => !find(n)),
        available: vcd.signals.map((s) => s.name),
      };
    }
    const c = compare({
      clock: clk,
      input: xin,
      output: yout,
      inputFormat: Q(xin.width, props.inputFracBits),
      outputFormat: Q(yout.width, props.outputFracBits),
      model: modelFn(props.model),
      latency: props.latency,
      skew: props.skew,
      inputSkew: props.inputSkew,
      // Full scale is the output FORMAT's range, not the data's. ENOB
      // means "how many of your 14 bits survive"; scoring it against the
      // signal that happens to be present would answer a different
      // question and flatter a small test vector.
      fullScale: maxValue(Q(yout.width, props.outputFracBits)),
    });
    return { ok: true, comparison: c, vcd, outWidth: yout.width };
  }, [vcdText, props.clock, props.input, props.output, props.latency, props.skew, props.inputSkew,
      props.outputFracBits, props.inputFracBits]);

  if (!vcdText) {
    return (
      <div class="analysis">
        <div class="analysis-head">
          {props.title ?? "Measured vs ideal"}
          <span class="analysis-model">{describe(props.model)}</span>
        </div>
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

  // Not `if (!result)` plus a non-null assertion later: narrowing the
  // union here means the success branch below needs no `!` at all, so a
  // future edit can't silently dereference the failure shape.
  if (!result || !result.ok) {
    const missing = result?.missing ?? [];
    const available = result?.available ?? [];
    return (
      <div class="analysis">
        <div class="analysis-head">{props.title ?? "Measured vs ideal"}</div>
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
  const lsb = resolution(Q(result.outWidth, props.outputFracBits));
  const guess = estimateLatency(c.measured, c.reference);

  // One set of axes for both traces, so the comparison is visual as well
  // as numeric.
  const known = c.measured.map((v, i) => ({ i, m: v, r: c.reference[i] ?? 0 }));
  const all = known.flatMap((p) => (p.m === null ? [p.r] : [p.m, p.r]));
  const hi = Math.max(...all, 0);
  const lo = Math.min(...all, 0);
  const span = hi - lo || 1;
  const yTop = hi + span * 0.1;
  const yBot = lo - span * 0.1;

  const x = (i: number) => L + (i / Math.max(1, known.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - yBot) / (yTop - yBot)) * (H - T - B);

  const path = (pick: (p: (typeof known)[0]) => number | null) => {
    let d = "";
    let started = false;
    known.forEach((p) => {
      const v = pick(p);
      if (v === null) { started = false; return; }
      d += `${started ? "L" : "M"}${x(p.i)},${y(v)} `;
      started = true;
    });
    return d;
  };

  const errPath = () => {
    const errs = known.map((p) => (p.m === null ? null : p.m - p.r));
    const peak = Math.max(...errs.map((e) => Math.abs(e ?? 0)), lsb);
    let d = "";
    let started = false;
    errs.forEach((e, i) => {
      if (e === null) { started = false; return; }
      const yy = T + (H - T - B) * (0.5 - (e / peak) * 0.45);
      d += `${started ? "L" : "M"}${x(i)},${yy} `;
      started = true;
    });
    return { d, peak };
  };

  const exact = c.error.maxAbs === 0;

  return (
    <div class="analysis">
      <div class="analysis-head">
        {props.title ?? "Measured vs ideal"}
        <span class="analysis-model">{describe(props.model)}</span>
      </div>

      <div class={`analysis-verdict ${exact ? "exact" : "approx"}`}>
        {exact ? (
          <>
            <b>Exact match.</b> Every one of the {c.error.n} samples equals the
            ideal model — expected here, since the arithmetic is integer and
            nothing rounds.
          </>
        ) : (
          <>
            <b>max error {c.error.maxAbs.toPrecision(3)}</b> ({(c.error.maxAbs / lsb).toFixed(2)} LSB)
            {" · "}rms {c.error.rms.toPrecision(3)}
            {" · "}bias {c.error.mean.toPrecision(2)}
            {Math.abs(c.error.mean) > lsb / 4 && (
              <span class="analysis-note">
                {" "}— a non-zero bias means rounding is systematic, not noise
              </span>
            )}
            {c.error.enob !== null && <> · ENOB ≈ {c.error.enob.toFixed(1)} bits</>}
          </>
        )}
      </div>

      {guess.lag !== props.latency && guess.rms < c.error.rms && (
        <div class="analysis-warn">
          The error drops to {guess.rms.toPrecision(3)} if the output is treated as{" "}
          <b>{guess.lag} sample(s) late</b>. That usually means a pipeline stage the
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
            <path class="analysis-err" d={errPath().d} />
            <text class="sigplot-tick" x={L - 6} y={T + 4} text-anchor="end">
              +{errPath().peak.toPrecision(2)}
            </text>
            <text class="sigplot-tick" x={L - 6} y={H - B} text-anchor="end">
              −{errPath().peak.toPrecision(2)}
            </text>
          </>
        ) : (
          <>
            {yBot <= 0 && yTop >= 0 && (
              <line class="sigplot-zero" x1={L} y1={y(0)} x2={W - R} y2={y(0)} />
            )}
            {/* Measured first, ideal (dashed) ON TOP. When the two
                coincide exactly -- the good case -- a solid line drawn
                last would hide the reference completely, leaving one
                green trace and no way to tell the ideal was ever
                plotted. Dashes over solid shows both. */}
            <path class="analysis-measured" d={path((p) => p.m)} />
            <path class="analysis-ideal" d={path((p) => p.r)} />
            <text class="sigplot-tick" x={L - 6} y={T + 4} text-anchor="end">
              {yTop.toPrecision(3)}
            </text>
            <text class="sigplot-tick" x={L - 6} y={H - B} text-anchor="end">
              {yBot.toPrecision(3)}
            </text>
          </>
        )}

        <text class="sigplot-tick" x={L} y={H - B + 14} text-anchor="start">
          sample 0
        </text>
        <text class="sigplot-tick" x={W - R} y={H - B + 14} text-anchor="end">
          {known.length - 1} ({formatTime(c.times.at(-1) ?? 0, result.vcd.timescale)})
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
          {c.error.n} samples · 1 LSB = {lsb}
        </span>
      </div>

      {props.caption && <div class="analysis-caption">{props.caption}</div>}
    </div>
  );
}
