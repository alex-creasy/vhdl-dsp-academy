/* ============================================================
   exercises.ts — the runnable-exercise registry, typed.

   MIGRATION NOTE
   --------------
   exercises.json is currently GENERATED from the legacy app.js
   RUN_COMMANDS object by tools/sync_exercises.py, and it is what the
   Python helper allowlists against. So during the migration it stays
   the source of truth and this module just types it.

   Once every module has moved to src/content/, the direction reverses:
   content declares its own `run` blocks, and sync_exercises.py
   generates exercises.json from those instead. At that point the
   registry has one source rather than the three it has today
   (RUN_COMMANDS, exercises.json, run_test.bat).
   ============================================================ */

// Relative rather than root-absolute so this module resolves under plain
// Node (the validator) as well as Vite.
import raw from "../../exercises.json";

export interface Exercise {
  /** Zero-padded module number, e.g. "01". */
  module: string;
  label: string;
  /** Repo-relative paths, compile order significant. */
  files: string[];
  top: string;
  snapshot: string;
}

// Double cast: TS infers a precise literal type for the imported JSON,
// which has no direct overlap with the interface above.
export const EXERCISES: Record<string, Exercise> = raw as unknown as Record<string, Exercise>;

export function getExercise(key: string): Exercise | undefined {
  return EXERCISES[key];
}

export function exerciseKeys(): string[] {
  return Object.keys(EXERCISES);
}

/** Exercises belonging to a module id like "m01". */
export function exercisesForModule(moduleId: string): [string, Exercise][] {
  const num = moduleId.replace(/^m/, "");
  return Object.entries(EXERCISES).filter(([, e]) => e.module === num);
}
