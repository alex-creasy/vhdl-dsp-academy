/* ============================================================
   api.ts — typed client for the local helper (tools/waveform_server.py).

   The security model lives on the server and is deliberately narrow:
   /api/run accepts an exercise KEY ONLY, checked against exercises.json.
   It never accepts a command, a path, or a top-level entity name from
   the page. Keep it that way — widening it turns the helper into a
   remote-code-execution hole for any tab in the browser.
   ============================================================ */

/** "ran" is what a stimulus sweep returns: it has no assertions by
 *  design, so it can only be judged on whether it completed cleanly.
 *  Distinct from "unknown", which means a self-checking testbench
 *  produced no verdict and something IS wrong. */
export type Verdict = "pass" | "ran" | "fail" | "error" | "unknown";

/** Which simulator actually ran. Vivado is the authority; GHDL is the
 *  free, small alternative so this works without a vendor install. */
export type Backend = "vivado" | "ghdl";

export interface RunResult {
  verdict: Verdict;
  /** Structural notes when a compile failed — where the blocks stopped
   *  balancing, which is usually above where the parser gave up. */
  hints?: string[];
  /** Neutral remarks about a run that SUCCEEDED — currently the signals
   *  a VCD cannot represent, so that "missing" reads as "elsewhere". */
  notes?: string[];
  passes: number;
  fails: number;
  transcript: string;
  returncode: number;
  seconds: number;
  top: string;
  files: string[];
  backend?: Backend;
  /** Repo-relative path to the VCD, when one was captured. */
  vcd?: string;
  vcdBytes?: number;
}

export interface HelperStatus {
  available: boolean;
  /** A Vivado install was found. */
  vivado: boolean;
  /** A ghdl executable was found. */
  ghdl: boolean;
  /** The simulator that will actually be used, or null if neither. */
  backend: Backend | null;
  exercises: number;
}

const OFFLINE: HelperStatus = {
  available: false, vivado: false, ghdl: false, backend: null, exercises: 0,
};

/** Is the helper running, and does it have a usable simulator? */
export async function probe(signal?: AbortSignal): Promise<HelperStatus> {
  try {
    const r = await fetch("/api/ping", { signal });
    if (!r.ok) return OFFLINE;
    const j = (await r.json()) as Record<string, unknown>;
    const backend = j.backend === "vivado" || j.backend === "ghdl" ? j.backend : null;
    return {
      available: true,
      vivado: Boolean(j.vivado),
      ghdl: Boolean(j.ghdl),
      // Older helpers predate the backend field but do report `vivado`.
      backend: backend ?? (j.vivado ? "vivado" : null),
      exercises: typeof j.exercises === "number" ? j.exercises : 0,
    };
  } catch {
    // Expected whenever the app is opened without the helper running.
    return OFFLINE;
  }
}

export class RunFailed extends Error {}

export interface RunOptions {
  /** Capture a VCD for the in-app waveform viewer. */
  waveform?: boolean;
  /** Additionally launch Vivado's own GUI. Implies `waveform`. */
  gui?: boolean;
}

/**
 * Run one exercise.
 *
 * Three intentions, deliberately separate: a plain run wants only a
 * verdict and writes nothing extra; `waveform` captures a VCD for the
 * in-app viewer; `gui` also opens Vivado. Collapsing the last two would
 * mean the only route to a waveform is launching the IDE, which is what
 * the in-app viewer exists to avoid.
 *
 * `gui: true` blocks until the user closes Vivado, so this call can take
 * minutes and deliberately has no client-side timeout.
 */
export async function run(exercise: string, opts: RunOptions = {}): Promise<RunResult> {
  const r = await fetch("/api/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      key: exercise,
      gui: Boolean(opts.gui),
      waveform: Boolean(opts.waveform ?? opts.gui),
    }),
  });
  if (!r.ok) {
    const body = await r.text().catch(() => "");
    throw new RunFailed(
      `Helper returned ${r.status}. ${body.slice(0, 400)}` ||
        `Helper returned ${r.status}.`,
    );
  }
  return (await r.json()) as RunResult;
}

/* ---------------------------------------------------------------- editing */

/**
 * The file as it is on disk RIGHT NOW.
 *
 * The listings are otherwise read from `import.meta.glob`, which is a
 * build-time snapshot. That is fine for reading and wrong the moment
 * anything is saved: the file changes, the snapshot does not, and the
 * editor shows the old text back to the person who just replaced it.
 *
 * Both the Vite dev server and the Python helper serve the repo root by
 * real path, so one relative fetch works in either. `no-store` because
 * a cached copy is exactly the thing being avoided.
 *
 * Returns null rather than throwing when the file cannot be fetched --
 * opening index.html directly is a supported mode, and there the bundled
 * snapshot is the only copy there is.
 */
export async function readFile(path: string): Promise<string | null> {
  try {
    const r = await fetch(`/${path.replace(/^\/+/, "")}`, { cache: "no-store" });
    if (!r.ok) return null;
    const text = await r.text();
    // A dev server that cannot find the file answers with index.html
    // rather than a 404, and silently showing HTML as VHDL would be
    // worse than falling back.
    if (/^\s*<!doctype html/i.test(text)) return null;
    return text.replace(/\r\n/g, "\n").replace(/\s+$/, "");
  } catch {
    return null;
  }
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await r.json().catch(() => null)) as { error?: string } | null;
  if (!r.ok) throw new Error(data?.error || `Request failed (HTTP ${r.status}).`);
  return data as T;
}

export interface SaveResult {
  ok: true;
  file: string;
  bytes: number;
  hasBackup: boolean;
}

/**
 * Write an edited file back to disk.
 *
 * `file` must be one the named exercise already declares — the helper
 * checks membership against exercises.json and refuses anything else.
 * Passing a path the exercise doesn't list is an error, not a way in.
 */
export function saveFile(exercise: string, file: string, content: string) {
  return postJson<SaveResult>("/api/save", { key: exercise, file, content });
}

export interface RevertResult {
  ok: true;
  file: string;
  content: string;
}

/** Restore the pristine copy taken before the first edit. */
export function revertFile(exercise: string, file: string) {
  return postJson<RevertResult>("/api/revert", { key: exercise, file });
}

/** The xvhdl/xelab/xsim sequence, for copying into a Vivado shell by hand. */
export function commandsFor(
  files: string[],
  top: string,
  snapshot: string,
  gui = false,
): string {
  return [
    ...files.map((f) => `xvhdl --2008 ${f}`),
    `xelab --debug typical ${top} -s ${snapshot}`,
    `xsim ${snapshot} ${gui ? "-gui" : "-runall"}`,
  ].join("\r\n");
}
