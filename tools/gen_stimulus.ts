/* ============================================================
   gen_stimulus.ts — write every generated stimulus testbench.

       npm run gen:stimulus

   Reads the stimulus blocks declared in src/content and regenerates the
   .vhd file each one names, using that block's default settings.

   WHY IT READS CONTENT RATHER THAN ITS OWN TABLE
   ----------------------------------------------
   The app can regenerate these files too, from the same blocks. If this
   script kept a private list of port names and widths, the two would be
   free to disagree, and the symptom would be an elaboration error in a
   file nobody edited. That is the same failure this project has already
   had twice: code listings drifting from the .vhd on disk, and test
   fixtures drifting from the testbenches they imitate. One declaration,
   two consumers.

   Run this after a fresh clone, or after changing a block's defaults, so
   what is committed matches what the app would produce.
   ============================================================ */

import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { MODULES } from "../src/content/index.ts";
import type { Block } from "../src/schema.ts";
import { shape, quantiseToCodes, emitTestbench } from "../src/lib/stimulus.ts";
import { Q } from "../src/lib/fixed.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
type StimulusBlock = Extract<Block, { kind: "stimulus" }>;

const EXERCISES: Record<string, { files: string[] }> = JSON.parse(
  readFileSync(join(ROOT, "exercises.json"), "utf8"),
);

let wrote = 0;
let problems = 0;

for (const mod of MODULES) {
  const blocks = [...mod.theory, ...mod.examples, ...mod.coursework]
    .filter((b): b is StimulusBlock => b.kind === "stimulus");

  for (const b of blocks) {
    // The helper will only write a file that belongs to the exercise, so
    // a block naming a path outside that list produces something this
    // script can generate and the app cannot. Catch it here rather than
    // as a 400 in the browser.
    const files = EXERCISES[b.exercise]?.files ?? [];
    if (!files.includes(b.file)) {
      console.log(`  ${mod.id}  ${b.exercise}`);
      console.log(`     PROBLEM  ${b.file} is not in that exercise's file list,`);
      console.log(`              so the app would not be allowed to write it.`);
      problems++;
      continue;
    }

    const norm = shape({
      shape: b.shape, n: b.samples, amplitude: b.amplitude,
      cycles: b.cycles, endCycles: b.endCycles, seed: b.seed,
    });
    const codes = quantiseToCodes(norm, Q(b.inputWidth, 0));
    const vhdl = emitTestbench({
      entity: b.entity, dut: b.dut, generics: b.generics,
      clockPort: b.clockPort,
      inputPort: b.inputPort, inputWidth: b.inputWidth,
      outputPort: b.outputPort, outputWidth: b.outputWidth,
      resetPort: b.resetPort,
      validPort: b.validPort,
      samples: codes,
      description:
        `${b.samples}-sample ${b.shape} at ${Math.round(b.amplitude * 100)}% ` +
        `of full scale, driving ${b.dut}.`,
    });

    const full = join(ROOT, b.file);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, vhdl, "utf8");
    const peak = Math.max(...codes.map(Math.abs));
    console.log(`  ${mod.id}  ${b.file}`);
    console.log(
      `     ${b.shape}, ${codes.length} samples, peak code ${peak} ` +
      `of ${Math.pow(2, b.inputWidth - 1) - 1}`,
    );
    wrote++;
  }
}

console.log(`\n${wrote} testbench(es) written, ${problems} problem(s).`);
process.exit(problems ? 1 : 0);
