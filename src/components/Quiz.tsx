/* ============================================================
   Quiz.tsx — the per-module check.

   Adds the thing v1's quiz lacked: an explanation shown after you
   answer, right vs wrong. Getting a question wrong and being told only
   "wrong" is the least useful moment in a learning tool.
   ============================================================ */

import type { QuizQuestion } from "~/schema";
import { QUIZ_PASS_MARK } from "~/lib/progress";

interface Props {
  questions: QuizQuestion[];
  answers: Record<number, number>;
  onAnswer: (qi: number, oi: number) => void;
  onReset: () => void;
}

export default function Quiz({ questions, answers, onAnswer, onReset }: Props) {
  if (questions.length === 0) {
    return <div class="locked-msg">No quiz for this module yet.</div>;
  }

  const answered = Object.keys(answers).length;
  const score = questions.reduce(
    (n, q, i) => n + (answers[i] === q.correct ? 1 : 0),
    0,
  );
  const complete = answered === questions.length;

  return (
    <div class="quiz">
      <h2>Quick check</h2>
      <p>
        {questions.length} questions. Score {QUIZ_PASS_MARK} or more, with the coursework
        checklist complete, to mark this module done.
      </p>

      {questions.map((q, qi) => {
        const chosen = answers[qi];
        const done = chosen !== undefined;
        return (
          <div class="quiz-q" key={qi}>
            <div class="quiz-q-text">
              {qi + 1}. {q.q}
            </div>
            <div class="quiz-options">
              {q.options.map((opt, oi) => {
                let cls = "quiz-option";
                if (done) {
                  if (oi === q.correct) cls += " correct";
                  else if (oi === chosen) cls += " wrong";
                  else cls += " muted";
                }
                return (
                  <button
                    key={oi}
                    type="button"
                    class={cls}
                    disabled={done}
                    onClick={() => onAnswer(qi, oi)}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {done && q.explain && (
              <div class={`quiz-explain${chosen === q.correct ? " ok" : ""}`}>
                {q.explain}
              </div>
            )}
          </div>
        );
      })}

      <div class="quiz-score">
        <span>
          {answered} / {questions.length} answered
          {answered > 0 && <> · {score} correct</>}
        </span>
        {complete && (
          <strong class={score >= QUIZ_PASS_MARK ? "pass" : "fail"}>
            {score >= QUIZ_PASS_MARK ? "PASSED" : `Need ${QUIZ_PASS_MARK} to pass`}
          </strong>
        )}
        {answered > 0 && (
          <button class="btn-secondary" type="button" onClick={onReset}>
            RESET
          </button>
        )}
      </div>
    </div>
  );
}
