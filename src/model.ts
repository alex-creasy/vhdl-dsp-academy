/* ============================================================
   model.ts — queries over module content. No runtime dependencies.

   Deliberately split from schema.ts. schema.ts owns *validation* and
   pulls in zod; this file owns *questions you ask about a module* and
   imports nothing at runtime (the type import below is erased at
   compile time).

   The split matters because these helpers are where correctness lives.
   `checklistItems` is the function that decides whether a module can be
   completed — the thing v1 got wrong by hardcoding Module 3's item names
   for all 20 modules. Keeping it dependency-free means it can be tested
   directly, without a bundler or a validation library in the way.
   ============================================================ */

import type { Block, Module } from "./schema.ts";

/** Every block in a module, across all three content tabs. */
export function allBlocks(mod: Module): Block[] {
  return [...mod.theory, ...mod.examples, ...mod.coursework];
}

/**
 * Every checklist item id the module declares.
 * This is the single definition of "what completing this module means".
 */
export function checklistItems(mod: Module): string[] {
  return mod.coursework
    .filter((b): b is Extract<Block, { kind: "checklist" }> => b.kind === "checklist")
    .flatMap((b) => b.items.map((i) => i.id));
}

/**
 * Every exercise key a module references.
 *
 * Three block kinds name one: `run` presses the button, `analysis` reads
 * that run's waveform, and `stimulus` writes a testbench into it. Adding
 * a fourth without adding it here would make the exercise look orphaned
 * to the verifier, which is how an exercise gets deleted out from under
 * working content.
 */
export function referencedExercises(mod: Module): string[] {
  return allBlocks(mod)
    .filter(
      (b): b is Extract<Block, { kind: "run" | "analysis" | "stimulus" }> =>
        b.kind === "run" || b.kind === "analysis" || b.kind === "stimulus",
    )
    .map((b) => b.exercise);
}

/** Every repo-relative file path a module points at. */
export function referencedFiles(mod: Module): string[] {
  const out: string[] = [];
  for (const b of allBlocks(mod)) {
    if (b.kind === "code" && b.file) out.push(b.file);
    else if (b.kind === "fileRef") out.push(...b.files.map((f) => f.path));
    else if (b.kind === "solution") out.push(...b.files);
  }
  return out;
}

/** Every visual kind a module uses. */
export function referencedVisuals(mod: Module): string[] {
  return allBlocks(mod)
    .filter((b): b is Extract<Block, { kind: "viz" }> => b.kind === "viz")
    .map((b) => b.viz);
}

/**
 * Is every declared checklist item ticked?
 *
 * A module with no declared items returns false rather than true: an
 * empty checklist means "completion was never defined here", and
 * vacuous truth would silently mark it done. The validator treats a
 * built module with no items as an error for the same reason.
 */
export function allItemsChecked(
  mod: Module,
  checks: Record<string, boolean> | undefined,
): boolean {
  const items = checklistItems(mod);
  if (items.length === 0) return false;
  const c = checks ?? {};
  return items.every((id) => c[id] === true);
}
