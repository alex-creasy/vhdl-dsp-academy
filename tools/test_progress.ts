/* ============================================================
   test_progress.ts — which copy of your progress wins.

       node --experimental-strip-types tools/test_progress.ts

   The whole point of the disk mirror is to stop a cleared cache ending a
   multi-month course. The way that feature goes wrong is by doing its
   job too eagerly and overwriting real work with a stale file, so the
   adoption rule is the part worth pinning down.
   ============================================================ */

import {
  isEmpty, chooseProgress, mergeProgress, quizStamp, dropStaleQuizAnswers, passMark, quizScoreOf,
  isProgressMap, type ProgressMap,
} from "../src/lib/progress.ts";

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

/* ---- answers given to a quiz that has since changed ---- */

/*
 * A stored answer is an option INDEX. It means nothing on its own --
 * it is an answer only in combination with the option list it indexed
 * into. When every question's options were reordered in August to
 * remove a position tell, six modules of correct answers silently
 * became wrong ones: 31 of 36 started reporting as misses, and the
 * stored scores, which are recomputed only when an answer is given,
 * kept their old values indefinitely.
 *
 * So the fix is a stamp, not a one-off cleanup: change the questions
 * and the answers are discarded rather than reinterpreted.
 */
const quizOf = (...opts: string[][]) =>
  opts.map((options, i) => ({ q: "question " + i, options }));

const QUIZ = quizOf(["a", "b", "c"], ["d", "e", "f"]);
const SAME = quizOf(["a", "b", "c"], ["d", "e", "f"]);
const REORDERED = quizOf(["c", "b", "a"], ["d", "e", "f"]);
const REWORDED = quizOf(["a", "b", "c"], ["d", "e", "f!"]);

chk("the same quiz stamps the same way", quizStamp(QUIZ), quizStamp(SAME));
chk("reordering the options changes the stamp",
  quizStamp(QUIZ) !== quizStamp(REORDERED), true);
chk("rewording an option changes the stamp",
  quizStamp(QUIZ) !== quizStamp(REWORDED), true);
chk("a different question count changes the stamp",
  quizStamp(QUIZ) !== quizStamp(quizOf(["a", "b", "c"])), true);

const answered = {
  m01: { theory: true, quizAnswers: { 0: 1, 1: 2 }, quizScore: 2,
         quizStamp: quizStamp(QUIZ) },
};

chk("answers to the current quiz survive",
  dropStaleQuizAnswers(answered, [{ id: "m01", quiz: QUIZ }]).cleared, []);

chk("answers to a reordered quiz are cleared",
  dropStaleQuizAnswers(answered, [{ id: "m01", quiz: REORDERED }]).cleared, ["m01"]);

// The case that actually happened: progress written before stamps
// existed. No stamp is not "unchanged", it is "unknown", and unknown
// has to mean discard or the whole mechanism is decorative.
const unstamped = { m01: { theory: true, quizAnswers: { 0: 1 }, quizScore: 6 } };
chk("answers with no stamp at all are cleared",
  dropStaleQuizAnswers(unstamped, [{ id: "m01", quiz: QUIZ }]).cleared, ["m01"]);

// ...and everything that is not an index into a changed list stays.
chk("clearing a quiz leaves the rest of the module alone",
  dropStaleQuizAnswers(
    { m01: { theory: true, examples: true, checks: { a: true }, quizAnswers: { 0: 1 }, quizScore: 6 } },
    [{ id: "m01", quiz: QUIZ }],
  ).progress.m01,
  { theory: true, examples: true, checks: { a: true },
    quizAnswers: {}, quizScore: undefined, quizStamp: undefined });

chk("a module with no quiz answers is not reported as cleared",
  dropStaleQuizAnswers({ m01: { theory: true } }, [{ id: "m01", quiz: QUIZ }]).cleared, []);

/* ------------------------------------------------- found by the review */

console.log("\n-- merge keeps a current attempt over a longer stale one --");
// Local has one answer to the quiz as it is now; an old progress.json has
// three pre-stamp answers. Count alone picked the stale three, which the
// load then discarded, so the learner's real answer vanished.
const Q3 = quizOf(["a", "b"], ["c", "d"], ["e", "f"]);
const now = quizStamp(Q3);
const cur: ProgressMap = { m01: { theory: true, quizAnswers: { 0: 1 }, quizStamp: now } };
const stale: ProgressMap = { m01: { theory: true, quizAnswers: { 0: 0, 1: 0, 2: 0 }, quizScore: 3 } };
const merged = chooseProgress(cur, stale, () => now);
chk("the current answer wins the merge", merged.m01?.quizAnswers, { 0: 1 });
chk("...and survives the stale-answer pass",
  dropStaleQuizAnswers(merged, [{ id: "m01", quiz: Q3 }]).progress.m01?.quizAnswers, { 0: 1 });
chk("the same holds with the sides swapped",
  chooseProgress(stale, cur, () => now).m01?.quizAnswers, { 0: 1 });
chk("with no current stamp known, a stamped attempt still beats an unstamped one",
  mergeProgress(stale, cur).m01?.quizAnswers, { 0: 1 });
chk("between two current attempts, the longer wins",
  mergeProgress({ m01: { quizAnswers: { 0: 1 }, quizStamp: now } },
                { m01: { quizAnswers: { 0: 1, 1: 0 }, quizStamp: now } }, () => now).m01?.quizAnswers,
  { 0: 1, 1: 0 });

console.log("\n-- a tick on either side survives the merge --");
chk("a disk tick is not removed by a local false",
  mergeProgress({ m01: { checks: { a: false, b: true } } },
                { m01: { checks: { a: true } } }).m01?.checks, { a: true, b: true });

console.log("\n-- RESET is not reported as a changed quiz --");
const afterReset: ProgressMap = { m01: { theory: true, quizAnswers: {}, quizScore: 0 } };
const r = dropStaleQuizAnswers(afterReset, [{ id: "m01", quiz: QUIZ }]);
chk("a reset quiz is not listed as cleared", r.cleared, []);
chk("...and its leftover score is tidied away", r.progress.m01?.quizScore, undefined);

console.log("\n-- scores come from the answers and the current key --");
const mod = { id: "m01", quiz: [
  { q: "1", options: ["a", "b"], correct: 1 },
  { q: "2", options: ["a", "b"], correct: 0 },
  { q: "3", options: ["a", "b"], correct: 0 },
] };
const p1: ProgressMap = { m01: { quizAnswers: { 0: 1, 1: 1, 2: 0 }, quizScore: 99 } };
chk("a stored score is ignored", quizScoreOf(p1, mod as never), 2);
const fixedKey = { ...mod, quiz: mod.quiz.map((q, i) => (i === 1 ? { ...q, correct: 1 } : q)) };
chk("correcting a key regrades the stored answers", quizScoreOf(p1, fixedKey as never), 3);

console.log("\n-- the pass mark scales with the quiz --");
chk("6 questions still need 4", passMark(6), 4);
chk("4 questions need 3, not all 4", passMark(4), 3);
chk("14 questions need 10, not 4", passMark(14), 10);
chk("12 questions need 8", passMark(12), 8);
chk("a one-question quiz needs 1", passMark(1), 1);

console.log("\n-- shape checks on loaded progress --");
chk("an array is not a progress map", isProgressMap([]), false);
chk("null is not a progress map", isProgressMap(null), false);
chk("an object is", isProgressMap({ m01: {} }), true);

console.log(`\n${fails} failure(s).`);
process.exit(fails ? 1 : 0);
