/* ============================================================
   app.tsx — shell, routing and state.
   ============================================================ */

import { useEffect, useMemo, useState } from "preact/hooks";
import { MODULES, MODULE_BY_ID } from "~/content";
import * as P from "~/lib/progress";
import { probe, type HelperStatus } from "~/lib/api";
import Sidebar from "~/components/Sidebar";
import Blocks from "~/components/Blocks";
import Quiz from "~/components/Quiz";

type Tab = "theory" | "examples" | "coursework" | "quiz";

const TABS: [Tab, string][] = [
  ["theory", "01 THEORY"],
  ["examples", "02 EXAMPLES"],
  ["coursework", "03 COURSEWORK"],
  ["quiz", "04 CHECK"],
];

const FIRST_BUILT = MODULES.find((m) => m.state === "built")?.id ?? "m01";

function readHash(): { id: string; tab: Tab } {
  const m = /^#\/(m\d{2})(?:\/(\w+))?/.exec(location.hash);
  const rawId = m?.[1];
  const rawTab = m?.[2];
  const id =
    rawId !== undefined && MODULE_BY_ID[rawId]?.state === "built" ? rawId : FIRST_BUILT;
  const tab: Tab = TABS.some(([t]) => t === rawTab) ? (rawTab as Tab) : "theory";
  return { id, tab };
}

export default function App() {
  const [route, setRoute] = useState(readHash);
  const [progress, setProgress] = useState<P.ProgressMap>(() => P.load());
  const [helper, setHelper] = useState<HelperStatus>({
    available: false,
    vivado: false,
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
      return { ...m, quizAnswers: answers, quizScore: score };
    });

  const resetQuiz = () =>
    update(mod.id, (m) => ({ ...m, quizAnswers: {}, quizScore: 0 }));

  const blocksFor = (tab: Tab) =>
    tab === "theory" ? mod.theory : tab === "examples" ? mod.examples : mod.coursework;

  return (
    <div class="app">
      <Sidebar
        progress={progress}
        currentId={mod.id}
        onSelect={(id) => go(id, "theory")}
        builtCount={builtModules.length}
        completeCount={completeCount}
      />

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
          <span class="module-index">{mod.id.toUpperCase()}</span>
          <h1>{mod.title}</h1>
          <p>{mod.tagline}</p>
        </div>

        <section class="panel">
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
      </main>
    </div>
  );
}
