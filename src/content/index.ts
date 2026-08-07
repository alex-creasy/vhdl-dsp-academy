/* ============================================================
   content/index.ts — the module registry.

   Migration state: modules move here one at a time. Anything not yet
   migrated is declared as a stub so the syllabus stays complete and the
   sidebar looks right, and the legacy app (index.html) remains the place
   to read those modules until they're moved.

   To migrate a module: create src/content/mNN.ts, import it here, and
   replace its stub entry. `npm run check` validates the result.
   ============================================================ */

// Relative, not the `~` alias: this module is loaded both by Vite and by
// tools/validate_content.ts under tsx, and relative paths resolve in both
// without depending on tsconfig path mapping being honoured.
import type { Module, ModuleGroup } from "../schema";
import { validateModule } from "../schema";

import m01 from "./m01";

/* ---------- migrated ---------- */

const MIGRATED: Module[] = [m01].map(validateModule);

/* ---------- not yet migrated ---------- */

interface Stub {
  id: string;
  index: number;
  group: ModuleGroup;
  title: string;
}

const PENDING: Stub[] = [
  { id: "m02", index: 2, group: "FOUNDATIONS", title: "Processes, Signals & Sequential Logic" },
  { id: "m03", index: 3, group: "FOUNDATIONS", title: "Finite State Machines" },
  { id: "m04", index: 4, group: "FOUNDATIONS", title: "Testbenches & Verification" },
  { id: "m05", index: 5, group: "DSP CORE", title: "Fixed-Point Arithmetic" },
  { id: "m06", index: 6, group: "DSP CORE", title: "MAC Units & Pipelining" },
  { id: "m07", index: 7, group: "DSP CORE", title: "FIR Filters" },
  { id: "m08", index: 8, group: "DSP CORE", title: "IIR Filters" },
  { id: "m09", index: 9, group: "DSP CORE", title: "CIC Filters & Decimation" },
  { id: "m10", index: 10, group: "DSP CORE", title: "CORDIC & FFT" },
  { id: "m11", index: 11, group: "INTEGRATION", title: "Clock Domain Crossing" },
  { id: "m12", index: 12, group: "INTEGRATION", title: "AXI4-Stream Interfaces" },
  { id: "m13", index: 13, group: "INTEGRATION", title: "Stimulus Generation" },
  { id: "m14", index: 14, group: "INTEGRATION", title: "QPSK Modulation" },
  { id: "m15", index: 15, group: "CAPSTONE", title: "Resource-Shared, FSM-Controlled Filter" },
  { id: "m16", index: 16, group: "EMBEDDED INTERFACES", title: "UART Communication" },
  { id: "m17", index: 17, group: "EMBEDDED INTERFACES", title: "GPIO Interfacing" },
  { id: "m18", index: 18, group: "EMBEDDED INTERFACES", title: "SPI Communication" },
  { id: "m19", index: 19, group: "EMBEDDED INTERFACES", title: "I2C Communication" },
  { id: "m20", index: 20, group: "EMBEDDED INTERFACES", title: "PWM Generation" },
  { id: "m21", index: 21, group: "ROADMAP", title: "2D Convolution / Image Processing" },
];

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

/** True when a module has real content (not a migration stub). */
export function isBuilt(m: Module): boolean {
  return m.state === "built";
}

export const GROUP_ORDER: ModuleGroup[] = [
  "FOUNDATIONS",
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
