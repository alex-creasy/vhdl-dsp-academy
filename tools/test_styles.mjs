/* ============================================================
   test_styles.mjs — the two stylesheets, and which one wins.

       node tools/test_styles.mjs

   WHY THIS EXISTS
   ---------------
   There are two stylesheets. styles.css carries the design language --
   colours, fonts, the instrument-panel feel -- and app.css layers the v2
   components on top, overriding a handful of selectors deliberately.

   That is a fine arrangement and a terrible one to leave implicit.
   Twenty selectors are defined in both files, and for most of this
   project's life styles.css was a <link> in index.html while app.css was
   a module import, so which rule actually applied depended on injection
   order -- and could differ between the dev server, a production build,
   and the Python helper serving the raw files.

   Nothing visibly broke, which is exactly why it needed a test rather
   than a fix-when-noticed. Same shape as everything else this project
   keeps finding: it worked, and it communicated nothing.
   ============================================================ */

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

let fails = 0;
function chk(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(
    `${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`}`,
  );
  if (!ok) fails++;
}

const read = (p) => readFileSync(join(ROOT, p), "utf8");

const main = read("src/main.tsx");
const html = read("index.html");

/* ---- the order has to be stated, not inherited ---- */

const iBase = main.indexOf('"../styles.css"');
const iApp = main.indexOf('"./styles/app.css"');

chk("main.tsx imports the base stylesheet", iBase >= 0, true);
chk("main.tsx imports the component stylesheet", iApp >= 0, true);
chk("base is imported BEFORE app, so app.css wins", iBase < iApp, true);

// If styles.css goes back to being a <link>, the bundler stops
// controlling the order and this whole arrangement is undefined again.
chk("index.html does NOT link styles.css separately",
  /<link[^>]+styles\.css/.test(html), false);

/* ---- the overlap, recorded so it can't quietly grow ---- */

function topLevelSelectors(css) {
  const out = new Set();
  // Rule heads at column 0 only. Nested/indented rules and at-rule bodies
  // are somebody else's problem; the duplicates that matter are the flat
  // component selectors.
  for (const m of css.matchAll(/^(\.[A-Za-z0-9_-]+)[\s,{:]/gm)) out.add(m[1]);
  return out;
}

const base = topLevelSelectors(read("styles.css"));
const app = topLevelSelectors(read("src/styles/app.css"));
const both = [...base].filter((s) => app.has(s)).sort();

// Not zero, and not required to be. These are deliberate overrides. The
// number is fixed so that adding a twenty-first is a decision somebody
// makes on purpose rather than a thing that happens.
const EXPECTED_OVERLAP = 19;

console.log(`\n  ${both.length} selector(s) defined in both files:`);
console.log("  " + both.join(" "));
console.log("");

chk("the overlap hasn't grown", both.length <= EXPECTED_OVERLAP, true);
if (both.length < EXPECTED_OVERLAP) {
  console.log(
    `  note: overlap is down to ${both.length}. Lower EXPECTED_OVERLAP in this\n` +
    "        file to lock the improvement in.",
  );
}

/* ---- variables live in exactly one place ---- */

const varDefs = (css) => new Set([...css.matchAll(/^\s*(--[a-z0-9-]+)\s*:/gm)].map((m) => m[1]));
const baseVars = varDefs(read("styles.css"));
const appVars = varDefs(read("src/styles/app.css"));
const dupVars = [...baseVars].filter((v) => appVars.has(v));

chk("no CSS variable is redefined in the second file", dupVars, []);
chk("...and there are variables to check", baseVars.size > 5, true);

console.log(`\n${fails} failure(s).`);
process.exit(fails ? 1 : 0);
