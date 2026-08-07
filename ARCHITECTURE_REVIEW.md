# Waveform — Architecture Review

*7 August 2026 · reviewing commit `05ba47f`*

A description of what the app is now, what's structurally wrong with it, and what it
could become. Written to be argued with — the recommendations at the end are opinions,
and the reasoning is shown so you can disagree with the reasoning rather than just the
conclusion.

---

## 1. What the architecture is today

Waveform is a **zero-build, dependency-free static web app with an optional local
Python sidecar** that shells out to the real Vivado toolchain.

### The pieces

| Layer | File | Size | Role |
|---|---|---|---|
| Shell | `index.html` | 82 lines | Static DOM skeleton, two `<script>` tags. No templating, no bundler. |
| Engine + content | `app.js` | **408 KB / 6,456 lines** | Everything: syllabus, router, renderer, progress, syntax highlighter, exercise registry, glossary — **and all 20 modules of course content**. |
| Visuals | `visuals.js` | 92 KB / 2,015 lines | 27 interactive renderers + 5 shared primitives (`timingDiagramSVG`, `plotXY`, `vizControls`, `vizPlayback`, `vizLoop`). |
| Styling | `styles.css` | 27 KB | Hand-written, CSS-variable themed. |
| Sim helper | `tools/waveform_server.py` | 16.5 KB | Localhost HTTP server: serves the app + `POST /api/run`. |
| Source of truth for sims | `exercises.json` | 17 KB | Generated from `app.js` by `tools/sync_exercises.py`. Server's allowlist. |
| Real VHDL | `modules/NN-name/**/*.vhd` | 82 files | What Vivado actually compiles. |
| Standalone runner | `run_test.bat` | 22 KB | Menu-driven batch runner, hand-maintained. |
| Quality gates | `tools/` | 6 scripts | Lint, 2 visual test suites, server test suite, exercise sync, Vivado scaffold. |

### How content is modelled

Each module is a JS object literal compiled into `app.js`:

```js
const M17 = {
  id: "m17", index: 17, title: "GPIO Interfacing", tagline: "...",
  theoryHTML: `...~8 KB of HTML with embedded SVG and viz() calls...`,
  examplesHTML: `...`,
  courseworkHTML: `...`,
  quiz: [ { q, options, correct }, ...6 ]
};
MODULE_CONTENT.m17 = M17;
```

Visuals are late-bound: content emits `viz("debounceFilter", cfg)` → a placeholder
`<div>` → `initVisuals(root)` hydrates it after render. That indirection is good design
and worth keeping.

### How a simulation actually runs

```
browser  ──POST /api/run {key:"ex2_mux4to1"}──►  waveform_server.py
                                                      │ look up key in exercises.json (allowlist)
                                                      │ generate temp .bat in .sim_work/
                                                      ▼
                                                 xvhdl → xelab → xsim
                                                      │
browser  ◄──── {verdict, passes, fails, transcript} ──┘
```

The security boundary here is genuinely well done and should survive any rewrite:
127.0.0.1-only bind, **exercise key only** (never a path or command from the page),
path-traversal refusal, scratch dir isolation, and a test suite that asserts all of it.

### State

`localStorage["waveform_progress_v1"]` — the only persistence. Per-browser, no export.

---

## 2. What's actually wrong

Ranked by consequence, with evidence.

### 2.1 🔴 Live bug: 19 of 20 modules can never be marked complete

`wireChecklist()` (app.js:6370) hardcodes **Module 1's** checklist item names for
*every* module:

```js
const allDone = ["half_adder","full_adder","ripple","testbench"].every(k => p2["cw_"+k]);
p2.coursework = allDone;
```

But every module declares its own items. M17's are `edge, reset, signals, update`.
`p2["cw_half_adder"]` is `undefined` there, so `allDone` is permanently `false`, so
`p.coursework` never becomes `true`, so `moduleState()` (app.js:62) — which requires
`p.coursework && p.quizScore >= 4` — can never return `"high"`.

Verified across all 20 modules: **only M01 can ever reach complete.** The sidebar
progress ring and "MODULES HIGH" counter have been silently wrong for 19 modules.

This is the tell for the whole review: the bug exists *because* the checklist items live
in an HTML string instead of in data. If items were declared as
`coursework: { items: ["edge","reset",...] }`, this bug would be **unrepresentable**.

### 2.2 🔴 The VHDL shown in the app is not the VHDL that runs — and has already drifted

36 `codeBlock()` calls name a `.vhd` file. 10 have a real counterpart on disk.
**7 of those 10 differ from the disk version.**

The drift so far is comment-only, and the *disk* copies are the better ones — at some
point the files were improved and `app.js` wasn't updated. Example, `ex1_mac_unit.vhd`:

```diff
  entity mac_unit is
      generic (
-         DATA_WIDTH : integer := 8;
-         ACC_WIDTH  : integer := 24
+         DATA_WIDTH : integer := 8;   -- width of each input operand
+         ACC_WIDTH  : integer := 24   -- accumulator width — generous headroom by design
```

Today it's cosmetic. The mechanism guarantees it eventually won't be. In a teaching
tool, "the listing on screen isn't what the RUN button compiled" is a correctness
failure, not a tidiness one — and it directly undercuts the question you asked earlier
about editing a file and re-running it. The run picks up your edit; **the listing on
screen doesn't.**

### 2.3 🟠 87.5% of `app.js` is content, not code

355 KB of the 406 KB is the twenty `M01`–`M20` literals. The engine is ~51 KB.

Consequences:
- One unbalanced backtick in Module 14's prose is a **syntax error that blanks the
  entire app**, modules 1–13 included. There is no fault isolation between content
  units.
- Every content edit touches the same file as the engine — diff noise, and no way to
  review "content changes" separately from "behaviour changes".
- `tools/lint_content.js` exists and does heuristic `<div>`-balance counting *precisely
  because* there's no schema to validate against. It's a workaround for the missing
  content model.

### 2.4 🟠 The exercise list has three sources of truth

`RUN_COMMANDS` (app.js, canonical) → `exercises.json` (generated ✅) → and separately
`run_test.bat` (22 KB, hand-maintained, drifts freely). `sync_exercises.py` only covers
the first hop.

### 2.5 🟡 Progress is localStorage-only

For a multi-month self-study course: no export, no backup, doesn't follow you between
machines or browsers, and is one "clear browsing data" away from gone. There's also no
record of *when* you did something, which forecloses streaks, time-tracking, and spaced
repetition.

### 2.6 🟡 Rendering is `innerHTML` + globals + inline `onclick`

Every interactive control is a global function (`answerQuiz`, `toggleSolution`,
`runSimulation`). It works, and for content this size it's fast enough. But there's no
component isolation, so any new stateful UI (an editor, a waveform pane, a settings
panel) has to reach into globals too, and the pattern gets worse the more you add.

### 2.7 🟡 The Vivado GUI is doing a job the app could do better

We just spent two rounds on "the waveform window is blank". The root cause was xsim's
GUI startup ordering — but the deeper issue is that **launching a 1.5 GB IDE to look at
six signals is disproportionate**. It takes ~30 s of board-file warnings to show you
what `timingDiagramSVG` — a primitive you already have, in `visuals.js` — could draw
instantly. More on this in §3.

---

## 3. Options

### The framing question

"Web app or `.exe`?" is a **packaging** question, and packaging should follow
capability. The more useful question is *what do you want it to do that it can't do
now* — the answer to that mostly determines the packaging for you. So each option below
leads with the capability it unlocks.

---

### Option A — Keep the architecture, separate content from engine

**Change:** Move each module out of `app.js` into `content/m17.js` (or `.json`, or
Markdown-with-frontmatter). Engine drops to ~50 KB. Content gets a schema and a
validator. VHDL stops being duplicated — the app *reads* `modules/**/*.vhd` and renders
it, so there is exactly one copy.

**Unlocks:** Fault isolation (a broken module doesn't kill the app). Reviewable content
diffs. Schema validation replacing heuristic linting. A sane authoring path for modules
21+. Kills bugs 2.1, 2.2, 2.3, and 2.4 outright.

**Cost:** `fetch()` doesn't work over `file://` (CORS), so this *requires* the server for
the normal path. Mitigate with a small build script that inlines everything into one
portable `waveform.html` for the no-server case — you get both, and the single-file
build is genuinely nice for sharing.

**Verdict:** Not optional. This is the prerequisite for nearly everything else, and it
fixes the live bug as a side effect.

---

### Option B — In-browser waveform viewer (kill the Vivado GUI dependency)

**Change:** Have the helper run xsim with `log_wave -r /` and export a VCD alongside the
transcript. Ship the VCD back in the JSON response. Parse and render it in-page.

**Unlocks:** Waveforms in ~1 s instead of ~40 s, in the same window, with no board-part
warnings and no GUI ordering quirks. And you'd render them with the *same visual
language* as the teaching diagrams — the CDC visual and the real CDC waveform would look
like the same thing, which is pedagogically valuable in a way Vivado's viewer can't be.

**Cost:** A VCD parser (a few hundred lines — the format is simple) and a zoom/pan
waveform component. `timingDiagramSVG` gets you maybe 60% there; the rest is real work.

**Verdict:** Highest user-visible payoff of anything on this list. Keep a "open in
Vivado" button for the times you want the full tool.

---

### Option C — In-app code editor

**Change:** CodeMirror 6 (or Monaco) bound to the real file on disk, with a
`POST /api/save` endpoint (allowlisted to exercise files, same key-only discipline as
`/api/run`). Edit → Run → see transcript → see waveform, without leaving the app.

**Unlocks:** The actual learning loop, tightened to seconds. Also makes coursework
skeletons work the way they're meant to: you'd type into the TODO block in place.

**Cost:** ~150 KB dependency (first one in the project — worth noting given "zero
deps" is currently a real virtue). A write endpoint widens the server's threat surface;
doable safely but needs the same care `/api/run` got.

**Verdict:** Strong, and it depends on Option A being done first (the editor needs a
file identity to bind to, which the current content model doesn't give it).

---

### Option D — Package as a desktop app

Four realistic routes:

| | Size | Toolchain needed | Notes |
|---|---|---|---|
| **pywebview + PyInstaller** | ~15 MB | Python (**already have it**) | Reuses `waveform_server.py` nearly as-is. System webview. Single `.exe`. |
| **Tauri** | ~5 MB | Rust | Smallest and fastest, but adds a Rust toolchain you don't currently have. |
| **Electron** | ~150 MB | Node/npm | Simplest and most documented; heaviest, and drags in npm. |
| **Neutralino** | ~2 MB | minimal | Tiny, but a much smaller ecosystem to lean on. |

**Unlocks:** A real icon and Start-menu entry. No "keep this black console window open".
No port, no browser. Native file dialogs, auto-detect Vivado, proper first-run setup.
Feels like a product rather than a project.

**Cost:** A build/release step. Windows SmartScreen will flag an unsigned `.exe` (code
signing is ~£200/yr, or you live with the warning). And you lose "it's just files I can
open and read", which has real value for something you're also using as a reference.

**Verdict:** Worth doing — but *later*, once the internals have settled. Packaging a
structure you're still changing means paying the packaging cost repeatedly.

---

### Option E — Simulate in the browser (GHDL → WASM)

**Change:** Add GHDL-compiled-to-WASM as a second simulator backend. Vivado stays as the
authority; WASM handles the instant feedback loop.

**Unlocks:** This is the big one. The app becomes **fully self-contained** — no Vivado,
no Python, no install, no config. Run it on a laptop with nothing installed. Run it on a
phone. Send someone a link and they're compiling VHDL in 5 seconds. It also makes
compile-on-keystroke feasible, which changes what the app can teach (live error
squiggles, instant "what if I change this generic").

**Cost:** Real integration work. GHDL's VHDL-2008 coverage is good but not
bit-identical to xsim, so you'd be maintaining a two-backend story ("GHDL says pass,
Vivado is the truth"). That divergence is a teaching hazard if not handled carefully.

**Verdict:** The most transformative option and the most speculative. Do it after A and
B, if the self-contained property turns out to matter to you.

---

### Option F — VS Code extension

**Change:** Ship the whole thing as an extension. Webview panels for theory and visuals,
the real editor for code, tasks for simulation, the existing file tree for navigation.

**Unlocks:** You get a professional editor, git, terminal, and file management for free
— and it puts the learning material *in the place the work happens*.

**Cost:** Rebuilds the navigation/layout model around VS Code's. Ties the project to one
editor. The reading-and-visuals half of the app is genuinely worse inside a panel than
in a full window.

**Verdict:** Interesting, and a legitimately different bet — but I don't think it suits
this project. Waveform is ~60% *reading and looking at diagrams*, and that's the part VS
Code serves worst.

---

### Anti-recommendations

- **A React/Vue/Svelte rewrite.** The rendering layer is not the bottleneck; the content
  model is. A framework would add a build step and a dependency tree while leaving the
  actual problem (§2.1–2.4) untouched. If you later want components, do it *after*
  content is separated, and consider Preact or Lit for a fraction of the cost.
- **Hosting it as a public web app.** Kills offline use, and calling
  `http://127.0.0.1:8756` from an `https://` page needs CORS setup and is fragile across
  browsers. If you want it shareable, the answer is Option E, not hosting.
- **A database.** A JSON file plus export/import covers everything you need for years.

---

## 4. Recommendation

*Revised after your answers: build for yourself now but **plan to share later**; you
want to **edit VHDL inside the app**; you're **happy to install things**; and you'll
**go all out on tooling where it earns its place**.*

That combination changes three of my initial calls, so here's the revised version with
the reasoning shown.

### 4.1 What changed, and why

**A real framework is now justified.** My initial instinct was to avoid one — the
rendering layer isn't the bottleneck, the content model is. That's still true for
*displaying prose*. But an in-app editor, a waveform pane, live simulation state, and a
settings panel are genuinely component-shaped, stateful work, and doing that on top of
`innerHTML` + global `onclick` handlers gets worse with every feature. Given you're
willing to take a build step, the calculus flips.

**Sharing is the constraint nobody named.** Right now the app requires **Vivado** — a
100 GB+ install behind an AMD account. That's a fine dependency for you (it's already
there and it's what you're learning against) and a fatal one for anyone you send this
to. So if sharing is a real goal, the single highest-leverage architectural change is
**supporting a second simulator backend**.

**But not WASM — native GHDL.** I initially framed this as a zero-install/WASM play. You
said installs are fine, which makes the much simpler option correct: **GHDL as a native
binary** (~50 MB, free, open source, `winget`/`apt`/`brew` installable, strong VHDL-2008
support). You get the entire sharing benefit for a fraction of the WASM integration
cost, and no second toolchain to compile. Vivado stays the authority; GHDL is the fast,
portable path. Revisit WASM only if browser-only ever becomes a goal in itself.

**The Python dependency is being underused.** Today it shells out to Vivado and nothing
more. But the moment you commit to Python you get **numpy/scipy** — which for a *DSP*
course is a major unlock, not a nice-to-have:

- Generate **golden reference models** in scipy (`scipy.signal.firwin`, `lfilter`, `fft`)
  and diff them against your VHDL simulation output.
- Plot **quantisation error**: ideal float response vs your Q1.15 fixed-point
  implementation, on the same axes.
- Auto-generate testbench stimulus and expected-value arrays from the reference model —
  replacing the by-hand cycle-accurate Python modelling we've been doing manually for
  every module so far, with something repeatable.

That last point is the one to notice: **it turns the project's existing verification
discipline into infrastructure.** It's also exactly what the job looks like
professionally — model in Python, implement in VHDL, prove they agree.

### 4.2 The recommended stack

| Layer | Choice | Why |
|---|---|---|
| Build | **Vite** | Fast, minimal config, first-class TS. |
| Language | **TypeScript** | The content schema is the whole point of the refactor; types are how you enforce it. |
| UI | **Preact + htm**, or React | Preact is ~4 KB and the ecosystem is compatible. Use React if you'd rather have the mainstream option. |
| Content | **MDX** or typed TS modules + **Zod** schema | Prose stays writable; structure gets validated. Replaces the heuristic div-counting lint. |
| Editor | **CodeMirror 6** | Lighter than Monaco, better mobile/touch behaviour, good VHDL mode support. |
| Backend | **FastAPI** (replacing hand-rolled `http.server`) | Keeps the security model, adds schema validation, async, and auto-generated API docs. |
| Golden models | **numpy / scipy** | See above — the biggest content-quality unlock available. |
| Simulators | **Vivado xsim** (authority) + **GHDL** (fast/portable) | Makes sharing viable. |
| Waveforms | **VCD parse + custom renderer** | Reuses your existing visual language; retires the Vivado GUI. |
| Packaging | **Tauri v2**, Python helper as a bundled sidecar | ~5 MB binary, real installer, cross-platform. |

### 4.3 Staged plan

**Stage 0 — Fix what's broken** *(done in this session)*
- ✅ Checklist bug (§2.1) — completion set now derived from each module's own items,
  with self-healing for progress saved while the bug was live, plus a lint guard
  (`lint_content.js` check 6) that fails the build if it's ever hardcoded again.
- ⬜ VHDL duplication (§2.2) — folds naturally into Stage 1.

**Stage 1 — Scaffold + content extraction** *(the foundation)*
Stand up Vite/TS/Preact alongside the current app rather than replacing it in one go.
Define the content schema in Zod. Migrate modules one at a time — the old app keeps
working throughout. VHDL stops being duplicated: the app reads `modules/**/*.vhd` as the
single source. Fold `run_test.bat` generation into `sync_exercises.py`.

**Stage 2 — Simulation layer** ✅ *done*
GHDL added as a second backend with automatic selection; VCD capture from both.

> **Revision: the FastAPI rewrite was dropped.** On implementation it didn't
> justify itself. The helper exposes *one* endpoint that accepts *one*
> allowlisted key — FastAPI's schema validation, async and generated docs all
> solve problems this doesn't have. Against that, it would have added a pip
> dependency to something that currently runs on a bare Python install and is
> launched by double-clicking a `.bat`. The security model is the valuable part
> of that file and it was already written and tested. Rewriting working,
> well-covered code to use a framework it doesn't need is churn, not progress.

**Stage 3 — The features you actually want**
In-app CodeMirror editor with save-and-run. In-browser waveform viewer fed by the VCDs
from Stage 2. This is where the app starts feeling like a product.

**Stage 4 — DSP golden models**
scipy reference models per module; error/response plots alongside simulation output;
generated testbench stimulus.

**Stage 5 — Package and share**
Tauri build, installer, GHDL-based quickstart for people without Vivado.

### 4.4 The one risk worth naming

You currently have something rare: an app with **zero dependencies that will still run
untouched in ten years**. Everything above trades some of that away for capability. The
trade is worth making for the features you've said you want — but it's a real trade, and
the mitigations matter:

- Keep the **single-file portable build** as a first-class output, not an afterthought.
- Keep the app **offline-first**; no feature justifies a mandatory network call.
- **Pin dependencies** and vendor anything critical.
- Migrate **module by module**, keeping the old app runnable until the new one is ahead.

### 4.5 What to preserve, deliberately

Whatever else changes, these are the best things about the project:

1. The `/api/run` **key-only allowlist** security model, and its test suite.
2. The **`viz()` placeholder / late-hydration** pattern in `visuals.js`.
3. The **cycle-accurate-model-before-VHDL** verification discipline (Stage 4 turns this
   into tooling rather than replacing it).
4. **Offline-first.**
5. The **`tools/` quality gates** — extend them to cover the new content schema.

### What to preserve, deliberately

Whatever else changes, keep these — they're the best things about the project:

1. The `/api/run` **key-only allowlist** security model, and its test suite.
2. The **`viz()` placeholder / late-hydration** pattern in `visuals.js`.
3. The **cycle-accurate-model-before-VHDL** verification discipline.
4. **Offline-first.** No feature is worth a mandatory network call.
5. The **`tools/` quality gates** — extend them to cover the new content schema.

---

## 5. Summary table

| Work | Effort | Payoff | Stage |
|---|---|---|---|
| Checklist bug + lint guard | Trivial | Fixes 19 broken modules | ✅ **Done** |
| Vite/TS/Preact scaffold + content schema | Medium | **Very high** — unblocks everything | 1 |
| VHDL single-source (kill duplication) | Low | High — correctness | 1 |
| FastAPI helper rewrite | Low–Med | Medium — foundation for the rest | 2 |
| **GHDL second backend** | Medium | **Very high** — makes sharing possible at all | 2 |
| VCD emission + in-browser waveforms | Medium | **Very high** — retires the Vivado GUI | 3 |
| CodeMirror in-app editor | Medium | High — closes the learning loop | 3 |
| scipy golden models | Medium | **High** — best content-quality unlock for DSP | 4 |
| Tauri packaging + installer | Low–Med | Medium — feel, and required for sharing | 5 |
| GHDL→WASM (browser-only sim) | High | Low *given your answers* — native GHDL covers it | — |
| VS Code extension | High | Medium — costs the reading experience | Not recommended |

---

## 6. Immediate next step

**Stage 1's scaffold**, built *alongside* the current app rather than replacing it — new
`app/` directory with Vite + TS + Preact, the Zod content schema, and **one module
migrated end-to-end (M01)** as a proof of shape. Nothing breaks; the existing app keeps
running until the new one is demonstrably ahead.

That first migration is where the schema earns or loses its design, so it's worth doing
carefully and then reviewing before the other 19 follow.
