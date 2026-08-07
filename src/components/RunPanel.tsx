/* ============================================================
   RunPanel.tsx — the RUN SIMULATION / RUN + WAVEFORM controls.

   Degrades in three steps, same as v1:
     helper running + Vivado found  -> real run buttons
     helper running, no Vivado      -> buttons disabled, reason shown
     no helper (opened as a file)   -> copy-the-commands fallback
   ============================================================ */

import { useState } from "preact/hooks";
import { getExercise } from "~/lib/exercises";
import { run, commandsFor, type RunResult, type HelperStatus } from "~/lib/api";
import WaveformViewer from "./WaveformViewer";

interface Props {
  exercise: string;
  label: string;
  helper: HelperStatus;
}

export default function RunPanel({ exercise, label, helper }: Props) {
  const [busy, setBusy] = useState<"" | "run" | "gui">("");
  const [result, setResult] = useState<RunResult | null>(null);
  const [error, setError] = useState<string>("");
  const [copied, setCopied] = useState("");
  // The VCD is fetched on demand rather than shipped with the result:
  // these run to megabytes on longer simulations, and most runs are
  // read as a pass/fail transcript without anyone opening the waveform.
  const [waves, setWaves] = useState<string | null>(null);
  const [loadingWaves, setLoadingWaves] = useState(false);
  const [wavesError, setWavesError] = useState("");

  // Above this, parsing in the browser costs more than it's worth and the
  // tab visibly stalls. A long testbench logging every signal reaches
  // hundreds of megabytes — Module 7's FIR managed 202 MB — so refuse
  // with an explanation rather than freezing on a spinner.
  const MAX_VCD_BYTES = 24 * 1024 * 1024;

  const loadWaves = async (path: string, bytes?: number) => {
    if (bytes && bytes > MAX_VCD_BYTES) {
      setWavesError(
        `That waveform is ${Math.round(bytes / 1024 / 1024)} MB — too large to open ` +
          `in the browser. It's on disk at ${path} if you want it in GTKWave, or ` +
          `use RUN + WAVEFORM to open it in Vivado. Shortening the testbench, or ` +
          `logging fewer signals, keeps it small enough to view here.`,
      );
      return;
    }
    setLoadingWaves(true);
    setWavesError("");
    try {
      const r = await fetch("/" + path.replace(/^\/+/, ""));
      if (!r.ok) throw new Error(`Could not read ${path} (HTTP ${r.status})`);
      setWaves(await r.text());
    } catch (e) {
      setWavesError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoadingWaves(false);
    }
  };

  const ex = getExercise(exercise);
  if (!ex) {
    return (
      <div class="run-panel run-panel-error">
        Unknown exercise "{exercise}". It isn't in exercises.json — run{" "}
        <code>python tools/verify_exercises.py</code>.
      </div>
    );
  }

  const doRun = async (gui: boolean) => {
    setBusy(gui ? "gui" : "run");
    setError("");
    setResult(null);
    try {
      // Drop any waveform from the previous run before showing the new
      // result, or the old trace sits under a fresh transcript.
      setWaves(null);
      setWavesError("");
      setResult(await run(exercise, gui));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy("");
    }
  };

  const copy = (gui: boolean) => {
    navigator.clipboard.writeText(commandsFor(ex.files, ex.top, ex.snapshot, gui)).then(() => {
      setCopied(gui ? "gui" : "run");
      setTimeout(() => setCopied(""), 1400);
    });
  };

  const canRun = helper.available && helper.backend !== null;
  const isGhdl = helper.backend === "ghdl";

  return (
    <div class="run-panel">
      <div class="run-head">
        <span class="run-label">{label}</span>
        <span class="run-top">
          {canRun && <>via <code>{helper.backend}</code> · </>}
          top: <code>{ex.top}</code>
        </span>
      </div>

      <div class="run-buttons">
        {canRun ? (
          <>
            <button
              class="btn-run"
              type="button"
              disabled={busy !== ""}
              onClick={() => doRun(false)}
            >
              {busy === "run" ? "RUNNING…" : "▶ RUN SIMULATION"}
            </button>
            <button
              class="btn-run secondary"
              type="button"
              disabled={busy !== ""}
              onClick={() => doRun(true)}
            >
              {busy === "gui" ? "OPENING…" : isGhdl ? "▶ RUN + VCD" : "▶ RUN + WAVEFORM"}
            </button>
          </>
        ) : (
          <>
            <button class="btn-run secondary" type="button" onClick={() => copy(false)}>
              {copied === "run" ? "COPIED" : "COPY RUN COMMANDS"}
            </button>
            <button class="btn-run secondary" type="button" onClick={() => copy(true)}>
              {copied === "gui" ? "COPIED" : "COPY + WAVEFORM"}
            </button>
          </>
        )}
      </div>

      {!helper.available && (
        <div class="run-hint">
          The helper isn't running, so the buttons above copy the exact
          xvhdl/xelab/xsim sequence instead. Start{" "}
          <code>start_waveform.bat</code> and these will turn into real RUN
          buttons within a few seconds — no reload needed.
        </div>
      )}
      {helper.available && !canRun && (
        <div class="run-hint">
          The helper is running but found no simulator. Point it at Vivado via{" "}
          <code>waveform_config.json</code>, or install GHDL — free, ~25 MB, from{" "}
          <a href="https://github.com/ghdl/ghdl/releases" target="_blank" rel="noreferrer">
            github.com/ghdl/ghdl/releases
          </a>
          .
        </div>
      )}

      {busy === "gui" && (
        <div class="sim-out running">
          <div class="sim-status">
            {isGhdl
              ? "Compiling and running, writing a VCD of every signal."
              : "Compiling, then opening Vivado's waveform viewer. It stays open until you close it."}
          </div>
        </div>
      )}

      {error && <div class="sim-out sim-error">{error}</div>}

      {result && (
        <div class={`sim-out sim-${result.verdict}`}>
          <div class="sim-status">
            {result.verdict === "pass"
              ? `PASS — ${result.passes} check${result.passes === 1 ? "" : "s"} in ${result.seconds}s`
              : result.verdict === "fail"
                ? `FAIL — ${result.fails} failure${result.fails === 1 ? "" : "s"}, ${result.passes} passed`
                : result.verdict === "error"
                  ? `TOOLCHAIN ERROR (exit ${result.returncode})`
                  : "Finished, but no PASS/FAIL markers found"}
          </div>
          {result.vcd && (
            <div class="sim-vcd">
              <button
                class="btn-secondary"
                type="button"
                onClick={() => (waves ? setWaves(null) : loadWaves(result.vcd!, result.vcdBytes))}
                disabled={loadingWaves}
              >
                {loadingWaves ? "LOADING…" : waves ? "HIDE WAVEFORM" : "◳ SHOW WAVEFORM"}
              </button>
              <span class="sim-vcd-meta">
                <code>{result.vcd}</code>
                {result.vcdBytes ? ` · ${Math.round(result.vcdBytes / 1024)} kB` : ""}
              </span>
            </div>
          )}
          {waves && <WaveformViewer text={waves} />}
          {wavesError && <div class="sim-out sim-error">{wavesError}</div>}
          <pre class="sim-transcript">{result.transcript}</pre>
        </div>
      )}
    </div>
  );
}
