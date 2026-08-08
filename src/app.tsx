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
import ReviewView from "~/components/ReviewView";
import ModuleNav from "~/components/ModuleNav";

type Tab = "theory" | "examples" | "coursework" | "quiz";

const TABS: [Tab, string][] = [
  ["theory", "01 THEORY"],
  ["examples", "02 EXAMPLES"],
  ["coursework", "03 COURSEWORK"],
  ["quiz", "04 CHECK"],
];

const FIRST_BUILT = MODULES.find((m) => m.state === "built")?.id ?? "m01";

type View = "module" | "glossary" | "review";

function readHash(): { view: View; id: string; tab: Tab } {
  if (/^#\/glossary/.test(location.hash)) {
    return { view: "glossary", id: FIRST_BUILT, tab: "theory" };
  }
  if (/^#\/review/.test(location.hash)) {
    return { view: "review", id: FIRST_BUILT, tab: "theory" };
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
  const [progress, setProgress] = useState<P.ProgressMap>(() => P.load());

  // Restore from the disk mirror when this browser has nothing stored --
  // a cleared cache or a fresh profile. Runs once, and only adopts the
  // file when there is no local work it could overwrite.
  useEffect(() => {
    let cancelled = false;
    void P.loadFromDisk().then((disk) => {
      if (cancelled || !disk) return;
      setProgress((local) => {
        const chosen = P.chooseProgress(local, disk);
        if (chosen !== local) P.save(chosen);
        return chosen;
      });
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
      return { ...m, quizAnswers: answers, quizScore: score };
    });

  const resetQuiz = () =>
    update(mod.id, (m) => ({ ...m, quizAnswers: {}, quizScore: 0 }));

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
          <span class="module-index">
            {sequenceOf(mod.id)}
            <span class="module-of"> / {SEQUENCE_LENGTH}</span>
          </span>
          <h1>{mod.title}</h1>
          <p>{mod.tagline}</p>
          {/* The id is what names the folder on disk, so it stays
              visible — just not pretending to be a position. */}
          <p class="module-disk">
            {mod.id.toUpperCase()} · <code>modules/{mod.id.slice(1)}-…</code>
          </p>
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

        <ModuleNav id={mod.id} onGo={(id) => go(id, "theory")} />
      </main>
    </div>
  );
}
