/* ============================================================
   test_quiz.ts — a quiz you can pass without knowing anything is not a quiz.

       npm run test:quiz

   NOT PART OF `npm run check` YET, deliberately. 241 questions were
   written with this flaw and rewriting them is authoring work, not a
   patch: a good distractor is a real misconception stated confidently
   and at comparable length, and there is no script for that. Wiring a
   failing check into the main suite would make every run red for days
   and train everyone to ignore it. It joins `check` when the backlog
   is clear; until then it is the progress bar for that work.

   THE MEASUREMENT THAT PROMPTED THIS
   ----------------------------------
   Reported by the learner, and worse than reported: across all 241
   questions the correct answer was the single longest option 235 times.
   98%. Chance is about 25%. "Pick the longest" scored 235/241 without
   reading a single question.

   The cause is authoring habit, not carelessness about answers: the
   right answer got written as a full explanation, complete with the
   clause after the em dash saying why, and the wrong ones got written
   as short dismissals. Every question was correct and the set as a
   whole taught nothing, because the shape gave it away before the
   content was read.

   So the rule is about SHAPE, and it is deliberately mechanical:
   nothing here can tell whether an answer is true. It can tell whether
   the paper leaks.

   A good distractor is a real misconception stated with confidence and
   at comparable length. Lengthening the wrong answers is the fix, not
   truncating the right one — the explanation is worth keeping, it just
   cannot be the only long thing on the page.
   ============================================================ */

import { MODULES } from "../src/content/index.ts";

let fails = 0;
const check = (name: string, cond: unknown, detail = "") => {
  console.log(cond ? `  ok   ${name}` : `  FAIL ${name} ${detail}`);
  if (!cond) fails++;
};

interface Q { q: string; options: string[]; correct: number }
const all: { mod: string; q: Q }[] = [];
for (const m of MODULES) for (const q of m.quiz) all.push({ mod: m.id, q: q as Q });

console.log("[1] well-formed");
check("every question has at least 3 options",
  all.every(({ q }) => q.options.length >= 3));
check("the correct index is in range",
  all.every(({ q }) => q.correct >= 0 && q.correct < q.options.length));
check("no duplicated option text within a question",
  all.every(({ q }) => new Set(q.options).size === q.options.length));

console.log("\n[2] length does not give the answer away");

/*
 * RANK IS THE WRONG MEASURE. SPREAD IS THE RIGHT ONE.
 *
 * The first version of this check asked "is the correct option the
 * single longest", and flagged questions whose options were 74, 76, 81
 * and 75 characters. Nobody can see a five-character difference in a
 * seventy-five-character sentence, so that is not a tell — it is noise,
 * and chasing it would mean counting characters rather than writing
 * good distractors.
 *
 * What a learner can actually exploit is one option visibly longer than
 * the rest: the full explanation sitting among three curt dismissals.
 * So measure the SPREAD within each question, and the margin by which
 * the answer beats its nearest rival.
 */
const MARGIN = 1.25;   // 25% longer than the longest distractor is visible

const exploitable = all.filter(({ q }) => {
  const correct = (q.options[q.correct] ?? "").length;
  const rivals = q.options.filter((_, i) => i !== q.correct).map((o) => o.length);
  return correct > Math.max(...rivals) * MARGIN;
});
const rate = exploitable.length / all.length;
console.log(`       answer visibly longest (>${Math.round((MARGIN-1)*100)}% clear): ${exploitable.length}/${all.length} (${(100*rate).toFixed(0)}%)`);
check("the answer is rarely the visibly longest option (<= 15%)", rate <= 0.15,
  `${(100*rate).toFixed(0)}% — worst: ` +
  exploitable.slice(0, 3).map((r) => `${r.mod} "${r.q.q.slice(0, 34)}…"`).join(", "));

// The same idea per question: options should look like siblings.
const lopsided = all.filter(({ q }) => {
  const lens = q.options.map((o) => o.length);
  return Math.max(...lens) > Math.min(...lens) * 2.2 && Math.max(...lens) > 60;
});
check("no question has options of wildly different lengths (<= 2.2x)",
  lopsided.length === 0,
  `${lopsided.length}: ` + lopsided.slice(0, 3).map((r) => `${r.mod} "${r.q.q.slice(0, 30)}…"`).join(", "));

/*
 * THE SECOND TELL, FOUND WHILE FIXING THE FIRST.
 *
 * The right answer was option B in 214 of 241 questions. 89%. That is
 * a better score than "pick the longest" and it needs even less
 * thought. Same authoring habit behind it: you write the question, you
 * write the true answer while it is still in your head, and the
 * distractors get written after it — so the answer lands in slot two,
 * every time, in a set nobody was reading positionally.
 *
 * Unlike length, this one is mechanical to fix, and
 * tools/shuffle_quiz.py fixes it: options are ordered by a hash of the
 * question plus the option, which is stable, idempotent, and unrelated
 * to which one is true. This check is what stops it coming back the
 * next time a question is written by hand.
 */
console.log("\n[3] position does not give the answer away");
const byIndex = new Map<number, number>();
for (const { q } of all) byIndex.set(q.correct, (byIndex.get(q.correct) ?? 0) + 1);
const spread = [...byIndex.entries()].sort((a, b) => a[0] - b[0]);
console.log("       correct index: " +
  spread.map(([i, n]) => `${i}:${n} (${Math.round(100 * n / all.length)}%)`).join("  "));
const worst = Math.max(...byIndex.values()) / all.length;
check("no single option position holds the answer too often (<= 40%)",
  worst <= 0.40,
  `${Math.round(100 * worst)}% — run: python tools/shuffle_quiz.py`);

console.log("\n[4] per module");
for (const m of MODULES) {
  if (m.quiz.length === 0) continue;
  const hit = m.quiz.filter((q) => {
    const correct = (q.options[q.correct] ?? "").length;
    const rivals = q.options.filter((_, i) => i !== q.correct).map((o) => o.length);
    return correct > Math.max(...rivals) * MARGIN;
  }).length;
  const bad = hit / m.quiz.length > 0.34 && m.quiz.length >= 4;
  if (bad) { console.log(`  FAIL ${m.id}: answer visibly longest in ${hit}/${m.quiz.length}`); fails++; }
}
if (fails === 0) console.log("  ok   no module leans on length");

console.log(`\n${fails} failure(s).`);
process.exit(fails ? 1 : 0);
