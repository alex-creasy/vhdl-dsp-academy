/* ============================================================
   validate_content.ts — schema + cross-reference checks for src/content.

   Run: npm run validate

   The v1 equivalent (tools/lint_content.js, now deleted) counted <div>
   tags and guessed, because content was HTML strings with no structure
   to check. Here the schema does the shape checking and this script does
   what a schema can't: verify that every path, exercise key and visual
   name the content refers to actually exists.
   ============================================================ */

import { readFileSync, existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..");

let failures = 0;
let warnings = 0;

const fail = (msg: string) => { console.log(`  FAIL: ${msg}`); failures++; };
const warn = (msg: string) => { console.log(`  warn: ${msg}`); warnings++; };
const pass = (msg: string) => console.log(`  ok:   ${msg}`);

/* ------------------------------------------------------------------ */

console.log("Validating src/content\n");

// Import through tsx so path aliases and TS syntax resolve.
const { MODULES } = (await import("../src/content/index.ts")) as {
  MODULES: import("../src/schema").Module[];
};
const schema = await import("../src/schema.ts");

const built = MODULES.filter((m) => m.state === "built");
console.log(`[1] schema parse`);
pass(`${MODULES.length} modules registered, ${built.length} built`);
if (built.length === 0) fail("no built modules — did the registry import fail?");

/* ---- 2. referenced files exist on disk ---- */
console.log("\n[2] referenced files exist on disk");
{
  let checked = 0;
  for (const m of built) {
    for (const p of schema.referencedFiles(m)) {
      checked++;
      if (!existsSync(join(ROOT, p))) fail(`${m.id} references missing file: ${p}`);
    }
  }
  if (failures === 0) pass(`${checked} file references, all present`);
}

/* ---- 3. referenced exercises exist in exercises.json ---- */
console.log("\n[3] referenced exercises exist in exercises.json");
{
  const exPath = join(ROOT, "exercises.json");
  if (!existsSync(exPath)) {
    fail("exercises.json is missing.");
  } else {
    const ex = JSON.parse(readFileSync(exPath, "utf8")) as Record<string, unknown>;
    let checked = 0;
    let bad = 0;
    for (const m of built) {
      for (const key of schema.referencedExercises(m)) {
        checked++;
        if (!(key in ex)) { fail(`${m.id} references unknown exercise "${key}"`); bad++; }
      }
    }
    if (bad === 0) pass(`${checked} exercise references, all in exercises.json`);
  }
}

/* ---- 4. referenced visuals have renderers in visuals.js ---- */
console.log("\n[4] referenced visuals have renderers");
{
  const vPath = join(ROOT, "visuals.js");
  if (!existsSync(vPath)) {
    warn("visuals.js not found — skipping");
  } else {
    const src = readFileSync(vPath, "utf8");
    const known = new Set(
      [...src.matchAll(/VIZ_RENDERERS\.([A-Za-z0-9_]+)\s*=/g)].map((m) => m[1]!),
    );
    let checked = 0;
    let bad = 0;
    for (const m of built) {
      for (const v of schema.referencedVisuals(m)) {
        checked++;
        if (!known.has(v)) { fail(`${m.id} uses visual "${v}" with no renderer`); bad++; }
      }
    }
    if (bad === 0) pass(`${checked} visual references, all registered (${known.size} available)`);
  }
}

/* ---- 5. every built module can actually be completed ---- */
console.log("\n[5] every built module is completable");
{
  // The v1 bug in one assertion: a module with no declared checklist items
  // can never reach "high", so the sidebar would lie about it forever.
  let bad = 0;
  for (const m of built) {
    const items = schema.checklistItems(m);
    if (items.length === 0) {
      fail(`${m.id} declares no checklist items — it could never be marked complete`);
      bad++;
    }
    if (m.quiz.length > 0 && m.quiz.length < 4) {
      warn(`${m.id} has only ${m.quiz.length} quiz questions; pass mark is 4`);
    }
  }
  if (bad === 0) pass(`all ${built.length} built modules declare checklist items`);
}

/* ---- 6. ids and indices are unique and consistent ---- */
console.log("\n[6] ids and indices unique");
{
  const ids = MODULES.map((m) => m.id);
  const idxs = MODULES.map((m) => m.index);
  const dupId = ids.find((v, i) => ids.indexOf(v) !== i);
  const dupIx = idxs.find((v, i) => idxs.indexOf(v) !== i);
  if (dupId) fail(`duplicate module id: ${dupId}`);
  if (dupIx) fail(`duplicate module index: ${dupIx}`);
  for (const m of MODULES) {
    const expected = `m${String(m.index).padStart(2, "0")}`;
    if (m.id !== expected) fail(`${m.id} has index ${m.index} (expected id ${expected})`);
  }
  if (!dupId && !dupIx) pass(`${MODULES.length} modules, ids and indices consistent`);
}

/* ---- 7. no glob pattern written inside a block comment ---- */
// Carried over from the retired lint_content.js. src/lib/vhdl.ts once had
// a header comment describing the glob it uses; the "*/" inside "**/"
// closed the block comment early and turned the rest of the sentence into
// code. The dev server refused to start, and the error pointed at a
// comment, which reads as impossible.
console.log("\n[7] no glob patterns inside block comments");
{
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
      const full = join(dir, d.name);
      if (d.isDirectory()) return walk(full);
      return /\.(ts|tsx)$/.test(d.name) ? [full] : [];
    });

  const offenders: string[] = [];
  for (const file of walk(join(ROOT, "src"))) {
    readFileSync(file, "utf8").split("\n").forEach((line, i) => {
      if (line.trim().startsWith("//")) return; // line comment: safe
      const withoutStrings = line
        .replace(/"(?:[^"\\]|\\.)*"/g, '""')
        .replace(/'(?:[^'\\]|\\.)*'/g, "''")
        .replace(/`(?:[^`\\]|\\.)*`/g, "``");
      if (withoutStrings.includes("**/")) {
        offenders.push(`${file.replace(ROOT + "/", "")}:${i + 1}`);
      }
    });
  }
  if (offenders.length) {
    fail(
      `glob pattern inside a block comment (the "*/" in "**/" ends the comment ` +
        `early): ${offenders.join(", ")}`,
    );
  } else {
    pass("no glob patterns written into block comments");
  }
}

/* ------------------------------------------------------------------ */

console.log(
  `\n${failures === 0 ? "PASS" : "FAIL"} — ${failures} failure(s), ${warnings} warning(s).`,
);
process.exit(failures === 0 ? 0 : 1);
