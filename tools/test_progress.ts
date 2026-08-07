/* ============================================================
   test_progress.ts — which copy of your progress wins.

       node --experimental-strip-types tools/test_progress.ts

   The whole point of the disk mirror is to stop a cleared cache ending a
   multi-month course. The way that feature goes wrong is by doing its
   job too eagerly and overwriting real work with a stale file, so the
   adoption rule is the part worth pinning down.
   ============================================================ */

import { isEmpty, chooseProgress, type ProgressMap } from "../src/lib/progress.ts";

let fails = 0;
function chk(name: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`}`);
  if (!ok) fails++;
}

/* ----------------------------------------------------------- emptiness */

chk("nothing at all is empty", isEmpty({}), true);
chk("null is empty", isEmpty(null), true);
chk("undefined is empty", isEmpty(undefined), true);

// A module key with an empty record is what you get from merely VISITING
// a module. Treating that as progress would block the restore for
// someone who opened the app once before noticing their work was gone.
chk("a visited-but-untouched module is still empty", isEmpty({ m01: {} }), true);
chk("empty checks and answers are still empty",
  isEmpty({ m01: { checks: {}, quizAnswers: {} } }), true);

chk("a ticked item counts", isEmpty({ m01: { checks: { a: true } } }), false);
// An UNticked item still counts: someone deliberately unticked it.
chk("an explicitly unticked item counts",
  isEmpty({ m01: { checks: { a: false } } }), false);
chk("reading theory counts", isEmpty({ m01: { theory: true } }), false);
chk("a quiz score counts", isEmpty({ m01: { quizScore: 0 } }), false);
chk("a quiz answer counts", isEmpty({ m01: { quizAnswers: { 0: 2 } } }), false);
chk("one module with work among empties counts",
  isEmpty({ m01: {}, m02: {}, m03: { theory: true } }), false);

/* ----------------------------------------------------------- adoption */

const work: ProgressMap = { m07: { checks: { a: true }, quizScore: 5 } };
const older: ProgressMap = { m01: { theory: true } };

chk("empty browser adopts the disk copy", chooseProgress({}, work), work);
chk("a browser with work keeps it", chooseProgress(work, older), work);

// The one that matters: a stale file must never win over local work.
chk("disk cannot overwrite local work even if bigger",
  chooseProgress(work, { ...older, m02: { theory: true }, m03: { theory: true } }),
  work);

chk("no disk copy is harmless", chooseProgress(work, null), work);
chk("both empty stays empty", chooseProgress({}, {}), {});
chk("an empty disk copy doesn't clobber an empty browser",
  chooseProgress({ m01: {} }, {}), { m01: {} });
chk("visited-only browser still adopts the disk copy",
  chooseProgress({ m01: {}, m02: {} }, work), work);

console.log(`\n${fails} failure(s).`);
process.exit(fails ? 1 : 0);
