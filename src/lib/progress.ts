/* ============================================================
   progress.ts — persistence, with completion derived from content.

   Two changes from v1 worth naming:

   1. `coursework` is no longer a stored boolean that some other bit of
      code decides how to set. It's computed from the module's own
      declared checklist items. That's what makes the v1 bug — where a
      hardcoded list of Module 3's items was applied to all 20 modules,
      leaving 19 permanently incomplete — impossible to write here.

   2. Progress is exportable. v1 kept everything in localStorage with no
      way out, which for a multi-month course is one cleared cache away
      from starting over.
   ============================================================ */

import type { Module } from "../schema";
// From model.ts, not schema.ts: model has no runtime dependencies, which
// keeps this file (and its tests) free of zod and the bundler.
// Explicit .ts: this is a RUNTIME import and tools/test_progress.ts runs
// this file through plain node, which won't resolve extensionless
// relative paths. Vite and tsc both accept the extension, so it costs
// nothing and keeps the module testable without a bundler -- the same
// convention analyse.ts follows.
import { allItemsChecked } from "../model.ts";

const KEY = "waveform_progress_v2";
const LEGACY_KEY = "waveform_progress_v1";

export interface ModuleProgress {
  theory?: boolean;
  examples?: boolean;
  /** checklist item id -> ticked */
  checks?: Record<string, boolean>;
  /** question index -> chosen option index */
  quizAnswers?: Record<number, number>;
  quizScore?: number;
  lastSeen?: string; // ISO timestamp
}

export type ProgressMap = Record<string, ModuleProgress>;

export interface ProgressFile {
  version: 2;
  exportedAt: string;
  modules: ProgressMap;
}

/* ---------- load / save ---------- */

function readRaw(key: string): unknown {
  try {
    const s = localStorage.getItem(key);
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
}

/**
 * v1 stored checklist ticks as flat `cw_<item>` keys alongside a
 * `coursework` boolean. Lift those into `checks` so existing progress
 * carries over rather than silently resetting.
 */
function migrateV1(v1: Record<string, Record<string, unknown>>): ProgressMap {
  const out: ProgressMap = {};
  for (const [modId, p] of Object.entries(v1)) {
    if (!p || typeof p !== "object") continue;
    const checks: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(p)) {
      if (k.startsWith("cw_") && typeof v === "boolean") checks[k.slice(3)] = v;
    }
    out[modId] = {
      theory: Boolean(p.theory),
      examples: Boolean(p.examples),
      checks,
      quizAnswers: (p.quizAnswers as Record<number, number>) ?? {},
      quizScore: typeof p.quizScore === "number" ? p.quizScore : undefined,
    };
  }
  return out;
}

export function load(): ProgressMap {
  const cur = readRaw(KEY);
  if (cur && typeof cur === "object") return cur as ProgressMap;

  const legacy = readRaw(LEGACY_KEY);
  if (legacy && typeof legacy === "object") {
    const migrated = migrateV1(legacy as Record<string, Record<string, unknown>>);
    save(migrated);
    return migrated;
  }
  return {};
}

export function save(p: ProgressMap): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage unavailable (private mode, quota) — progress just won't persist */
  }
  mirrorToDisk(p);
}

/* ---------- disk mirror ---------- */

/*
 * localStorage stays the live store: it is synchronous, needs no helper
 * running, and every read path in the app already assumes it. Disk is a
 * MIRROR, written after each save, so that clearing a browser cache
 * doesn't end a multi-month course.
 *
 * Deliberately one-directional in normal use. Two-way sync would need
 * conflict resolution between a browser and a file that can both change,
 * and getting that subtly wrong silently loses work — a much worse
 * failure than the one it would fix.
 */

const DISK_URL = "/api/progress";
const MIRROR_DELAY_MS = 800;

let pending: ReturnType<typeof setTimeout> | undefined;

/** Write to disk, debounced. Best-effort: no helper, no mirror, no fuss. */
/*
 * Nothing may be written to disk until the disk has been READ.
 *
 * The mirror was overwritten with three `theory: true` flags and nothing
 * else, destroying checklist ticks and quiz scores for two finished
 * modules. The sequence: the app marks a tab as visited on mount and
 * saves; that save raced the asynchronous restore and won; local was no
 * longer empty, so chooseProgress kept it; and the thin state was
 * mirrored over the rich file.
 *
 * A mirror that can overwrite its source before reading it is not a
 * backup. This gate closes the window: saves during startup update
 * localStorage as usual and simply do not touch the file until the
 * restore has finished, one way or the other.
 */
let hydrated = false;

/** Called once the disk copy has been read, or established not to exist. */
export function markHydrated(): void {
  hydrated = true;
}

export function mirrorToDisk(p: ProgressMap): void {
  if (!hydrated) return;
  if (typeof fetch !== "function") return;
  if (pending !== undefined) clearTimeout(pending);
  pending = setTimeout(() => {
    pending = undefined;
    void fetch(DISK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ modules: p }),
    }).catch(() => {
      /* helper not running — localStorage still holds everything */
    });
  }, MIRROR_DELAY_MS);
}

/** The mirrored copy, or null if there isn't a usable one. */
export async function loadFromDisk(): Promise<ProgressMap | null> {
  if (typeof fetch !== "function") return null;
  try {
    const r = await fetch(DISK_URL, { cache: "no-store" });
    if (!r.ok) return null;
    const doc: unknown = await r.json();
    if (!doc || typeof doc !== "object") return null;
    const mods = (doc as { modules?: unknown }).modules;
    if (!mods || typeof mods !== "object") return null;
    return mods as ProgressMap;
  } catch {
    return null;
  }
}

/** Has anything actually been recorded? An empty object is not progress. */
export function isEmpty(p: ProgressMap | null | undefined): boolean {
  if (!p) return true;
  return Object.values(p).every(
    (m) =>
      !m ||
      (!m.theory &&
        !m.examples &&
        m.quizScore === undefined &&
        Object.keys(m.checks ?? {}).length === 0 &&
        Object.keys(m.quizAnswers ?? {}).length === 0),
  );
}

/**
 * Which copy to start from.
 *
 * The rule is deliberately blunt: the disk copy is adopted ONLY when
 * there is nothing local to lose. That covers the case this exists for --
 * a cleared cache, a new browser profile -- while making it impossible
 * for a stale file to overwrite work done in this browser.
 *
 * The cost is that two browsers won't merge; the last one to save wins
 * the file. Preferring the newer timestamp would look smarter and would
 * silently discard whichever session happened to be behind, which is the
 * failure worth avoiding.
 */
/*
 * At startup, take the union of what both stores know.
 *
 * The previous rule picked a winner: local if non-empty, else disk. That
 * is wrong whenever both hold something, which is exactly the case when
 * a browser has partial state and the file has the rest -- a new origin
 * (127.0.0.1 vs localhost have separate localStorage), a cleared cache
 * mid-course, or a save that raced the restore.
 *
 * Merging is monotonic: a tick, a visit or a higher score is never
 * removed by combining. That is the right bias for a learning record,
 * where the failure modes are asymmetric -- wrongly keeping a tick costs
 * a moment's confusion, wrongly dropping one costs an evening's work.
 *
 * This runs at startup only, so resetting a quiz still works within a
 * session: later saves replace, they do not merge.
 */
export function mergeProgress(a: ProgressMap, b: ProgressMap): ProgressMap {
  const out: ProgressMap = { ...a };
  for (const [id, bm] of Object.entries(b)) {
    const am = out[id];
    if (!am) { out[id] = bm; continue; }
    out[id] = {
      ...am,
      theory: Boolean(am.theory || bm.theory),
      examples: Boolean(am.examples || bm.examples),
      checks: { ...(bm.checks ?? {}), ...(am.checks ?? {}) },
      quizAnswers:
        Object.keys(am.quizAnswers ?? {}).length >= Object.keys(bm.quizAnswers ?? {}).length
          ? am.quizAnswers
          : bm.quizAnswers,
      quizScore: Math.max(am.quizScore ?? 0, bm.quizScore ?? 0) || undefined,
    };
  }
  return out;
}

export function chooseProgress(
  local: ProgressMap,
  disk: ProgressMap | null,
): ProgressMap {
  if (!disk || isEmpty(disk)) return local;
  if (isEmpty(local)) return disk;
  return mergeProgress(local, disk);
}

/* ---------- derived state ---------- */

export function moduleOf(p: ProgressMap, id: string): ModuleProgress {
  return p[id] ?? {};
}

/** True when every checklist item the module declares has been ticked. */
export function courseworkDone(p: ProgressMap, mod: Module): boolean {
  return allItemsChecked(mod, moduleOf(p, mod.id).checks);
}

export const QUIZ_PASS_MARK = 4;

export function quizPassed(p: ProgressMap, mod: Module): boolean {
  return (moduleOf(p, mod.id).quizScore ?? 0) >= QUIZ_PASS_MARK;
}

export type LaneState = "low" | "progress-available" | "progress" | "high";

export function moduleState(p: ProgressMap, mod: Module): LaneState {
  if (mod.state === "todo") return "low";
  if (courseworkDone(p, mod) && quizPassed(p, mod)) return "high";
  const mp = moduleOf(p, mod.id);
  if (mp.theory || mp.examples || Object.keys(mp.checks ?? {}).length > 0) return "progress";
  return "progress-available";
}

/** Modules where the quiz was attempted but not passed — feeds the review view. */
export function weakModules(p: ProgressMap, mods: Module[]): Module[] {
  return mods.filter((m) => {
    const mp = moduleOf(p, m.id);
    const attempted = Object.keys(mp.quizAnswers ?? {}).length > 0;
    return attempted && (mp.quizScore ?? 0) < QUIZ_PASS_MARK;
  });
}

/* ---------- export / import ---------- */

export function exportProgress(p: ProgressMap): string {
  const file: ProgressFile = {
    version: 2,
    exportedAt: new Date().toISOString(),
    modules: p,
  };
  return JSON.stringify(file, null, 2);
}

export function importProgress(json: string): ProgressMap {
  const parsed = JSON.parse(json) as Partial<ProgressFile>;
  if (parsed?.version !== 2 || typeof parsed.modules !== "object" || !parsed.modules) {
    throw new Error("Not a Waveform progress file (expected version 2).");
  }
  return parsed.modules;
}
