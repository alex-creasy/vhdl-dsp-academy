#!/usr/bin/env node
/* ============================================================
   run_checks.mjs — `npm run check`: every suite, then one verdict.

   `check` used to be nineteen scripts joined with &&. The first failure
   stopped the chain, so one stale cross-reference in the syntax card hid
   whether the seven suites after it passed -- the run reported one
   failure and silently skipped a third of the checks. This runs all of
   them, prints a table, and fails if any failed.

       npm run check                 every suite
       npm run check -- quiz vcd     only suites whose name contains one of these
   ============================================================ */

import { spawnSync } from "node:child_process";

const SUITES = [
  "typecheck", "validate", "test:model", "test:vcd", "test:dsp", "test:plot",
  "test:analyse", "test:stimulus", "test:progress", "test:glossary", "test:syntax",
  "test:visuals", "test:search", "test:styles", "test:render", "test:readfile",
  "test:quiz", "verify:exercises",
];

const filters = process.argv.slice(2);
const chosen = filters.length ? SUITES.filter((s) => filters.some((f) => s.includes(f))) : SUITES;
const npm = process.platform === "win32" ? "npm.cmd" : "npm";

const results = [];
for (const name of chosen) {
  console.log(`\n=== ${name} ${"=".repeat(Math.max(0, 60 - name.length))}`);
  const t0 = Date.now();
  // shell on Windows: npm is a .cmd shim, which spawn cannot run directly.
  const r = spawnSync(npm, ["run", "--silent", name], {
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  results.push({ name, ok: r.status === 0, secs: (Date.now() - t0) / 1000 });
}

console.log("\n" + "-".repeat(64));
for (const r of results) {
  console.log(`  ${r.ok ? "ok  " : "FAIL"}  ${r.name.padEnd(20)} ${r.secs.toFixed(1)}s`);
}
const failed = results.filter((r) => !r.ok);
console.log("-".repeat(64));
console.log(failed.length
  ? `${failed.length} of ${results.length} suites FAILED: ${failed.map((r) => r.name).join(", ")}`
  : `All ${results.length} suites passed.`);
process.exit(failed.length ? 1 : 0);
