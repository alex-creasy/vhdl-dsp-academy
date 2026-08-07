/* ============================================================
   test_glossary.mjs — integrity checks for src/content/glossary.ts

       node tools/test_glossary.mjs

   This originally diffed the glossary against the legacy app.js to prove
   the migration lost nothing. app.js is gone, so it now checks the
   invariants that matter on their own terms: no duplicates, every term
   defined, every module reference real, and the inline HTML well-formed.

   The HTML check earns its place — definitions are rendered with
   dangerouslySetInnerHTML, so an unclosed <code> would leak its styling
   into the rest of the page.
   ============================================================ */

import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const gts = readFileSync(join(ROOT, "src", "content", "glossary.ts"), "utf8");

let fails = 0;
const chk = (n, ok, d = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${n}${ok ? "" : " " + d}`);
  if (!ok) fails++;
};

const terms = [...gts.matchAll(/\bterm:\s*"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]);
const mods = [...gts.matchAll(/module:\s*"(m\d\d)"/g)].map((m) => m[1]);
const defs = [...gts.matchAll(/def:\s*`([^`]*)`/gs)].map((m) => m[1]);

chk("has a substantial number of terms", terms.length >= 50, `${terms.length}`);
chk("no duplicate terms", new Set(terms).size === terms.length,
  [...terms].filter((t, i) => terms.indexOf(t) !== i).join(", "));
chk("one module reference per term", mods.length === terms.length,
  `${mods.length} vs ${terms.length}`);
chk("one definition per term", defs.length === terms.length,
  `${defs.length} vs ${terms.length}`);
chk("no empty definitions", defs.every((d) => d.trim().length > 10));
chk("no term is blank", terms.every((t) => t.trim().length > 0));

// Definitions are injected as HTML — unbalanced tags would bleed styling
// into the surrounding page.
for (const tag of ["code", "strong", "em"]) {
  const open = defs.reduce((n, d) => n + (d.match(new RegExp(`<${tag}>`, "g")) || []).length, 0);
  const close = defs.reduce((n, d) => n + (d.match(new RegExp(`</${tag}>`, "g")) || []).length, 0);
  chk(`<${tag}> balanced across all definitions`, open === close, `${open} open, ${close} close`);
}

// Every module a term points at must actually exist in the content.
const contentDir = join(ROOT, "src", "content");
const present = new Set(
  readdirSync(contentDir)
    .map((f) => /^(m\d\d)\.ts$/.exec(f)?.[1])
    .filter(Boolean),
);
const dangling = [...new Set(mods)].filter((m) => !present.has(m));
chk("every module reference resolves to a content file", dangling.length === 0,
  dangling.join(", "));

console.log(`\n${fails} failure(s).`);
process.exit(fails ? 1 : 0);
