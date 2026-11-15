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
    if (!answered) {
      // No answers means nothing to reinterpret, so nothing to tell the
      // reader about. This is the state RESET leaves behind -- it used to
      // store `quizScore: 0` with no stamp, which this function then
      // reported as "the questions have changed since you took it" on the
      // next load, about a quiz the reader had cleared on purpose. A
      // leftover score with no answers is tidied away silently.
      if (mp.quizScore !== undefined || mp.quizStamp !== undefined) {
        out[mod.id] = { ...mp, quizScore: undefined, quizStamp: undefined };
      }
      continue;
    }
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

/** A plain object keyed by module id -- not null, not an array. */
export function isProgressMap(v: unknown): v is ProgressMap {
  return Boolean(v) && typeof v === "object" && !Array.isArray(v);
}

export function load(): ProgressMap {
  const cur = readRaw(KEY);
  if (isProgressMap(cur)) return cur;

  const legacy = readRaw(LEGACY_KEY);
  if (isProgressMap(legacy)) {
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
let pendingBody: string | undefined;

function postMirror(body: string, keepalive = false): void {
  void fetch(DISK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    // keepalive lets the request outlive the page, which is the whole
    // point of the pagehide flush below.
    keepalive,
  }).catch(() => {
    /* helper not running — localStorage still holds everything */
  });
}

/**
 * Send a write that is still waiting out its debounce, now.
 *
 * Without this, closing the tab within MIRROR_DELAY_MS of the last tick
 * cancelled the timer with the page, and that tick never reached disk.
 * fetch(keepalive) rather than sendBeacon: the helper requires
 * application/json, and Chrome refuses sendBeacon with that type.
 */
export function flushMirror(): void {
  if (pending === undefined || pendingBody === undefined) return;
  clearTimeout(pending);
  pending = undefined;
  const body = pendingBody;
  pendingBody = undefined;
  postMirror(body, true);
}

if (typeof addEventListener === "function") {
  addEventListener("pagehide", flushMirror);
}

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
  pendingBody = JSON.stringify({ modules: p });
  pending = setTimeout(() => {
    pending = undefined;
    const body = pendingBody;
    pendingBody = undefined;
    if (body !== undefined) postMirror(body);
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
    return isProgressMap(mods) ? mods : null;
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

/*
 * At startup, take the union of what both stores know.
 *
 * Picking a single winner (local if non-empty, else disk) is wrong
 * whenever both hold something, which is exactly the case when a browser
 * has partial state and the file has the rest -- a new origin (127.0.0.1
 * vs localhost have separate localStorage), a cleared cache mid-course,
 * or a save that raced the restore.
 *
 * Visits and checklist ticks merge monotonically: a tick on either side
 * survives. That is the right bias for a learning record, where wrongly
 * keeping a tick costs a moment's confusion and wrongly dropping one
 * costs an evening's work.
 *
 * A quiz attempt is different: answers and stamp are one unit and come
 * from ONE side, never assembled from two attempts. Which side:
 *
 *   1. one whose answers belong to the quiz as it is now (`currentStamp`);
 *   2. otherwise one that has a stamp at all;
 *   3. otherwise the one with more answers.
 *
 * Rule 1 is what keeps a current attempt from losing to a longer stale
 * one. Count alone used to decide, so three pre-stamp answers in an old
 * progress.json beat one answer given this week -- and the stale three
 * were then discarded on load, taking the real one with them.
 *
 * This runs at startup only, so resetting a quiz still works within a
 * session: later saves replace, they do not merge.
 */
export function mergeProgress(
  a: ProgressMap,
  b: ProgressMap,
  currentStamp: (id: string) => string | undefined = () => undefined,
): ProgressMap {
  const out: ProgressMap = { ...a };
  for (const [id, bm] of Object.entries(b)) {
    const am = out[id];
    if (!am) { out[id] = bm; continue; }
    const checks: Record<string, boolean> = { ...(am.checks ?? {}) };
    for (const [k, v] of Object.entries(bm.checks ?? {})) checks[k] = Boolean(checks[k] || v);
    const want = currentStamp(id);
    // Compared element by element; the stored score only breaks a tie.
    const rank = (m: ModuleProgress): number[] => {
      const n = Object.keys(m.quizAnswers ?? {}).length;
      return [n > 0 && want !== undefined && m.quizStamp === want ? 1 : 0,
              n > 0 && m.quizStamp !== undefined ? 1 : 0, n, m.quizScore ?? 0];
    };
    const ra = rank(am), rb = rank(bm);
    const k = ra.findIndex((v, i) => v !== rb[i]);
    const pickA = k === -1 || (ra[k] ?? 0) > (rb[k] ?? 0);
    const pick = pickA ? am : bm;
    out[id] = {
      ...am,
      theory: Boolean(am.theory || bm.theory),
      examples: Boolean(am.examples || bm.examples),
      checks,
      quizAnswers: pick.quizAnswers,
      quizScore: pick.quizScore,
      quizStamp: pick.quizStamp,
    };
  }
  return out;
}

export function chooseProgress(
  local: ProgressMap,
  disk: ProgressMap | null,
  currentStamp?: (id: string) => string | undefined,
): ProgressMap {
  if (!disk || isEmpty(disk)) return local;
  if (isEmpty(local)) return disk;
  return mergeProgress(local, disk, currentStamp);
}

/* ---------- derived state ---------- */

export function moduleOf(p: ProgressMap, id: string): ModuleProgress {
  return p[id] ?? {};
}

/** True when every checklist item the module declares has been ticked. */
export function courseworkDone(p: ProgressMap, mod: Module): boolean {
  return allItemsChecked(mod, moduleOf(p, mod.id).checks);
}

/**
 * Correct answers needed to pass a quiz of `n` questions: two thirds,
 * rounded up.
 *
 * It was a flat 4, written when every quiz had six questions. Quizzes now
 * run from 4 to 14, so "passed" meant 100% in M14 and 29% in M16. Two
 * thirds keeps six-question quizzes at exactly the old 4.
 */
export function passMark(n: number): number {
  return Math.max(1, Math.ceil((n * 2) / 3));
}

/**
 * Score derived from the answers and the CURRENT answer key.
 *
 * The stored quizScore is not trusted for anything. It was only
 * recomputed when an answer was given, so correcting a wrong key in the
 * content -- the review NEXT_STEPS asks for -- left every stored score
 * graded against the old key, and the sidebar disagreed with the quiz
 * page, which grades live. The stamp deliberately does not cover the
 * key: fixing a key should regrade answers, not throw them away.
 */
export function quizScoreOf(p: ProgressMap, mod: Pick<Module, "id" | "quiz">): number {
  const answers = moduleOf(p, mod.id).quizAnswers ?? {};
  return mod.quiz.reduce((n, q, i) => n + (answers[i] === q.correct ? 1 : 0), 0);
}

export function quizPassed(p: ProgressMap, mod: Module): boolean {
  return mod.quiz.length > 0 && quizScoreOf(p, mod) >= passMark(mod.quiz.length);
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
    return attempted && quizScoreOf(p, m) < passMark(m.quiz.length);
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
  if (parsed?.version !== 2 || !isProgressMap(parsed.modules)) {
    throw new Error("Not a Waveform progress file (expected version 2).");
  }
  // Callers must still pass the result through dropStaleQuizAnswers, as
  // app.tsx does for everything it loads: an exported file can be older
  // than the quiz it describes.
  return parsed.modules;
}
