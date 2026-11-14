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
  /**
   * Fingerprint of the quiz these answers were given to.
   *
   * A stored answer is an option INDEX, which means nothing on its own
   * — it is only an answer in combination with the list it indexed
   * into. In August every question's options were reordered to remove
   * a position tell (the right answer sat at index 1 in 214 of 241
   * questions). Stored answers were not migrated, so six modules of
   * genuinely correct answers silently became wrong ones: 31 of 36
   * started reporting as misses in the review page, and the stored
   * scores — which are only recomputed when an answer is given —
   * stayed at their old values for ever.
   *
   * Hence a stamp rather than a one-off cleanup. If the questions or
   * their options change at all, the stamp stops matching and the
   * answers are discarded instead of being silently reinterpreted.
   */
  quizStamp?: string;
  lastSeen?: string; // ISO timestamp
}

export type ProgressMap = Record<string, ModuleProgress>;

export interface ProgressFile {
  version: 2;
  exportedAt: string;
  modules: ProgressMap;
}

/* ---------- quiz fingerprints ---------- */

/**
 * A short, stable fingerprint of a module's quiz AS PRESENTED.
 *
 * Covers the question text and the full option list in order, because
 * all three can invalidate a stored answer: reword a question and it
 * is a different question; reorder the options and index 1 means
 * something else; edit an option's text and the reader was choosing
 * something other than what is there now.
 *
 * Not cryptographic and does not need to be — this distinguishes "the
 * quiz I answered" from "some other quiz", and a collision would
 * require two different quizzes hashing alike, which costs a stale
 * answer rather than anything worse.
 */
export function quizStamp(questions: { q: string; options: string[] }[]): string {
  const text = questions.map((q) => q.q + "\u0000" + q.options.join("\u0001")).join("\u0002");
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 + c, 0x85ebca6b) >>> 0;
  }
  return h1.toString(36) + "-" + h2.toString(36) + "-" + questions.length;
}

/**
 * Drop quiz answers that were given to a different version of the quiz.
 *
 * Applied on load, so it catches progress written before stamps
 * existed (no stamp at all) as well as progress whose quiz has since
 * been edited. Everything else in the module — theory, examples,
 * checklist ticks — is untouched: those are not index-based and stay
 * meaningful across a content edit.
 */
export function dropStaleQuizAnswers(
  p: ProgressMap,
  modules: { id: string; quiz: { q: string; options: string[] }[] }[],
): { progress: ProgressMap; cleared: string[] } {
  const cleared: string[] = [];
  const out: ProgressMap = { ...p };
  for (const mod of modules) {
    const mp = out[mod.id];
    if (!mp) continue;
    const answered = Object.keys(mp.quizAnswers ?? {}).length > 0;
    if (!answered && mp.quizScore === undefined) continue;
    const want = quizStamp(mod.quiz);
    if (mp.quizStamp === want) continue;
    out[mod.id] = { ...mp, quizAnswers: {}, quizScore: undefined, quizStamp: undefined };
    cleared.push(mod.id);
  }
  return { progress: out, cleared };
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
      // Answers, score and stamp travel as ONE unit, from one side.
      //
      // This used to take the answers from whichever side had more, the
      // score as the max of both, and the stamp from wherever the spread
      // left it -- three fields describing one quiz attempt, assembled
      // from two different attempts. A score that does not belong to
      // the answers beside it is precisely the inconsistency the stamp
      // exists to rule out, so the merge must not manufacture one.
      ...(() => {
        const na = Object.keys(am.quizAnswers ?? {}).length;
        const nb = Object.keys(bm.quizAnswers ?? {}).length;
        const pick =
          na !== nb ? (na > nb ? am : bm)
          : (am.quizScore ?? 0) >= (bm.quizScore ?? 0) ? am : bm;
        return {
          quizAnswers: pick.quizAnswers,
          quizScore: pick.quizScore,
          quizStamp: pick.quizStamp,
        };
      })(),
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
