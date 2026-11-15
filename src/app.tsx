/* ============================================================
   app.tsx — shell, routing and state.
   ============================================================ */

import { useEffect, useMemo, useState } from "preact/hooks";
import {
  MODULES,
  MODULE_BY_ID,
  sequenceOf,
  SEQUENCE_LENGTH,
} from "~/content";
import * as P from "~/lib/progress";
import { probe, type HelperStatus } from "~/lib/api";
import Sidebar from "~/components/Sidebar";
import Blocks from "~/components/Blocks";
import Quiz from "~/components/Quiz";
import GlossaryView from "~/components/GlossaryView";
import SyntaxView from "~/components/SyntaxView";
import ReviewView from "~/components/ReviewView";
import ModuleNav from "~/components/ModuleNav";

type Tab = "theory" | "examples" | "coursework" | "quiz";

const TABS: [Tab, string][] = [
  ["theory", "01 THEORY"],
  ["examples", "02 EXAMPLES"],
  ["coursework", "03 COURSEWORK"],
  ["quiz", "04 CHECK"],
];

const FIRST_BUILT = MODULES.find((m) => m.state === "built")?.id ?? "m03";

type View = "module" | "glossary" | "review" | "syntax";

/** 1 -> "1st", 2 -> "2nd", 11 -> "11th", 21 -> "21st".
 *
 * A word, not a bare number, so "Module 1 · 1st of 33" cannot be
 * misread as a second numbering scheme competing with the first. */
function ordinal(n: number): string {
  const rem100 = n % 100;
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`;
  const suffix = { 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th";
  return `${n}${suffix}`;
}

function readHash(): { view: View; id: string; tab: Tab } {
  if (/^#\/glossary/.test(location.hash)) {
    return { view: "glossary", id: FIRST_BUILT, tab: "theory" };
  }
  if (/^#\/review/.test(location.hash)) {
    return { view: "review", id: FIRST_BUILT, tab: "theory" };
  }
  if (/^#\/syntax/.test(location.hash)) {
    return { view: "syntax", id: FIRST_BUILT, tab: "theory" };
  }
  const m = /^#\/(m\d{2})(?:\/(\w+))?/.exec(location.hash);
  const rawId = m?.[1];
  const rawTab = m?.[2];
  const id =
    rawId !== undefined && MODULE_BY_ID[rawId]?.state === "built" ? rawId : FIRST_BUILT;
  const tab: Tab = TABS.some(([t]) => t === rawTab) ? (rawTab as Tab) : "theory";
  return { view: "module", id, tab };
}

export default function App() {
  const [route, setRoute] = useState(readHash);
  // Answers given to a quiz that has since changed are discarded on the
  // way in. Everything else in a module survives -- only quiz answers
  // are stored as bare indices into a list that can be reordered.
  const [staleQuiz, setStaleQuiz] = useState<string[]>([]);
  const [progress, setProgress] = useState<P.ProgressMap>(() => {
    const { progress: p, cleared } = P.dropStaleQuizAnswers(P.load(), MODULES);
    if (cleared.length) setTimeout(() => setStaleQuiz(cleared), 0);
    return p;
  });

  // Restore from the disk mirror when this browser has nothing stored --
  // a cleared cache or a fresh profile. Runs once, and only adopts the
  // file when there is no local work it could overwrite.
  useEffect(() => {
    let cancelled = false;
    void P.loadFromDisk()
      .then((disk) => {
        if (cancelled) return;
        setProgress((local) => {
          // The mirror on disk predates stamps just as localStorage does,
          // so it gets the same treatment -- BEFORE the merge. Dropping
          // only afterwards let a long stale attempt on disk win the merge
          // over a short current one in this browser, and then be thrown
          // away, taking the current answers with it.
          const diskClean = disk ? P.dropStaleQuizAnswers(disk, MODULES) : null;
          const merged = P.chooseProgress(local, diskClean?.progress ?? null, (id) => {
            const m = MODULE_BY_ID[id];
            return m ? P.quizStamp(m.quiz) : undefined;
          });
          const { progress: chosen, cleared: after } = P.dropStaleQuizAnswers(merged, MODULES);
          // A module is only "cleared" for the reader if nothing current
          // survived the merge for it.
          const cleared = [...(diskClean?.cleared ?? []), ...after].filter(
            (id) => Object.keys(chosen[id]?.quizAnswers ?? {}).length === 0,
          );
          if (cleared.length) setStaleQuiz((prev) => [...new Set([...prev, ...cleared])]);
          // Adopt before unlocking the mirror, so the first thing written
          // to disk is the merged state and not whatever this session has
          // happened to touch so far.
          if (chosen !== local) {
            P.markHydrated();
            P.save(chosen);
            return chosen;
          }
          P.markHydrated();
          return local;
        });
      })
      .finally(() => {
        // Even when there is no file, no helper, or the read failed:
        // saving must resume, or nothing would ever be mirrored again.
        if (!cancelled) P.markHydrated();
      });
    return () => { cancelled = true; };
  }, []);
  const [helper, setHelper] = useState<HelperStatus>({
    available: false,
    vivado: false,
    ghdl: false,
    backend: null,
    exercises: 0,
  });

  /* --- routing --- */
  useEffect(() => {
    const onHash = () => setRoute(readHash());
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, []);

  const go = (id: string, tab: Tab = "theory") => {
    location.hash = `#/${id}/${tab}`;
  };
  const goView = (v: Exclude<View, "module">) => {
    location.hash = `#/${v}`;
  };

  /* --- helper probe ---
     Probed once on mount, then kept up to date. This matters because the
     two processes start independently: if the dev server is launched
     first, the page loads and probes before start_waveform.bat exists,
     and a single probe would leave the app insisting the helper isn't
     running until you happened to reload. Poll while it's absent, stop
     once it answers, and re-check on focus so it also notices a helper
     that has since been closed. */
  useEffect(() => {
    const ac = new AbortController();
    let timer: number | undefined;
    let stopped = false;

    const check = async () => {
      if (stopped) return;
      const s = await probe(ac.signal);
      if (stopped) return;
      setHelper(s);
      if (!s.available) timer = setTimeout(check, 3000) as unknown as number;
    };

    const onFocus = () => {
      clearTimeout(timer);
      check();
    };

    check();
    addEventListener("focus", onFocus);
    return () => {
      stopped = true;
      clearTimeout(timer);
      removeEventListener("focus", onFocus);
      ac.abort();
    };
  }, []);

  /* --- progress --- */
  const update = (id: string, fn: (mp: P.ModuleProgress) => P.ModuleProgress) => {
    setProgress((prev) => {
      const next = { ...prev, [id]: fn(prev[id] ?? {}) };
      P.save(next);
      return next;
    });
  };

  const mod = MODULE_BY_ID[route.id];

  // Mark theory/examples as seen once visited — cheap signal of engagement
  // that feeds the sidebar's "in progress" state.
  useEffect(() => {
    if (!mod || mod.state !== "built") return;
    const tab = route.tab;
    if (tab !== "theory" && tab !== "examples") return;
    if (P.moduleOf(progress, mod.id)[tab]) return;
    // Spread a concrete key rather than a computed one — a computed key of
    // union type widens to a string index signature under strict mode.
    update(mod.id, (mp) => ({
      ...mp,
      ...(tab === "theory" ? { theory: true } : { examples: true }),
    }));
  }, [route.id, route.tab, mod]);

  const builtModules = useMemo(() => MODULES.filter((m) => m.state === "built"), []);
  const completeCount = useMemo(
    () => builtModules.filter((m) => P.moduleState(progress, m) === "high").length,
    [progress, builtModules],
  );

  if (!mod) return <div class="locked-msg">Unknown module.</div>;

  const mp = P.moduleOf(progress, mod.id);
  const checks = mp.checks ?? {};

  const toggleCheck = (itemId: string) =>
    update(mod.id, (m) => ({
      ...m,
      checks: { ...(m.checks ?? {}), [itemId]: !(m.checks ?? {})[itemId] },
    }));

  const answerQuiz = (qi: number, oi: number) =>
    update(mod.id, (m) => {
      const answers = { ...(m.quizAnswers ?? {}), [qi]: oi };
      const score = mod.quiz.reduce((n, q, i) => n + (answers[i] === q.correct ? 1 : 0), 0);
      // Stamped with the quiz as it stands right now, so a later edit to
      // these questions invalidates the answers instead of quietly
      // reinterpreting them against a different option order.
      return { ...m, quizAnswers: answers, quizScore: score, quizStamp: P.quizStamp(mod.quiz) };
    });

  const resetQuiz = () =>
    // quizScore undefined, not 0: a stored 0 with no stamp was read on the
    // next load as answers to an old quiz, and announced as such.
    update(mod.id, (m) => ({ ...m, quizAnswers: {}, quizScore: undefined, quizStamp: undefined }));

  const blocksFor = (tab: Tab) =>
    tab === "theory" ? mod.theory : tab === "examples" ? mod.examples : mod.coursework;

  const sidebar = (
    <Sidebar
      progress={progress}
      currentId={route.view === "module" ? mod.id : ""}
      onSelect={(id) => go(id, "theory")}
      builtCount={builtModules.length}
      completeCount={completeCount}
      view={route.view}
      onSelectView={goView}
      weakCount={P.weakModules(progress, builtModules).length}
    />
  );

  if (route.view !== "module") {
    return (
      <div class="app">
        {sidebar}
        <main class="main">
          <section class="panel view-panel">
            {route.view === "glossary" ? (
              <GlossaryView onGoToModule={(id) => go(id, "theory")} />
            ) : route.view === "syntax" ? (
              <SyntaxView onGoToModule={(id) => go(id, "theory")} />
            ) : (
              <ReviewView progress={progress} onGoToModule={go} />
            )}
          </section>
        </main>
      </div>
    );
  }

  return (
    <div class="app">
      {sidebar}

      <main class="main">
        <header class="tabbar">
          {TABS.map(([t, label]) => (
            <button
              key={t}
              type="button"
              class={`tab${route.tab === t ? " active" : ""}`}
              onClick={() => go(mod.id, t)}
            >
              {label}
            </button>
          ))}
        </header>

        <div class="module-heading">
          {/* The ID leads, because the ID is what everything else uses.
              Section headings are numbered by it (26.1), the folder on
              disk is named by it, and 345 cross-references in the prose
              say "Module 11's delay line" meaning module SEVEN, not the
              seventh thing you happen to read.

              Position is a route through the modules and it has already
              changed once: this module is the 26th written and the 1st
              taught. Leading with "1 / 33" next to a heading reading
              "26.1" invited exactly the question it got — two numbers
              on one screen with nothing saying they measure different
              things. */}
          <span class="module-index">
            Module {mod.id.slice(1)}
            <span class="module-of">
              {" "}· {ordinal(sequenceOf(mod.id))} of {SEQUENCE_LENGTH}
            </span>
          </span>
          <h1>{mod.title}</h1>
          <p>{mod.tagline}</p>
          {/* The folder path and the section-numbering convention used to
              be spelled out here. Both were true and neither earned its
              line: the section numbers are visible in the headings a
              couple of centimetres below, and the folder is named in
              every fileRef block on the coursework tab. A caption that
              only restates what is already on screen is noise. */}
        </div>

        <section class="panel">
          {route.tab === "quiz" && staleQuiz.includes(mod.id) && (
            <div class="quiz-reset-note">
              <b>Your previous answers to this quiz were cleared.</b> The
              questions or their options have changed since you took it, and a
              saved answer is an option <em>number</em> — once the options
              move, that number points at something you did not choose. Rather
              than quietly rescore you against a quiz you never sat, they have
              been discarded. Everything else in this module is untouched.
            </div>
          )}
          {route.tab === "quiz" ? (
            <Quiz
              questions={mod.quiz}
              answers={mp.quizAnswers ?? {}}
              onAnswer={answerQuiz}
              onReset={resetQuiz}
            />
          ) : (
            <Blocks
              blocks={blocksFor(route.tab)}
              helper={helper}
              checks={checks}
              onToggleCheck={toggleCheck}
            />
          )}
        </section>

        <ModuleNav id={mod.id} onGo={(id) => go(id, "theory")} />
      </main>
    </div>
  );
}
