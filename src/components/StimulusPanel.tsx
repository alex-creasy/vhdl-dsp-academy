/* ============================================================
   StimulusPanel.tsx — choose a signal, write a testbench, run it.

   The generator existed as a script with a hard-coded table, which is a
   developer's interface. This is the learner's one: change the shape,
   see the samples you're about to drive, press one button, and the app
   writes real VHDL to disk and simulates it.

   Nothing here is privileged. It writes through the SAME /api/save the
   code editor uses, to a path that must already be listed in the
   exercise's file list, and runs through the SAME key-only /api/run. The
   helper cannot tell this apart from someone editing a file by hand,
   which is the point -- a feature that needed new server permissions
   would be a feature worth distrusting.
   ============================================================ */

import { useMemo, useState } from "preact/hooks";
import type { HelperStatus } from "~/lib/api";
import { saveFile, run, type RunResult } from "~/lib/api";
import { shape, quantiseToCodes, emitTestbench, type ShapeName } from "~/lib/stimulus";
import { Q } from "~/lib/fixed";
import { extentOf, buildPath } from "~/lib/plot";

interface Props {
  exercise: string;
  file: string;
  entity: string;
  dut: string;
  generics: [string, number][];
  clockPort: string;
  inputPort: string;
  inputWidth: number;
  outputPort: string;
  outputWidth: number;
  resetPort?: string;
  validPort?: string;
  shape: ShapeName;
  samples: number;
  amplitude: number;
  cycles: number;
  endCycles: number;
  seed: number;
  title?: string;
  caption?: string;
  helper: HelperStatus;
}

const SHAPES: { id: ShapeName; label: string; hint: string }[] = [
  { id: "impulse", label: "IMPULSE", hint: "reads the coefficients straight out of the response" },
  { id: "step", label: "STEP", hint: "shows settling, and DC gain once it settles" },
  { id: "ramp", label: "RAMP", hint: "sweeps the whole input range once" },
  { id: "sine", label: "SINE", hint: "one frequency at a time" },
  { id: "chirp", label: "CHIRP", hint: "sweeps the band, so one run shows the filter's shape" },
  { id: "prbs", label: "NOISE", hint: "energy everywhere; the worst case for rounding" },
];

const W = 620;
const H = 90;

export default function StimulusPanel(props: Props) {
  const [shapeId, setShapeId] = useState<ShapeName>(props.shape);
  const [n, setN] = useState(props.samples);
  const [amp, setAmp] = useState(props.amplitude);
  const [cycles, setCycles] = useState(props.cycles);
  const [endCycles, setEndCycles] = useState(props.endCycles);
  const [seed, setSeed] = useState(props.seed);
  const [busy, setBusy] = useState<null | "writing" | "running">(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { codes, preview, peak } = useMemo(() => {
    const norm = shape({
      shape: shapeId, n, amplitude: amp, cycles, endCycles, seed,
    });
    const c = quantiseToCodes(norm, Q(props.inputWidth, 0));
    // Draw from the CODES, not the ideal curve: what you see is what the
    // hardware will actually receive, quantisation and all.
    const ext = extentOf(c, []);
    const x = (i: number) => (i / Math.max(1, c.length - 1)) * W;
    const y = (v: number) =>
      H - 4 - ((v - ext.bottom) / (ext.top - ext.bottom || 1)) * (H - 8);
    return {
      codes: c,
      preview: buildPath(c, x, y),
      peak: Math.max(...c.map(Math.abs), 0),
    };
  }, [shapeId, n, amp, cycles, endCycles, seed, props.inputWidth]);

  const fullScale = Math.pow(2, props.inputWidth - 1) - 1;
  const needsCycles = shapeId === "sine" || shapeId === "chirp";
  const needsEnd = shapeId === "chirp";
  const needsSeed = shapeId === "prbs";

  const vhdl = () =>
    emitTestbench({
      entity: props.entity,
      dut: props.dut,
      generics: props.generics,
      clockPort: props.clockPort,
      inputPort: props.inputPort,
      inputWidth: props.inputWidth,
      outputPort: props.outputPort,
      outputWidth: props.outputWidth,
      resetPort: props.resetPort,
      validPort: props.validPort,
      samples: codes,
      description:
        `${n}-sample ${shapeId} at ${Math.round(amp * 100)}% of full scale, ` +
        `driving ${props.dut}. Generated from the app.`,
    });

  async function generateAndRun() {
    setError(null);
    setResult(null);
    try {
      setBusy("writing");
      await saveFile(props.exercise, props.file, vhdl());
      setBusy("running");
      setResult(await run(props.exercise, { waveform: true }));
    } catch (e) {
      setError((e as Error).message || String(e));
    } finally {
      setBusy(null);
    }
  }

  const disabled = busy !== null || !props.helper.available || !props.helper.backend;

  return (
    <div class="stim">
      <div class="stim-head">
        {props.title ?? "Generate a stimulus"}
        <span class="stim-target">
          writes <code>{props.file.split("/").pop()}</code>
        </span>
      </div>

      <div class="stim-shapes">
        {SHAPES.map((s) => (
          <button
            key={s.id}
            type="button"
            title={s.hint}
            class={`stim-shape ${s.id === shapeId ? "on" : ""}`}
            onClick={() => setShapeId(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>
      <div class="stim-hint">{SHAPES.find((s) => s.id === shapeId)?.hint}</div>

      <svg class="stim-preview" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        <line class="stim-zero" x1={0} y1={H / 2} x2={W} y2={H / 2} />
        <path class="stim-trace" d={preview} />
      </svg>

      <div class="stim-controls">
        <label>
          samples
          <input
            type="range" min={16} max={2048} step={16}
            value={n}
            onInput={(e) => setN(Number((e.target as HTMLInputElement).value))}
          />
          <span class="stim-val">{n}</span>
        </label>
        <label>
          amplitude
          <input
            type="range" min={0.05} max={1} step={0.05}
            value={amp}
            onInput={(e) => setAmp(Number((e.target as HTMLInputElement).value))}
          />
          <span class="stim-val">{Math.round(amp * 100)}%</span>
        </label>
        {needsCycles && (
          <label>
            {needsEnd ? "start cycles" : "cycles"}
            <input
              type="range" min={0.5} max={needsEnd ? 20 : 128} step={0.5}
              value={cycles}
              onInput={(e) => setCycles(Number((e.target as HTMLInputElement).value))}
            />
            <span class="stim-val">{cycles}</span>
          </label>
        )}
        {needsEnd && (
          <label>
            end cycles
            <input
              type="range" min={1} max={Math.floor(n / 2)} step={1}
              value={Math.min(endCycles, Math.floor(n / 2))}
              onInput={(e) => setEndCycles(Number((e.target as HTMLInputElement).value))}
            />
            {/* n/2 cycles IS Nyquist: one full period every two samples.
                Sweeping past it doesn't test anything higher, it aliases
                back down, so the slider stops there. */}
            <span class="stim-val">
              {Math.min(endCycles, Math.floor(n / 2))}
              {endCycles >= Math.floor(n / 2) ? " (Nyquist)" : ""}
            </span>
          </label>
        )}
        {needsSeed && (
          <label>
            seed
            <input
              type="number" min={0} step={1}
              value={seed}
              onInput={(e) => setSeed(Number((e.target as HTMLInputElement).value) || 0)}
            />
            <span class="stim-val">reproducible</span>
          </label>
        )}
      </div>

      <div class="stim-bar">
        <button class="btn-run" type="button" disabled={disabled} onClick={generateAndRun}>
          {busy === "writing" ? "WRITING…" : busy === "running" ? "SIMULATING…" : "▶ GENERATE + RUN"}
        </button>
        <span class="stim-meta">
          {codes.length} samples · peak {peak} of {fullScale}
          {peak >= fullScale ? " (clipping)" : ""}
        </span>
        {!props.helper.available && (
          <span class="stim-meta">helper not running</span>
        )}
      </div>

      {error && <div class="stim-error">{error}</div>}

      {result && (
        <div class={`sim-out sim-${result.verdict}`}>
          <div class="stim-verdict">
            {result.verdict === "error"
              ? "The simulator rejected it."
              : `Ran ${codes.length} samples in ${result.seconds.toFixed(1)}s.`}
            {result.verdict !== "error" && (
              <>
                {" "}A generated sweep has no assertions, so there is no PASS to
                report — the comparison below is the check.
              </>
            )}
          </div>
          {result.verdict === "error" && (
            <pre class="sim-transcript">{result.transcript}</pre>
          )}
        </div>
      )}

      {props.caption && <div class="stim-caption">{props.caption}</div>}
    </div>
  );
}
