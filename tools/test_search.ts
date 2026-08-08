/* ============================================================
   test_search.ts — sidebar module filtering.

       node --experimental-strip-types tools/test_search.ts

   Runs against the REAL module list, not fixtures, because the rules
   that matter are about how the actual titles behave: whether "fifo"
   finds M22 when the word "FIFO" is in its title, and whether a bare
   number is read as a position or an id.
   ============================================================ */

import { matchesQuery } from "../src/lib/search.ts";
import { MODULES, sequenceOf } from "../src/content/index.ts";

let fails = 0;
function chk(name: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(
    `${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`}`,
  );
  if (!ok) fails++;
}

const searchable = MODULES.map((m) => ({
  id: m.id,
  title: m.title,
  tagline: m.tagline,
  group: m.group,
  sequence: sequenceOf(m.id),
}));

const find = (q: string) => searchable.filter((m) => matchesQuery(m, q)).map((m) => m.id);

chk("an empty query keeps everything", find("").length, MODULES.length);
chk("whitespace is still empty", find("   ").length, MODULES.length);

chk("a title word finds its module", find("fifo"), ["m22"]);
chk("case doesn't matter", find("FIFO"), ["m22"]);
// Partial words match, and the tagline counts as well as the title --
// "convol" finds M21, whose title says it, AND M05, whose tagline
// teaches convolution. That is the search working, not failing: someone
// looking for where convolution is explained wants both.
const convol = find("convol");
chk("partial words match", convol.includes("m21"), true);
chk("...and the tagline is searched too, not just the title",
  convol.includes("m05"), true);

// Extra words should NARROW. A query that widened as you typed would be
// actively worse than no search at all.
const one = find("clock");
const two = find("clock domain");
chk("more words never widen the result", two.length <= one.length, true);
chk("...and 'clock domain' still finds the CDC module", two.includes("m11"), true);
chk("word order doesn't matter",
  find("domain clock").sort(), find("clock domain").sort());

// A bare number is ambiguous: it could be the position someone is
// reading or the folder they have open. Showing both beats guessing.
const bare = find("22");
chk("a bare number matches the id", bare.includes("m22"), true);
chk("...and whatever sits at that position",
  bare.includes(searchable.find((m) => m.sequence === 22)!.id), true);

chk("an explicit id matches only that module", find("m22"), ["m22"]);
chk("a short id is padded", find("m5"), ["m05"]);
chk("an id that doesn't exist matches nothing", find("m99"), []);

chk("a group name finds its members",
  find("capstone").length, searchable.filter((m) => m.group === "CAPSTONE").length);

chk("nonsense matches nothing", find("qqqzzz"), []);

console.log(`\n${fails} failure(s).`);
process.exit(fails ? 1 : 0);
