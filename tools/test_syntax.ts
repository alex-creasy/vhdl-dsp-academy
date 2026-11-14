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
import { computeAll, shownSource } from "./sync_syntax_seen.ts";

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

console.log("\n[4] the reference agrees with the code the reader is shown");

/*
 * "First seen in module N" used to be typed by hand, and said `report`
 * and `wait for` arrived in module 6 while both sat in module 1's first
 * testbench. It is computed now, and this is what holds it there.
 */
const computed = computeAll();
const stale = all.filter((e, i) => e.detect && e.seenIn !== computed[i]);
check("every seenIn is the first module whose code uses it", stale.length === 0,
  stale.map((e) => e.token).join(" | ") +
  " -- run: node --experimental-strip-types tools/sync_syntax_seen.ts");

/*
 * And the other direction, which is the one that was actually failing:
 * code using a word the reference never mentions. Twenty-three entries
 * were missing -- `for ... loop`, `variable`, `constant`, `procedure`,
 * every integer type -- several of them in the first file a reader is
 * ever shown. So: every VHDL reserved word and every common library
 * function that appears in shown code must appear SOMEWHERE in the
 * reference -- token, meaning, example or gotcha.
 */
const WORDS = ("abs after alias all and architecture array assert begin block body case component " +
  "constant downto else elsif end entity exit file for function generate generic if impure in " +
  "inout is library loop map mod nand next nor not of or others out package port procedure " +
  "process range record rem report return select severity signal subtype then to type until " +
  "use variable wait when while with xnor xor " +
  "rising_edge falling_edge to_integer to_unsigned to_signed resize shift_left shift_right " +
  "to_string std_logic std_logic_vector signed unsigned integer natural positive boolean " +
  "real time string").split(" ");
const code = [...shownSource().values()].join("\n").replace(/"[^"\n]*"/g, '""').toLowerCase();
const refText = all.map((e) => [e.token, e.meaning, e.example ?? "", e.gotcha ?? ""].join(" "))
  .join(" ").toLowerCase();
const used = WORDS.filter((w) => new RegExp("\\b" + w + "\\b").test(code));
const uncovered = used.filter((w) => !new RegExp("\\b" + w + "\\b").test(refText));
console.log(`       ${used.length} of ${WORDS.length} tracked words appear in shown code`);
check("every one of them appears somewhere in the reference", uncovered.length === 0,
  "missing: " + uncovered.join(", "));

console.log(`\n${fails} failure(s).`);
process.exit(fails ? 1 : 0);
