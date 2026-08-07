/* ============================================================
   ReviewView.tsx — the questions you got wrong, and why.

   The point is not the score. A quiz that tells you "4/6" and stops has
   wasted the most useful moment in it: you have just demonstrated a
   specific misunderstanding, and that is exactly when the explanation
   lands. So this shows the question, what you picked, what was right,
   and the reasoning — with a route back to the module.
   ============================================================ */

import { MODULES } from "~/content";
import type { ProgressMap } from "~/lib/progress";
import { moduleOf, weakModules, QUIZ_PASS_MARK } from "~/lib/progress";

interface Props {
  progress: ProgressMap;
  onGoToModule: (id: string, tab?: "theory" | "quiz") => void;
}

export default function ReviewView({ progress, onGoToModule }: Props) {
  const built = MODULES.filter((m) => m.state === "built");
  const weak = weakModules(progress, built);

  // Every individually wrong answer, across every module — including in
  // modules that passed overall. Scoring 4/6 still means two things are
  // misunderstood, and those are worth seeing.
  const missed = built.flatMap((m) => {
    const answers = moduleOf(progress, m.id).quizAnswers ?? {};
    return m.quiz
      .map((q, i) => ({ mod: m, q, i, chosen: answers[i] }))
      .filter((r) => r.chosen !== undefined && r.chosen !== r.q.correct);
  });

  const attempted = built.filter(
    (m) => Object.keys(moduleOf(progress, m.id).quizAnswers ?? {}).length > 0,
  );

  if (attempted.length === 0) {
    return (
      <div class="review">
        <h2>Review weak spots</h2>
        <div class="locked-msg">
          Nothing to review yet. Answer a module's CHECK questions and anything
          you get wrong will collect here, with the reasoning.
        </div>
      </div>
    );
  }

  return (
    <div class="review">
      <h2>Review weak spots</h2>
      <p>
        {attempted.length} module{attempted.length === 1 ? "" : "s"} attempted ·{" "}
        {missed.length} question{missed.length === 1 ? "" : "s"} answered
        incorrectly
        {weak.length > 0 && (
          <>
            {" "}
            · {weak.length} below the {QUIZ_PASS_MARK}-mark pass
          </>
        )}
        .
      </p>

      {weak.length > 0 && (
        <div class="callout callout-warn">
          <span class="callout-label">Not yet passed</span>
          <div>
            {weak.map((m, i) => (
              <>
                {i > 0 && " · "}
                <button
                  class="glossary-tag"
                  type="button"
                  onClick={() => onGoToModule(m.id, "quiz")}
                >
                  {m.id.toUpperCase()} {m.title}
                </button>
              </>
            ))}
          </div>
        </div>
      )}

      {missed.length === 0 ? (
        <div class="locked-msg">
          Nothing wrong so far — every question you've answered was correct.
        </div>
      ) : (
        <ul class="weak-spot-list">
          {missed.map(({ mod, q, i, chosen }) => (
            <li class="weak-spot-item" key={`${mod.id}-${i}`}>
              <button
                class="weak-spot-module"
                type="button"
                onClick={() => onGoToModule(mod.id, "theory")}
              >
                {mod.id.toUpperCase()} · {mod.title}
              </button>
              <div class="weak-spot-q">{q.q}</div>
              <div class="weak-spot-answer">
                <span class="wrong">
                  You chose: {q.options[chosen as number]}
                </span>
                <span class="right">Correct: {q.options[q.correct]}</span>
              </div>
              {q.explain && <div class="weak-spot-why">{q.explain}</div>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
