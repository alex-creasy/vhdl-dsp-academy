/* ============================================================
   test_model.ts — tests for the completion logic.

   Runs on plain Node with no install:

       node --experimental-strip-types tools/test_model.ts

   src/model.ts is deliberately dependency-free so this is possible.
   These tests exist because this is exactly where v1 went wrong: it
   decided "is this module complete?" from a hardcoded list of Module 1's
   checklist items, applied to all 20 modules, so 19 of them could never
   be completed and nothing caught it for the life of the project.
   ============================================================ */

import {
  checklistItems,
  referencedFiles,
  referencedExercises,
  referencedVisuals,
  allItemsChecked,
} from "../src/model.ts";
import type { Module, Block } from "../src/schema.ts";

let fails = 0;
function chk(name: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(
    `${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`}`,
  );
  if (!ok) fails++;
}

/** Minimal module carrying just the coursework blocks under test. */
function mod(id: string, coursework: Block[], extra: Partial<Module> = {}): Module {
  return {
    id,
    index: Number(id.slice(1)),
    group: "FOUNDATIONS",
    title: id,
    tagline: "",
    state: "built",
    theory: [],
    examples: [],
    coursework,
    quiz: [],
    ...extra,
  } as Module;
}

const checklist = (...ids: string[]): Block => ({
  kind: "checklist",
  items: ids.map((id) => ({ id, label: id })),
});

/* ---- the v1 regression, stated directly ---- */

// Two modules with completely different item names. In v1, module B's
// completion was tested against module A's item names, so B could never
// complete. Here each module is measured against its own items.
const modA = mod("m01", [checklist("half_adder", "full_adder", "ripple", "testbench")]);
const modB = mod("m17", [checklist("edge", "reset", "signals", "update")]);

chk("m01 declares its own items", checklistItems(modA), [
  "half_adder", "full_adder", "ripple", "testbench",
]);
chk("m17 declares its own items", checklistItems(modB), [
  "edge", "reset", "signals", "update",
]);

const allA = { half_adder: true, full_adder: true, ripple: true, testbench: true };
const allB = { edge: true, reset: true, signals: true, update: true };

chk("m01 complete when its own items are ticked", allItemsChecked(modA, allA), true);
chk("m17 complete when its own items are ticked", allItemsChecked(modB, allB), true);

// The exact v1 failure: m17 measured against m01's ticks.
chk("m17 NOT complete from m01's ticks", allItemsChecked(modB, allA), false);
chk("m01 NOT complete from m17's ticks", allItemsChecked(modA, allB), false);

/* ---- partial and edge cases ---- */

chk("partial ticks are incomplete", allItemsChecked(modB, { edge: true, reset: true }), false);
chk("no ticks at all", allItemsChecked(modB, {}), false);
chk("undefined checks map", allItemsChecked(modB, undefined), false);
chk(
  "explicit false counts as unticked",
  allItemsChecked(modB, { ...allB, update: false }),
  false,
);
chk(
  "extra unrelated ticks don't complete",
  allItemsChecked(modB, { ...allB, bogus: true }),
  true,
);

// A module with no checklist must NOT be vacuously complete — that would
// silently mark every un-migrated stub as done.
chk("empty checklist is never complete", allItemsChecked(mod("m99", []), {}), false);
chk("empty checklist yields no items", checklistItems(mod("m99", [])), []);

// Multiple checklist blocks in one tab should union.
chk(
  "multiple checklist blocks union",
  checklistItems(mod("m02", [checklist("a", "b"), checklist("c")])),
  ["a", "b", "c"],
);

/* ---- reference extraction ---- */

const rich = mod(
  "m03",
  [
    { kind: "code", file: "modules/x/a.vhd", lang: "vhdl" },
    { kind: "fileRef", files: [{ path: "modules/x/b.vhd" }, { path: "modules/x/c.vhd" }] },
    { kind: "solution", html: "<p>s</p>", files: ["modules/x/sol.vhd"] },
    { kind: "run", exercise: "ex1_thing", label: "Run" },
    checklist("done"),
  ],
  {
    theory: [
      { kind: "viz", viz: "gate", config: {} },
      { kind: "code", name: "inline.vhd", source: "-- inline", lang: "vhdl" },
    ],
  },
);

chk("referencedFiles covers code+fileRef+solution", referencedFiles(rich), [
  "modules/x/a.vhd",
  "modules/x/b.vhd",
  "modules/x/c.vhd",
  "modules/x/sol.vhd",
]);
chk("inline source contributes no file ref", referencedFiles(rich).includes("inline.vhd"), false);
chk("referencedExercises", referencedExercises(rich), ["ex1_thing"]);
chk("referencedVisuals spans tabs", referencedVisuals(rich), ["gate"]);

console.log(`\n${fails} failure(s).`);
process.exit(fails ? 1 : 0);
