/* ============================================================
   verify_analysis.ts — check every analysis block against REAL output.

       npm run verify:analysis

   WHY THIS EXISTS
   ---------------
   The analysis blocks make specific factual claims in their captions:
   that this filter matches its model exactly, that this one sits low by
   about an LSB because a shift truncates, that this accumulator diverges
   by exactly 32. Those claims are currently checked against fixtures I
   hand-built to mimic each testbench — which proves the comparison
   engine agrees with my arithmetic, not that it agrees with Vivado.

   A fixture is a second source of truth, and second sources drift. Edit
   a testbench's stimulus, change a generic, add a pipeline stage, and
   the fixture keeps passing while the app starts telling you something
   false about your own design.

   This closes that loop: for any exercise you have actually simulated,
   it runs the SAME configuration the app uses against the SAME VCD the
   app reads, and reports what comes out.

   It is not part of `npm run check`, because it depends on which
   simulations you happen to have run. Run it after simulating.
   ============================================================ */

import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { MODULES } from "../src/content/index.ts";
import type { Block, Module } from "../src/schema.ts";
import { parseVcd, type VcdSignal } from "../src/lib/vcd.ts";
import { Q, maxValue, resolution } from "../src/lib/fixed.ts";
import { fir, iirLeaky, cicDecimate, runningSum } from "../src/lib/reference.ts";
import { compare, latencyHint } from "../src/lib/analyse.ts";
import { verdictOf } from "../src/lib/plot.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

type AnalysisBlock = Extract<Block, { kind: "analysis" }>;

interface Exercise {
  snapshot: string;
  top: string;
  files: string[];
}

/* An exercise whose design is a coursework SKELETON has had its logic
 * deliberately removed for the learner to write. Its output is whatever
 * an unwritten design produces -- usually a flat zero -- so comparing it
 * against the reference model cannot succeed no matter how correct the
 * caption is.
 *
 * That distinction matters here more than anywhere. This tool exists to
 * catch captions that lie about real hardware. If it reported a skeleton
 * mismatch as a PROBLEM it would cry wolf on three of the eight blocks
 * permanently, and the one time it found a genuine caption error it
 * would look like more of the same. Three of these read a skeleton:
 * coursework_m09, stim_m09 and stim_m15.
 */
function isSkeleton(ex: Exercise): boolean {
  return (ex.files ?? []).some((f) => f.includes("skeleton"));
}

const EXERCISES: Record<string, Exercise> = JSON.parse(
  readFileSync(join(ROOT, "exercises.json"), "utf8"),
);

/* Where in the app each exercise is actually reachable.
 *
 * "not simulated yet" names the exercise KEY, which is the one thing that
 * does not appear anywhere in the UI. Knowing you need `ex1_iir_leaky`
 * does not tell you it lives under M08 -> Examples, and guessing wrong
 * costs a minute of simulation each time -- I sent someone to M08 ->
 * Coursework, which contains none of the three exercises M08's analysis
 * blocks read. So derive the location from the content and print it.
 */
interface Where { module: string; index: number; title: string; tab: string; kind: string; }

const WHERE: Record<string, Where> = {};
for (const m of MODULES) {
  for (const tab of ["theory", "examples", "coursework"] as const) {
    for (const b of m[tab] ?? []) {
      if ((b.kind === "run" || b.kind === "stimulus") && "exercise" in b) {
        WHERE[b.exercise as string] ??= {
          module: m.id, index: m.index, title: m.title, tab, kind: b.kind,
        };
      }
    }
  }
}

function whereToClick(key: string): string {
  const w = WHERE[key];
  if (!w) return "(not referenced by any module)";
  const tab = w.tab.charAt(0).toUpperCase() + w.tab.slice(1);
  const how = w.kind === "stimulus"
    ? "the stimulus panel -> GENERATE + RUN"
    : "RUN + WAVEFORM";
  return `${w.index}. ${w.title} -> ${tab} -> ${how}`;
}

function modelFn(m: AnalysisBlock["model"]): (x: number[]) => number[] {
  switch (m.fn) {
    case "fir": return (x) => fir(x, m.coefficients);
    case "iirLeaky": return (x) => iirLeaky(x, m.alpha);
    case "cicDecimate": return (x) => cicDecimate(x, m.rate);
    case "runningSum": return runningSum;
  }
}

function describe(m: AnalysisBlock["model"]): string {
  switch (m.fn) {
    case "fir": return `fir h=[${m.coefficients.join(",")}]`;
    case "iirLeaky": return `iirLeaky alpha=${m.alpha}`;
    case "cicDecimate": return `cic R=${m.rate}`;
    case "runningSum": return "runningSum";
  }
}

let problems = 0;
let notes = 0;
let checked = 0;
let skipped = 0;
let blocked = 0;
const waiting: string[] = [];

function fail(msg: string) { console.log(`     PROBLEM  ${msg}`); problems++; }
function note(msg: string) { console.log(`     note     ${msg}`); notes++; }

function verify(mod: Module, b: AnalysisBlock) {
  const label = `${mod.id}  ${b.exercise}`;
  const ex = EXERCISES[b.exercise];
  if (!ex) {
    console.log(`  ${label}`);
    fail(`no such exercise in exercises.json`);
    return;
  }

  if (isSkeleton(ex)) {
    console.log(
      `  ${label.padEnd(34)} needs your coursework first`,
    );
    console.log(
      `     -> the design is a skeleton, so its output is not the ` +
      `caption's subject yet`,
    );
    blocked++;
    return;
  }

  const vcdPath = join(ROOT, ".sim_work", `${ex.snapshot}.vcd`);
  if (!existsSync(vcdPath)) {
    console.log(`  ${label.padEnd(34)} not simulated yet`);
    console.log(`     -> ${whereToClick(b.exercise)}`);
    waiting.push(b.exercise);
    skipped++;
    return;
  }

  console.log(`  ${label.padEnd(34)} .sim_work/${ex.snapshot}.vcd`);
  checked++;

  const vcd = parseVcd(readFileSync(vcdPath, "utf8"));
  const find = (n: string): VcdSignal | undefined =>
    vcd.signals.find((s) => s.name === n);

  const needed = [b.clock, b.input, b.output];
  if (b.reset) needed.push(b.reset);
  if (b.valid) needed.push(b.valid);
  const missing = needed.filter((n) => !find(n));
  if (missing.length > 0) {
    fail(
      `signal(s) not in the waveform: ${missing.join(", ")}\n` +
      `              present: ${vcd.signals.map((s) => s.name).join(", ")}`,
    );
    return;
  }

  const yout = find(b.output)!;
  const outFormat = Q(yout.width, b.outputFracBits);
  const c = compare({
    clock: find(b.clock)!,
    input: find(b.input)!,
    output: yout,
    inputFormat: Q(find(b.input)!.width, b.inputFracBits),
    outputFormat: outFormat,
    model: modelFn(b.model),
    latency: b.latency,
    skew: b.skew,
    inputSkew: b.inputSkew,
    reset: b.reset ? { signal: find(b.reset)!, activeLow: b.resetActiveLow } : undefined,
    outputValid: b.valid
      ? { signal: find(b.valid)!, activeLow: b.validActiveLow }
      : undefined,
    fullScale: maxValue(outFormat),
  });

  const lsb = resolution(outFormat);
  const verdict = verdictOf(c.error.n, c.error.maxAbs);

  // Zero samples is the dangerous one: maxAbs reads 0, which by number
  // alone is a perfect match. It must never be reported as success.
  if (verdict === "empty") {
    // Two very different situations look identical by sample count, and
    // telling them apart matters: one is my configuration being wrong,
    // the other is the exercise not being done yet. Blaming the signal
    // names when the real answer is "the coursework skeleton is still a
    // list of TODOs" sends you debugging the wrong thing entirely.
    //
    // The discriminator is whether the DUT drove its output at all. A
    // design that never moves y_out produced nothing to compare; a
    // design that DOES move it while the strobe stays low is genuinely
    // mis-wired -- or mis-declared here.
    const idle = yout.changes.length <= 1;
    if (idle) {
      note(
        `the design never drives ${b.output} — coursework not implemented yet?`,
      );
    } else {
      fail(
        `${b.output} moves but no samples were selected — ` +
        `check the reset and valid declarations`,
      );
    }
    return;
  }

  const summary =
    verdict === "exact"
      ? `${c.error.n} samples · EXACT`
      : `${c.error.n} samples · max ${c.error.maxAbs.toPrecision(3)} ` +
        `(${(c.error.maxAbs / lsb).toFixed(2)} LSB) · rms ${c.error.rms.toPrecision(3)} ` +
        `· bias ${c.error.mean.toPrecision(2)}`;
  console.log(`     ${describe(b.model).padEnd(22)} ${summary}`);

  for (const w of c.warnings) note(w);

  // Not a failure: a real design may legitimately have latency the
  // content hasn't declared. But it changes what the panel claims, so
  // it should never pass unremarked. latencyHint only speaks when the
  // improvement is dramatic -- a merely-lower shift is arithmetic, not a
  // pipeline stage.
  const hint = latencyHint(c.measured, c.reference, b.latency, c.error.rms);
  if (hint) {
    note(
      `error would drop to ${hint.rms.toPrecision(3)} at latency ${hint.lag} ` +
      `(declared ${b.latency})`,
    );
  }
}

console.log("Verifying analysis blocks against simulator output\n");

for (const mod of MODULES) {
  const blocks = [...mod.theory, ...mod.examples, ...mod.coursework].filter(
    (b): b is AnalysisBlock => b.kind === "analysis",
  );
  for (const b of blocks) verify(mod, b);
}

console.log();
if (blocked > 0) {
  console.log(
    `${blocked} block(s) sit on a coursework skeleton and cannot be\n` +
    `checked until you have written that exercise. Their captions\n` +
    `describe a working design; an empty one will disagree with the\n` +
    `model no matter what the caption says.\n`,
  );
}
if (checked === 0 && skipped === 0) {
  console.log("Nothing left to check that does not need your coursework.");
} else if (checked === 0) {
  console.log(`No simulations to check (${skipped} block(s) waiting).`);
  // One line per PLACE, not per block: three of M08's blocks live on the
  // same page, and listing them separately makes four clicks look like
  // eight.
  const seen = new Set<string>();
  const places = waiting
    .map((k) => ({ k, text: whereToClick(k), idx: WHERE[k]?.index ?? 99 }))
    .filter(({ text }) => !seen.has(text) && seen.add(text))
    // By module number. Sorting the strings puts "15." before "7.".
    .sort((a, b) => a.idx - b.idx || a.text.localeCompare(b.text))
    .map(({ text }) => text);
  console.log(
    `\nThese are the pages to visit. Only a WAVEFORM run writes the\n` +
    `.vcd this reads -- a plain RUN SIMULATION does not:\n`,
  );
  for (const p of places) console.log(`  ${p}`);
} else {
  console.log(
    `${checked} checked, ${skipped} not simulated, ` +
    `${blocked} awaiting coursework, ` +
    `${problems} problem(s), ${notes} note(s).`,
  );
}
process.exit(problems ? 1 : 0);
