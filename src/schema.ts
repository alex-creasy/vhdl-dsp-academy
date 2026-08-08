/* ============================================================
   schema.ts — the shape of a module, enforced.

   WHY THIS FILE EXISTS
   --------------------
   In the v1 app, a module was a bag of HTML strings. Everything with
   meaning — a code listing, a checklist item, a visual, a runnable
   exercise — was encoded as markup and recovered later by querying the
   DOM. That had two costs:

     1. Bugs that types would have caught. wireChecklist() hardcoded
        Module 1's four checklist item names and applied them to every
        module, so 19 of 20 modules could never be marked complete. The
        item names existed only inside HTML strings, so nothing could
        check them against anything.

     2. No fault isolation. All 20 modules lived in one 408 KB file, so
        a single unbalanced backtick in Module 14's prose was a syntax
        error that blanked the entire app.

   Here, anything with semantics is data. Prose stays as HTML because
   prose genuinely is just prose — but a checklist is a list of items
   with ids, a code listing is a reference to a file on disk, and a
   quiz question knows how many options it has. The old checklist bug
   is now unrepresentable: completion is derived from the same array
   the UI renders from.
   ============================================================ */

import { z } from "zod";

/* ---------- shared ---------- */

/** Slug used for ids: lowercase alphanumeric plus underscore/dash. */
const Slug = z
  .string()
  .min(1)
  .regex(/^[a-z0-9_-]+$/, "must be lowercase alphanumeric, _ or - only");

/** A repo-relative path to a real file, e.g. modules/01-.../ex1.vhd */
const RepoPath = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9_./-]+$/, "must be a repo-relative path with no spaces")
  .refine((p) => !p.startsWith("/") && !p.includes(".."), {
    message: "must be repo-relative and must not contain '..'",
  });

/* ---------- blocks ---------- */

export const CalloutTone = z.enum([
  "note", // neutral aside / Vivado connection
  "foundation", // background for someone new to the topic
  "stretch", // optional extension work
  "warn", // common trap
]);
export type CalloutTone = z.infer<typeof CalloutTone>;

const ProseBlock = z.object({
  kind: z.literal("prose"),
  html: z.string().min(1),
});

const HeadingBlock = z.object({
  kind: z.literal("heading"),
  text: z.string().min(1),
  level: z.union([z.literal(2), z.literal(3)]).default(2),
});

const CalloutBlock = z.object({
  kind: z.literal("callout"),
  tone: CalloutTone.default("note"),
  label: z.string().min(1).optional(),
  html: z.string().min(1),
});

/**
 * A code listing. Either it points at a real file on disk (`file`) — in
 * which case the source is read from that single copy at build time — or
 * it carries an inline `source` for illustrative snippets that have no
 * on-disk counterpart. Never both: that ambiguity is exactly how the v1
 * app ended up with 7 listings that had silently drifted from the files
 * the RUN button actually compiles.
 */
// Kept as a plain ZodObject: z.discriminatedUnion() only accepts objects,
// and .refine() would wrap this in a ZodEffects. The cross-field rules are
// applied by validateModule() instead — see the note on Block below.
const CodeBlock = z.object({
  kind: z.literal("code"),
  file: RepoPath.optional(),
  name: z.string().min(1).optional(),
  source: z.string().min(1).optional(),
  lang: z.enum(["vhdl", "tcl", "bat", "text"]).default("vhdl"),
  caption: z.string().optional(),
});

const VizBlock = z.object({
  kind: z.literal("viz"),
  viz: z.string().min(1), // key into VIZ_RENDERERS (validated against visuals.js)
  config: z.record(z.unknown()).default({}),
  title: z.string().optional(),
  caption: z.string().optional(),
});

const FigureBlock = z.object({
  kind: z.literal("figure"),
  svg: z.string().min(1),
  caption: z.string().optional(),
});

const FileRefBlock = z.object({
  kind: z.literal("fileRef"),
  label: z.string().optional(),
  files: z.array(z.object({ path: RepoPath, note: z.string().optional() })).min(1),
});

/** Renders the RUN SIMULATION / RUN + WAVEFORM controls for one exercise. */
const RunBlock = z.object({
  kind: z.literal("run"),
  exercise: Slug, // must exist in the exercise registry
  label: z.string().default("Simulate this example"),
});

/**
 * The checklist that gates coursework completion.
 * Items carry explicit ids, so "is this module complete?" is answered by
 * the same data the UI renders — not by a hardcoded list somewhere else.
 */
const ChecklistBlock = z.object({
  kind: z.literal("checklist"),
  items: z
    .array(z.object({ id: Slug, label: z.string().min(1) }))
    .min(1)
    .refine((items) => new Set(items.map((i) => i.id)).size === items.length, {
      message: "checklist item ids must be unique within a module",
    }),
});

/**
 * Compare a simulated signal against an ideal model.
 *
 * Everything the comparison needs that the VCD can't supply: which
 * signal is the clock, which the stimulus, which the output, how to read
 * their bits as numbers, and which model they should match. The stimulus
 * VALUES are not declared -- they're read from the simulation, so this
 * can't drift from what the testbench actually drives.
 */
const AnalysisBlock = z.object({
  kind: z.literal("analysis"),
  /** Exercise whose VCD this analyses. Must be run with waveforms on. */
  exercise: Slug,
  clock: z.string().min(1).default("clk"),
  input: z.string().min(1),
  output: z.string().min(1),
  /** Fractional bits; width and signedness come from the VCD. */
  inputFracBits: z.number().int().min(0).default(0),
  outputFracBits: z.number().int().min(0).default(0),
  /**
   * Which reference model, and its parameters. Keyed rather than a
   * function so content stays plain data.
   */
  model: z.discriminatedUnion("fn", [
    z.object({ fn: z.literal("fir"), coefficients: z.array(z.number()).min(1) }),
    z.object({ fn: z.literal("iirLeaky"), alpha: z.number().positive().max(1) }),
    z.object({ fn: z.literal("cicDecimate"), rate: z.number().int().min(2) }),
    z.object({ fn: z.literal("runningSum") }),
  ]),
  /**
   * Reset signal name. The comparison starts on the first edge after
   * this was last asserted -- the design was held still through those
   * cycles and the model was not, so including them offsets everything
   * that follows.
   */
  reset: z.string().min(1).optional(),
  resetActiveLow: z.boolean().default(false),
  /**
   * Output-valid strobe. Anything that decimates holds stale data
   * between outputs, so without this the comparison reads mostly
   * garbage.
   */
  valid: z.string().min(1).optional(),
  validActiveLow: z.boolean().default(false),
  /** Output lag in samples, for a pipelined design. */
  latency: z.number().int().min(0).default(0),
  /** Output sampling offset past the clock edge, in VCD time units. */
  skew: z.number().int().min(0).default(1000),
  /**
   * Input sampling offset. Defaults to 0 -- the input is read AT the
   * edge, because that's the value the flip-flop captures. Sampling it
   * late reads the stimulus a testbench drives for the NEXT cycle.
   */
  inputSkew: z.number().int().min(0).default(0),
  title: z.string().optional(),
  caption: z.string().optional(),
});

/**
 * A generated-stimulus panel: choose a signal, write a testbench, run it.
 *
 * Everything the generator needs lives HERE, in content, rather than in
 * the generator script. tools/gen_stimulus.ts reads these same
 * declarations, so the file it writes and the file the app writes cannot
 * disagree about which ports a design has -- the mistake this project
 * has now made twice in other forms (code listings drifting from disk,
 * fixtures drifting from testbenches).
 *
 * `file` must appear in the exercise's file list in exercises.json. That
 * is what lets the helper's existing save allowlist accept it without
 * widening: the app writes a known path in a known exercise, or nothing.
 */
const StimulusBlock = z.object({
  kind: z.literal("stimulus"),
  /** Exercise that compiles the generated testbench. */
  exercise: Slug,
  /** Where the generated testbench is written. Must be in `files`. */
  file: RepoPath,
  /** Entity name to emit, and the design it drives. */
  entity: z.string().min(1),
  dut: z.string().min(1),
  generics: z.array(z.tuple([z.string().min(1), z.number()])).default([]),
  clockPort: z.string().min(1).default("clk"),
  inputPort: z.string().min(1).default("x_in"),
  inputWidth: z.number().int().min(1).max(64),
  outputPort: z.string().min(1).default("y_out"),
  outputWidth: z.number().int().min(1).max(64),
  resetPort: z.string().min(1).optional(),
  /**
   * Output-valid strobe on the DUT, mapped so it reaches the VCD.
   *
   * Needed by anything that decimates or takes multiple cycles per
   * result. Omitting it is legal VHDL -- an unassociated output port is
   * just unconnected -- which means the testbench still elaborates and
   * still runs, and the analysis block that references the strobe
   * silently has nothing to gate on.
   */
  validPort: z.string().min(1).optional(),
  /** Opening settings; the panel lets you change them. */
  shape: z.enum(["impulse", "step", "ramp", "sine", "chirp", "prbs"]).default("chirp"),
  // Capped at 4096: every sample is a clock cycle and a VCD row, and an
  // unbounded box would let a stray keystroke produce a simulation that
  // takes minutes and a waveform too big to load.
  samples: z.number().int().min(2).max(4096).default(512),
  amplitude: z.number().min(0).max(1).default(0.9),
  cycles: z.number().min(0).default(1),
  endCycles: z.number().min(0).default(200),
  seed: z.number().int().min(0).default(1),
  title: z.string().optional(),
  caption: z.string().optional(),
});

const SolutionBlock = z.object({
  kind: z.literal("solution"),
  html: z.string().min(1),
  files: z.array(RepoPath).default([]),
});

export const Block = z.discriminatedUnion("kind", [
  ProseBlock,
  HeadingBlock,
  CalloutBlock,
  // CodeBlock's "exactly one of file|source" rule can't live on the schema
  // itself (a .refine() would make it a ZodEffects, which
  // discriminatedUnion rejects), so validateModule() enforces it.
  CodeBlock,
  VizBlock,
  FigureBlock,
  FileRefBlock,
  RunBlock,
  ChecklistBlock,
  SolutionBlock,
  AnalysisBlock,
  StimulusBlock,
]);
export type Block = z.infer<typeof Block>;

/* ---------- quiz ---------- */

export const QuizQuestion = z
  .object({
    q: z.string().min(1),
    options: z.array(z.string().min(1)).min(2).max(6),
    correct: z.number().int().nonnegative(),
    explain: z.string().optional(),
  })
  .refine((v) => v.correct < v.options.length, {
    message: "`correct` must be a valid index into `options`",
    path: ["correct"],
  });
export type QuizQuestion = z.infer<typeof QuizQuestion>;

/* ---------- module ---------- */

export const ModuleGroup = z.enum([
  "FPGA FUNDAMENTALS",
  "FOUNDATIONS",
  "BUILDING BLOCKS",
  "DSP CORE",
  "INTEGRATION",
  "CAPSTONE",
  "EMBEDDED INTERFACES",
  "ROADMAP",
]);
export type ModuleGroup = z.infer<typeof ModuleGroup>;

export const Module = z.object({
  id: z.string().regex(/^m\d{2}$/, "id must look like m01"),
  index: z.number().int().min(1).max(99),
  group: ModuleGroup,
  title: z.string().min(1),
  tagline: z.string().min(1),
  /** "built" renders content; "todo" renders the roadmap placeholder. */
  state: z.enum(["built", "todo"]).default("built"),
  theory: z.array(Block).default([]),
  examples: z.array(Block).default([]),
  coursework: z.array(Block).default([]),
  quiz: z.array(QuizQuestion).default([]),
});
/**
 * The parsed module: every `.default()` has been applied, so `state`,
 * `lang`, `config` and friends are always present. This is what the app
 * and the helpers in model.ts consume.
 */
export type Module = z.infer<typeof Module>;

/**
 * The *authored* module, as written in src/content/mNN.ts.
 *
 * z.infer describes a module after parsing, which makes every field with
 * a `.default()` required — correct for consumers, wrong for authors, who
 * shouldn't have to write `state: "built"` or `lang: "vhdl"` on every
 * block just to satisfy the compiler. z.input is the pre-parse view, so
 * defaults are optional. Content files annotate with this; validateModule
 * turns it into a Module.
 */
export type ModuleInput = z.input<typeof Module>;

/* ---------- helpers ---------- */

// Queries over content live in model.ts, which has no runtime deps so it
// can be tested without zod or a bundler. Re-exported here so callers
// have one import site.
export {
  allBlocks,
  checklistItems,
  referencedExercises,
  referencedFiles,
  referencedVisuals,
  allItemsChecked,
} from "./model.ts";

/**
 * Parse + validate one module, re-applying the cross-field code-block
 * rules that discriminatedUnion drops (see the note on Block above).
 */
export function validateModule(raw: unknown): Module {
  const mod = Module.parse(raw);
  const all = [...mod.theory, ...mod.examples, ...mod.coursework];
  all.forEach((b, i) => {
    if (b.kind !== "code") return;
    const where = `${mod.id} block ${i} (code)`;
    if (Boolean(b.file) === Boolean(b.source)) {
      throw new Error(`${where}: provide exactly one of \`file\` or \`source\``);
    }
    if (!b.file && !b.name) {
      throw new Error(`${where}: inline \`source\` needs a \`name\``);
    }
  });
  return mod;
}
