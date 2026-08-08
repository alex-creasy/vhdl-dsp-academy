/* ============================================================
   gen_stimulus.ts — write the generated stimulus testbenches.

       npm run gen:stimulus

   Each target below names a design, the ports to drive, and the signal
   to drive into it. Running this rewrites the .vhd files under
   modules/<module>/generated/.

   WHY A FIXED TABLE RATHER THAN FREE-FORM ARGUMENTS
   -------------------------------------------------
   The generated file has to already exist and be listed in that
   exercise's file list in exercises.json, because that is what the
   helper's save allowlist checks. Keeping the targets here, in version
   control, means the set of writable paths stays static and known --
   the app can regenerate a stimulus without the server ever needing to
   accept a new path. The allowlist did not need widening for this
   feature, which is the strongest evidence it was drawn in the right
   place.

   The DUT port names and widths can't be inferred: nothing parses the
   VHDL. They're declared here and checked by the run itself -- a wrong
   port name is an elaboration error, loudly, not a silent mis-drive.
   ============================================================ */

import { writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { shape, quantiseToCodes, emitTestbench, type ShapeSpec } from "../src/lib/stimulus.ts";
import { Q } from "../src/lib/fixed.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

interface Target {
  out: string;
  entity: string;
  dut: string;
  generics?: [string, number][];
  inputPort: string;
  inputWidth: number;
  outputPort: string;
  outputWidth: number;
  resetPort?: string;
  spec: ShapeSpec;
  description: string;
}

const TARGETS: Target[] = [
  {
    out: "modules/07-fir-filters/generated/fir_stim_tb.vhd",
    entity: "fir_stim_tb",
    dut: "fir_generic",
    generics: [["NUM_TAPS", 3], ["DATA_WIDTH", 8], ["COEFF_WIDTH", 3]],
    inputPort: "x_in", inputWidth: 8,
    outputPort: "y_out", outputWidth: 14,
    // A chirp, because one run then covers the whole band. h=[1,2,1] is a
    // crude low-pass with a null at Nyquist, so the output should visibly
    // collapse toward the end of the sweep -- the filter's SHAPE, which
    // ten impulse samples cannot show.
    spec: { shape: "chirp", n: 512, cycles: 1, endCycles: 200, amplitude: 0.9 },
    description:
      "512-sample chirp sweeping 1 to 200 cycles at 90% of full scale. " +
      "h=[1,2,1] has a null at Nyquist, so the response should fade to " +
      "nothing as the sweep approaches it.",
  },
  {
    out: "modules/08-iir-filters/generated/iir_stim_tb.vhd",
    entity: "iir_stim_tb",
    dut: "iir_leaky_integrator",
    generics: [["DATA_WIDTH", 8], ["SHIFT", 2]],
    inputPort: "x_in", inputWidth: 8,
    outputPort: "y_out", outputWidth: 9,
    resetPort: "reset",
    // Full-scale noise: the worst case for a truncating IIR, because
    // every sample rounds down and the error accumulates through the
    // feedback path rather than staying local.
    spec: { shape: "prbs", n: 512, seed: 20260808, amplitude: 0.9 },
    description:
      "512 samples of full-scale pseudo-random noise, seeded so the run " +
      "reproduces exactly. A truncating IIR feeds its rounding error back " +
      "into itself, so the bias here should be clearly non-zero.",
  },
];

let wrote = 0;
for (const t of TARGETS) {
  const norm = shape(t.spec);
  const codes = quantiseToCodes(norm, Q(t.inputWidth, 0));
  const vhdl = emitTestbench({
    entity: t.entity,
    dut: t.dut,
    generics: t.generics,
    inputPort: t.inputPort,
    inputWidth: t.inputWidth,
    outputPort: t.outputPort,
    outputWidth: t.outputWidth,
    resetPort: t.resetPort,
    samples: codes,
    description: t.description,
  });
  const full = join(ROOT, t.out);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, vhdl, "utf8");
  const peak = Math.max(...codes.map(Math.abs));
  console.log(
    `  ${t.out}\n` +
    `     ${t.spec.shape}, ${codes.length} samples, peak code ${peak} ` +
    `of ${Math.pow(2, t.inputWidth - 1) - 1}`,
  );
  wrote++;
}
console.log(`\n${wrote} testbench(es) written.`);
