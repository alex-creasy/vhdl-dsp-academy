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

const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const target = process.argv[2] || path.join(__dirname, "..", "app.js");

if (!fs.existsSync(target)) {
  console.error(`ERROR: could not find ${target}`);
  process.exit(1);
}

let ok = true;
const warn = (msg) => { console.log(`  WARN: ${msg}`); };
const fail = (msg) => { console.log(`  FAIL: ${msg}`); ok = false; };
const pass = (msg) => { console.log(`  ok:   ${msg}`); };

console.log(`Linting ${target}\n`);

// ---- 1. JS syntax check ----
console.log("[1] JS syntax (node --check)");
try {
  execSync(`node --check "${target}"`, { stdio: "pipe" });
  pass("app.js parses as valid JavaScript");
} catch (e) {
  fail("app.js has a syntax error:\n" + e.stderr.toString());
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

console.log("\n" + (ok ? "PASS — no blocking issues found." : "FAIL — see above."));
process.exit(ok ? 0 : 1);
