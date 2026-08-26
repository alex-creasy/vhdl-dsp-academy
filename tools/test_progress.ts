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
/*
 * These two asserted that local wins OUTRIGHT, and that rule is what
 * lost a real learner two finished modules.
 *
 * The app marks a tab visited on mount and saves. That save raced the
 * asynchronous restore and won, so local was no longer empty, so the
 * old rule kept it -- three `theory: true` flags -- and mirrored them
 * over a file holding checklist ticks and quiz scores.
 *
 * "Local wins" protects local work and quietly discards the file's.
 * What is actually wanted is that NEITHER side loses, so the rule is
 * now a union. These tests keep their original intent -- local work
 * survives -- and drop the assumption that survival requires the other
 * copy to be thrown away.
 */
chk("local work survives, and the disk's is added to it",
  chooseProgress(work, older),
  { ...work, ...older });

chk("a bigger disk copy cannot displace local work",
  chooseProgress(work, { ...older, m02: { theory: true }, m03: { theory: true } }),
  { ...work, ...older, m02: { theory: true }, m03: { theory: true } });

// The exact loss that was reported, as a regression test.
chk("a thin session cannot erase a rich file",
  chooseProgress(
    { m01: { theory: true }, m02: { theory: true } },
    { m01: { theory: true, examples: true, checks: { a: true, b: true }, quizScore: 5 },
      m02: { theory: true, checks: { c: true }, quizScore: 4 } },
  ),
  { m01: { theory: true, examples: true, checks: { a: true, b: true }, quizScore: 5 },
    m02: { theory: true, examples: false, checks: { c: true }, quizScore: 4 } });

// Merging must not invent progress that neither side had.
chk("a module nobody touched stays untouched",
  chooseProgress({ m01: { theory: true } }, { m02: { quizScore: 4 } }),
  { m01: { theory: true }, m02: { quizScore: 4 } });

chk("no disk copy is harmless", chooseProgress(work, null), work);
chk("both empty stays empty", chooseProgress({}, {}), {});
chk("an empty disk copy doesn't clobber an empty browser",
  chooseProgress({ m01: {} }, {}), { m01: {} });
chk("visited-only browser still adopts the disk copy",
  chooseProgress({ m01: {}, m02: {} }, work), work);

console.log(`\n${fails} failure(s).`);
process.exit(fails ? 1 : 0);
