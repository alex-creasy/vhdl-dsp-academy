/* ============================================================
   content/index.ts — the module registry.

   Modules 1-20 are migrated. m01 was written against the schema by
   hand; m02-m20 were converted from the legacy app.js by
   tools/migrate_module.py and checked against the original by
   tools/verify_migration.py, which asserts that every word of prose,
   every code listing, checklist item and quiz answer survived.

   All are ordinary TypeScript from here on — edit them directly.
   Re-running the converter would overwrite them.
   ============================================================ */

import type { Module, ModuleGroup } from "../schema.ts";
import { validateModule } from "../schema.ts";

import m01 from "./m01.ts";
import m02 from "./m02.ts";
import m03 from "./m03.ts";
import m04 from "./m04.ts";
import m05 from "./m05.ts";
import m06 from "./m06.ts";
import m07 from "./m07.ts";
import m08 from "./m08.ts";
import m09 from "./m09.ts";
import m10 from "./m10.ts";
import m11 from "./m11.ts";
import m12 from "./m12.ts";
import m13 from "./m13.ts";
import m14 from "./m14.ts";
import m15 from "./m15.ts";
import m16 from "./m16.ts";
import m17 from "./m17.ts";
import m18 from "./m18.ts";
import m19 from "./m19.ts";
import m20 from "./m20.ts";
import m22 from "./m22.ts";
import m23 from "./m23.ts";
import m21 from "./m21.ts";
import m24 from "./m24.ts";
import m25 from "./m25.ts";
import m26 from "./m26.ts";
import m27 from "./m27.ts";

/* ---------- migrated ---------- */

const MIGRATED: Module[] = [
  m01, m02, m03, m04, m05, m06, m07, m08, m09, m10,
  m11, m12, m13, m14, m15, m16, m17, m18, m19, m20,
  m21, m22, m23, m24, m25, m26, m27,
].map(validateModule);

/* ---------- roadmap (no content yet) ---------- */

interface Stub {
  id: string;
  index: number;
  group: ModuleGroup;
  title: string;
}

// Nothing pending: M21, the last roadmap entry, is built.
const PENDING: Stub[] = [];

const STUBS: Module[] = PENDING.map((s) => ({
  ...s,
  tagline: "",
  state: "todo" as const,
  theory: [],
  examples: [],
  coursework: [],
  quiz: [],
}));

/* ---------- assembled ---------- */

export const MODULES: Module[] = [...MIGRATED, ...STUBS].sort((a, b) => a.index - b.index);

export const MODULE_BY_ID: Record<string, Module> = Object.fromEntries(
  MODULES.map((m) => [m.id, m]),
);

/** True when a module has real content (not a roadmap placeholder). */
export function isBuilt(m: Module): boolean {
  return m.state === "built";
}

export const GROUP_ORDER: ModuleGroup[] = [
  // First, because everything else is a consequence of it. The audit
  // that prompted this module found "LUT" mentioned in 21 of 25 modules
  // and explained in none.
  "FPGA FUNDAMENTALS",
  "FOUNDATIONS",
  // Memory sits between the language foundations and the DSP work
  // because M09 and M15 both assume it. Added as a new group rather than
  // renumbering: module ids appear in exercises.json, in 56 exercise
  // keys, in generated file paths and in saved progress, and reordering
  // for tidiness is not worth migrating all of that.
  "BUILDING BLOCKS",
  "DSP CORE",
  "INTEGRATION",
  "CAPSTONE",
  "EMBEDDED INTERFACES",
  "ROADMAP",
];

export function modulesByGroup(): [ModuleGroup, Module[]][] {
  return GROUP_ORDER.map(
    (g) => [g, MODULES.filter((m) => m.group === g)] as [ModuleGroup, Module[]],
  ).filter(([, ms]) => ms.length > 0);
}
