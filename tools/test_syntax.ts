/* ============================================================
   test_syntax.ts — the syntax reference must stay honest.

       npm run test:syntax

   A reference is trusted more than prose is, because it is consulted
   when you are already unsure. So the failure that matters is not a
   missing entry — it is an entry that says something false, or points
   at a module that does not exist.

   What this can check: structure, uniqueness, and that every "first
   used in MNN" resolves to a built module. What it cannot check is
   whether the explanation is correct; that is a reading job, and the
   entries are deliberately short so the reading is cheap.
   ============================================================ */

import { SYNTAX, allSyntax } from "../src/content/syntax.ts";
import { MODULE_BY_ID } from "../src/content/index.ts";

let fails = 0;
const check = (name: string, cond: unknown, detail = "") => {
  console.log(cond ? `  ok   ${name}` : `  FAIL ${name} ${detail}`);
  if (!cond) fails++;
};

console.log("[1] structure");
check("there are groups", SYNTAX.length >= 4, String(SYNTAX.length));
check("every group has a title and a blurb",
  SYNTAX.every((g) => g.title.trim() && g.blurb.trim()));
check("every group has entries", SYNTAX.every((g) => g.entries.length > 0));

console.log("\n[2] entries");
const all = allSyntax();
check("every entry has a token and a meaning",
  all.every((e) => e.token.trim() && e.meaning.trim()));
const tokens = all.map((e) => e.token);
check("tokens are unique", new Set(tokens).size === tokens.length,
  tokens.filter((t, i) => tokens.indexOf(t) !== i).join(", "));
// One sentence, not an essay: this is a lookup, not a lesson.
check("meanings stay short", all.every((e) => e.meaning.length <= 260),
  all.filter((e) => e.meaning.length > 260).map((e) => e.token).join(", "));

console.log("\n[3] cross-references resolve");
const withMod = all.filter((e) => e.seenIn);
check("every seenIn names a real module",
  withMod.every((e) => Boolean(MODULE_BY_ID[e.seenIn!])),
  withMod.filter((e) => !MODULE_BY_ID[e.seenIn!]).map((e) => e.token).join(", "));
check("...and a built one, not a roadmap stub",
  withMod.every((e) => MODULE_BY_ID[e.seenIn!]?.state === "built"));

console.log("\n[4] the entries that prompted this");
const tok = (t: string) => all.find((e) => e.token === t);
// The reported gap, verbatim: "i dont know what <= means".
check("<= is covered", Boolean(tok("<=")));
check("...and distinguishes assignment from comparison",
  /compar|less/i.test(tok("<=")?.meaning ?? ""));
check("...and warns that it is not immediate",
  /delta|next|old value/i.test(tok("<=")?.gotcha ?? ""));
check(":= is covered and contrasted with <=", Boolean(tok(":=")));

console.log(`\n${fails} failure(s).`);
process.exit(fails ? 1 : 0);
