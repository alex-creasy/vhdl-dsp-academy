#!/usr/bin/env node
// ============================================================
// lint_content.js — sanity checks for app.js after editing content.
//
// Run this any time you (or Claude) edit app.js by hand, BEFORE
// trusting the result. It catches the two classes of mistake that
// are easy to make with a 4000+ line template-literal file and hard
// to notice just by reading a diff:
//
//   1. A broken JS template literal (stray backtick, unmatched ${...})
//      — this would crash the whole app at load time.
//   2. Unbalanced HTML tags inside a module's theoryHTML/examplesHTML/
//      courseworkHTML strings (a missing </div> renders silently
//      broken — no error, just messed-up layout).
//
// It also reports per-module content counts (foundation callouts,
// stretch callouts, quiz question count, coursework stretch goals) so
// you can eyeball whether a module matches the established pattern
// (1 foundation, 2-3 stretch, 6 quiz questions, 1 stretch goal — see
// M06-M15 for the reference shape; M01 is intentionally richer as the
// intro module).
//
// Usage:  node tools/lint_content.js [path/to/app.js]
// Exit code: 0 if everything passes, 1 if something looks wrong.
// ============================================================

// ESM: package.json sets "type": "module" for the v2 Vite app, so this
// script uses import syntax. __dirname doesn't exist here — derive it.
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const target = process.argv[2] || path.join(HERE, "..", "app.js");

if (!fs.existsSync(target)) {
  console.error(`ERROR: could not find ${target}`);
  process.exit(1);
}

let ok = true;
const warn = (msg) => { console.log(`  WARN: ${msg}`); };
const fail = (msg) => { console.log(`  FAIL: ${msg}`); ok = false; };
const pass = (msg) => { console.log(`  ok:   ${msg}`); };

console.log(`Linting ${target}\n`);

// ---- 1. JS syntax check (both app.js and visuals.js) ----
console.log("[1] JS syntax (node --check)");
try {
  execSync(`node --check "${target}"`, { stdio: "pipe" });
  pass("app.js parses as valid JavaScript");
} catch (e) {
  fail("app.js has a syntax error:\n" + e.stderr.toString());
}
const visualsPath = path.join(path.dirname(target), "visuals.js");
if (fs.existsSync(visualsPath)) {
  try {
    execSync(`node --check "${visualsPath}"`, { stdio: "pipe" });
    pass("visuals.js parses as valid JavaScript");
  } catch (e) {
    fail("visuals.js has a syntax error:\n" + e.stderr.toString());
  }
}

const text = fs.readFileSync(target, "utf8");

// ---- 2. HTML div-tag balance (whole file, rough but effective) ----
console.log("\n[2] <div> / </div> balance across the whole file");
const opens = (text.match(/<div\b/g) || []).length;
const closes = (text.match(/<\/div>/g) || []).length;
if (opens === closes) {
  pass(`${opens} <div> opens match ${closes} </div> closes`);
} else {
  fail(`${opens} <div> opens vs ${closes} </div> closes (diff ${opens - closes}) — check your latest edit for a missing/extra </div>`);
}

// ---- 3. Per-module content shape ----
console.log("\n[3] Per-module content shape (informational — no hard failure)");
const moduleIds = [...text.matchAll(/const (M\d+) = \{/g)].map(m => m[1]);
if (moduleIds.length === 0) {
  warn("No modules found matching `const M## = {` — is this the right file?");
} else {
  const marker = (id) => text.indexOf(`const ${id} = {`);
  const bounds = moduleIds.map((id, i) => {
    const start = marker(id);
    const end = i + 1 < moduleIds.length ? marker(moduleIds[i + 1]) : text.indexOf("// ---------- RENDERING");
    return { id, start, end: end > 0 ? end : text.length };
  });

  console.log(
    "  " +
    ["Mod".padEnd(6), "foundation".padEnd(11), "stretch".padEnd(9), "quiz_q".padEnd(7), "stretch_goal"].join("")
  );
  bounds.forEach(({ id, start, end }) => {
    const block = text.slice(start, end);
    const foundation = (block.match(/callout foundation/g) || []).length;
    const stretch = (block.match(/callout stretch/g) || []).length;
    const quizQ = (block.match(/\{ q:/g) || []).length;
    const stretchGoal = (block.match(/STRETCH GOAL/g) || []).length;
    console.log(
      "  " +
      [id.padEnd(6), String(foundation).padEnd(11), String(stretch).padEnd(9), String(quizQ).padEnd(7), String(stretchGoal)].join("")
    );
    if (foundation === 0) warn(`${id}: no foundation callout`);
    if (stretch === 0) warn(`${id}: no stretch callout`);
    if (quizQ < 5) warn(`${id}: only ${quizQ} quiz questions (expected >= 5)`);
  });
}

// ---- 4. Every viz() placeholder has a matching renderer in visuals.js ----
console.log("\n[4] viz() placeholders vs registered renderers");
if (fs.existsSync(visualsPath)) {
  const vsrc = fs.readFileSync(visualsPath, "utf8");
  const registered = new Set([...vsrc.matchAll(/VIZ_RENDERERS\.([A-Za-z0-9_]+)\s*=/g)].map(m => m[1]));
  const used = [...text.matchAll(/\$\{viz\("([A-Za-z0-9_]+)"/g)].map(m => m[1]);
  const usedSet = new Set(used);
  const missing = [...usedSet].filter(k => !registered.has(k));
  const unused = [...registered].filter(k => !usedSet.has(k));
  if (missing.length) fail(`app.js calls viz() for kinds with no renderer: ${missing.join(", ")}`);
  else pass(`all ${usedSet.size} visual kinds used (${used.length} placements) have renderers`);
  if (unused.length) warn(`renderers defined but never placed: ${unused.join(", ")}`);
} else {
  warn("visuals.js not found — skipping visual checks");
}

// ---- 5. exercises.json still matches app.js's RUN_COMMANDS ----
console.log("\n[5] exercises.json in sync with RUN_COMMANDS");
const exPath = path.join(path.dirname(target), "exercises.json");
if (!fs.existsSync(exPath)) {
  warn("exercises.json not found — run: python tools/sync_exercises.py");
} else {
  try {
    const ex = JSON.parse(fs.readFileSync(exPath, "utf8"));
    const inApp = [...text.matchAll(/^\s{2}([a-z0-9_]+):\s*\{$/gm)].map(m => m[1]);
    const runBlock = text.slice(text.indexOf("const RUN_COMMANDS = {"));
    const appKeys = new Set(
      [...runBlock.slice(0, runBlock.indexOf("\n};")).matchAll(/^\s{2}([A-Za-z0-9_]+):\s*\{/gm)].map(m => m[1])
    );
    const jsonKeys = new Set(Object.keys(ex));
    const onlyApp = [...appKeys].filter(k => !jsonKeys.has(k));
    const onlyJson = [...jsonKeys].filter(k => !appKeys.has(k));
    if (onlyApp.length || onlyJson.length) {
      fail(`exercises.json is stale (app-only: ${onlyApp.join(",") || "none"}; json-only: ${onlyJson.join(",") || "none"}). Run: python tools/sync_exercises.py`);
    } else {
      pass(`${jsonKeys.size} exercises match between app.js and exercises.json`);
    }
  } catch (e) {
    fail("could not compare exercises.json: " + e.message);
  }
}

// ---- 6. coursework completion must be derived, not hardcoded ----
// Regression guard. wireChecklist() once hardcoded Module 1's four item
// names and applied them to every module, so modules 2-20 -- which declare
// entirely different item names -- could never satisfy the "all ticked"
// condition. coursework stayed false forever and moduleState() could never
// return "high" for 19 of 20 modules. The fix derives the item list from
// the DOM; this check makes sure it stays derived.
console.log("\n[6] coursework completion derived from each module's own checklist");
{
  const fnStart = text.indexOf("function wireChecklist()");
  if (fnStart === -1) {
    warn("wireChecklist() not found — skipping");
  } else {
    const fn = text.slice(fnStart, text.indexOf("\n}", fnStart));
    // A literal array of quoted item names inside wireChecklist means the
    // completion set is being hardcoded again rather than read from the page.
    const hardcoded = fn.match(/\[\s*"[a-z_0-9]+"\s*(,\s*"[a-z_0-9]+"\s*)+\]/);
    if (hardcoded) {
      fail(`wireChecklist() hardcodes a checklist item list ${hardcoded[0]} — this only ever ` +
           `matches one module. Derive it from the rendered .check-box elements instead.`);
    } else if (!/dataset\.item/.test(fn)) {
      fail("wireChecklist() no longer reads dataset.item — completion set may not be derived from the page.");
    } else {
      // Cross-check: every module must actually declare some checklist items.
      const modBlocks = [...text.matchAll(/^const (M\d\d) = \{/gm)];
      const missing = [];
      modBlocks.forEach((m, i) => {
        const from = m.index;
        const to = i + 1 < modBlocks.length ? modBlocks[i + 1].index : text.indexOf("const GLOSSARY = [");
        if (!/data-item="[a-z_0-9]+"/.test(text.slice(from, to))) missing.push(m[1]);
      });
      if (missing.length) {
        warn(`no checklist items declared in: ${missing.join(", ")} — those modules can't be completed`);
      } else {
        pass(`derived from the page; all ${modBlocks.length} modules declare checklist items`);
      }
    }
  }
}

// ---- 7. no glob pattern written inside a block comment ----
// Regression guard for a genuinely stupid failure: src/lib/vhdl.ts had a
// header comment describing the glob it uses. The "**/" in that pattern
// contains "*/", which closed the /* */ block comment early and turned the
// rest of the sentence into code. The whole dev server refused to start,
// and the error pointed at the comment rather than anything real.
//
// Rule: a line containing "**/" outside of a string literal and outside a
// // line comment is almost certainly a glob written into a block comment.
console.log("\n[7] no glob patterns inside block comments (src/)");
{
  const srcDir = path.join(path.dirname(target), "src");
  if (!fs.existsSync(srcDir)) {
    console.log("  ok:   no src/ directory (v1 layout) — skipping");
  } else {
    const walk = (dir) =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
        const full = path.join(dir, d.name);
        if (d.isDirectory()) return walk(full);
        return /\.(ts|tsx)$/.test(d.name) ? [full] : [];
      });

    const offenders = [];
    for (const file of walk(srcDir)) {
      fs.readFileSync(file, "utf8").split("\n").forEach((line, i) => {
        const trimmed = line.trim();
        if (trimmed.startsWith("//")) return;            // line comment: safe
        const withoutStrings = line
          .replace(/"(?:[^"\\]|\\.)*"/g, '""')
          .replace(/'(?:[^'\\]|\\.)*'/g, "''")
          .replace(/`(?:[^`\\]|\\.)*`/g, "``");
        if (withoutStrings.includes("**/")) {
          offenders.push(`${path.relative(path.dirname(target), file)}:${i + 1}`);
        }
      });
    }
    if (offenders.length) {
      fail(
        `glob pattern inside a block comment (the "*/" in "**/" ends the comment early): ` +
          offenders.join(", "),
      );
    } else {
      pass("no glob patterns written into block comments");
    }
  }
}

console.log("\n" + (ok ? "PASS — no blocking issues found." : "FAIL — see above."));
if (ok) {
  console.log("Also worth running:");
  console.log("  node tools/test_visuals_render.js   node tools/test_visuals_math.js");
  console.log("  python tools/test_server.py         python tools/sync_exercises.py --check");
}
process.exit(ok ? 0 : 1);
