# Waveform — setup and architecture

One app. `index.html` + `src/`, served by Vite, with a Python helper for
simulation. The legacy `app.js` build was retired once the new app had
everything it did.

---

## 1. First run

You need Node 18+ (check with `node --version`).

```
cd C:\Users\User\OneDrive\Documents\vhdl-dsp-academy
npm install
npm run dev        # opens http://localhost:5173/
```

**One command, one window.** `npm run dev` starts both halves — the Vite dev
server and the Python simulator helper — and shuts both down on Ctrl+C. Output
is tagged `[web]` and `[sim]`.

Two processes are genuinely necessary: a browser page cannot launch Vivado,
which is the whole reason the helper exists. Two *terminals* were not, and the
helper no longer opens its own browser tab either.

| | |
|---|---|
| `npm run dev` | both halves (what you want) |
| `npm run dev:web` | Vite only — no simulation |
| `npm run dev:sim` | helper only |
| `run_test.bat` | run any exercise with no Node and no browser |

Then `npm run check` in another window for typecheck + validation + tests.

> **⚠️ OneDrive note.** `npm install` creates `node_modules/` — tens of
> thousands of small files. OneDrive will try to sync every one of them, which
> is slow and can lock files mid-build. Two options, either is fine:
>
> - Right-click `node_modules` in Explorer → **Free up space** / exclude it
>   from sync, or
> - Move the whole repo out of OneDrive (e.g. `C:\dev\vhdl-dsp-academy`) and
>   let git be the backup instead.
>
> `node_modules/` and `dist/` are gitignored either way.

---

## 2. What's here

```
index.html               the app
visuals.js               27 teaching visuals (classic script, see the note in index.html)
styles.css               design language; app.css layers on top
exercises.json           SOURCE OF TRUTH for what a runnable exercise is
run_test.bat             generated from exercises.json; no-Node fallback runner
src/
  schema.ts              Zod schema — the shape of a module
  model.ts               queries over content, zero runtime deps
  app.tsx                shell, routing, state
  content/
    index.ts             registry of all 20 modules
    m01.ts … m20.ts      the course content, typed
    glossary.ts          54 reference terms
  components/            Blocks, CodeBlock, Editor, RunPanel, WaveformViewer, …
  lib/
    vhdl.ts              reads the .vhd files on disk — single source of truth
    vcd.ts               Value Change Dump parser
    progress.ts          persistence + derived completion
    api.ts               typed client for the Python helper
    exercises.ts         typed view of exercises.json
    highlight.ts         VHDL tokeniser
  styles/app.css         layers on the shared styles.css
tools/
  dev.mjs                starts both halves (npm run dev)
  waveform_server.py     the simulation helper
  validate_content.ts    schema + cross-reference checks
  verify_exercises.py    manifest checks; --write-runner regenerates run_test.bat
  test_*.{ts,mjs,py}     the suites
```

---

## 3. The three problems this fixes

**Content was 87.5% of app.js.** Modules are now separate typed files. A
mistake in one module is a compile error in that module, not a syntax error
that blanks the whole app.

**VHDL was duplicated and had drifted.** Code listings now reference the file
on disk (`{ kind: "code", file: "modules/.../ex1.vhd" }`) and Vite inlines it
at build time. What you read is what the RUN button compiles. An audit found
7 of 10 listings had already diverged from their on-disk counterparts.

**The checklist bug was invited by the data model.** Completion is now derived
from the module's own declared items:

```ts
{ kind: "checklist", items: [
    { id: "half_adder", label: "half_adder compiles and passes…" },
    …
]}
```

`allItemsChecked()` reads that same array, so there is no second list to
disagree with. `tools/test_model.ts` asserts the original failure directly:
a module measured against another module's items must not complete.

---

## 4. Migrating the next module

1. Create `src/content/mNN.ts` following `m01.ts`.
2. Import it in `src/content/index.ts` and remove its stub from `PENDING`.
3. `npm run check`.

The validator will tell you if a referenced file, exercise key or visual
doesn't exist, and refuses a built module with no checklist items — because
that module could never be completed.

Block kinds available: `prose`, `heading`, `callout`, `code`, `viz`,
`figure`, `fileRef`, `run`, `checklist`, `solution`. Adding a new kind to the
schema without handling it in `components/Blocks.tsx` is a compile error.

---

## 5. Verification status

Confirmed working on the real machine (Node 24.19, Vivado 2025.2, Windows 11):

- Dev server serves the app at http://localhost:5173/.
- Code listings render from the on-disk `.vhd` files.
- Helper detected through the Vite proxy — real RUN buttons appear.
- **RUN SIMULATION** and **RUN + WAVEFORM** both work end to end, with the
  Vivado wave window populated on the first run.

Automated suites, all green:

- `tools/test_model.ts` — 18 assertions on the completion logic.
- `tools/test_vcd.ts` — 83 checks on the VCD parser and viewer geometry.
- `tools/test_server.py` — including 21 on the /api/save allowlist.
- `tools/validate_content.ts` — 7 checks, including the glob-in-block-comment
  guard inherited from the retired lint_content.js.
- `test_visuals_render.js` (27/27), `test_visuals_math.js`,
  `test_glossary.mjs`, `verify_exercises.py`.

### Bugs this shook out

Three real ones, none of which the build sandbox could have caught — it had no
npm registry access, so `vite` and `tsc` never ran there:

1. **`src/lib/vhdl.ts` wouldn't parse.** A header comment described the glob
   the file uses; the `*/` inside that pattern closed the block comment early
   and turned prose into code. The dev server refused to start.
   → Guarded by `validate_content.ts` check 7.

2. **`<=` rendered as `≤`.** JetBrains Mono ligatures were fusing it. In VHDL
   `<=` is signal assignment, so this was teaching something false inside the
   example code. **Pre-existing in v1 too** — not introduced by the migration.
   Fixed in the shared `styles.css`.

3. **Windows path mangling in the xsim `-t` argument.** xsim interpolates the
   path into a Tcl `source {...}`, and Tcl ate the backslashes as escapes:
   `\t` became a tab, `\v` swallowed the "v" of `vhdl`. Fixed by passing
   forward slashes.

---

## 6. Simulator backends

The helper now supports two simulators and picks one automatically.

| | Role | Install |
|---|---|---|
| **Vivado xsim** | The authority. What the course targets and what you'll meet professionally. Preferred when present. | ~100 GB, AMD account |
| **GHDL** | The alternative. Good VHDL-2008 support, enough for every exercise here. | ~50 MB, free |

GHDL exists so this is shareable. Requiring a 100 GB vendor install is fine
for you and a hard stop for anyone you send it to.

**Windows** — there is no winget package. Download the standalone **mcode**
build from [github.com/ghdl/ghdl/releases](https://github.com/ghdl/ghdl/releases)
(~25 MB, `ghdl-mcode-*-mingw64.zip` or `-ucrt64.zip`), unzip it somewhere like
`C:\ghdl`, then either add `C:\ghdl\bin` to PATH or point the helper straight
at it — no PATH editing needed:

```json
{
  "vivado_settings": "C:\\AMDDesignTools\\2025.2\\Vivado\\settings64.bat",
  "ghdl": "C:\\ghdl\\bin\\ghdl.exe"
}
```

**macOS / Linux** — `brew install ghdl` / `apt install ghdl`.

Selection order: `--backend` flag → `"backend"` in `waveform_config.json` →
Vivado if found → GHDL if found. The helper prints which it chose at startup,
`/api/ping` reports it, and each result says which one ran.

### VCD capture

Both backends write a VCD of every signal into `.sim_work/`, reported in the
run result as `vcd` and `vcdBytes`. The in-app waveform viewer reads it, which
is what retires the 40-second Vivado GUI launch for routine work.

GHDL gets this from `--vcd=`. xsim needs `open_vcd` / `log_vcd /*` before the
run and `close_vcd` after, via the same `-t` Tcl mechanism the GUI mode uses —
and for the same reason: signals not being logged before time advances produce
a file with headers and no transitions.

If the extra Tcl upsets your xsim, turn it off without losing anything else:

```
python tools/waveform_server.py --no-vcd
```
or `{"vcd": false}` in `waveform_config.json`.

---

## 7. Editing VHDL in the app

Any code block backed by a real file shows an **✎ EDIT** button when the
helper is running with a simulator. Editing gives you CodeMirror with VHDL
syntax, `Ctrl+S` to save, and **REVERT TO ORIGINAL** to undo everything.

The loop this closes: read the example → change it → run it → look at the
waveform → understand why it changed, without leaving the page.

**Why it's safe.** `/api/save` will only accept a file the named exercise
already declares in `exercises.json` — a membership test against a generated
manifest, not pattern-matching a string the page supplied. The set of writable
paths is fixed by the manifest and cannot be widened by a request. A localhost
helper that will write an arbitrary path is an arbitrary-file-write hole
reachable from any browser tab, so this is the tightest allowlist in the
project. 21 tests cover it, 10 of them refusals.

The first edit of a file leaves a `<file>.vhd.orig` beside it (gitignored) so
revert works even without git.

Two things are read-only on purpose: **reference solutions** (editing the
answer you were given isn't an exercise) and **anything the helper can't
reach**. Testbenches *are* editable but flagged — they define what passing
means, so changing one changes the grading contract rather than the design.

---

## 8. Next

Stage 3: the in-app waveform viewer fed by those VCDs, and a CodeMirror editor
so you can edit VHDL without leaving the app. See `ARCHITECTURE_REVIEW.md`.

*(The FastAPI rewrite listed there was dropped deliberately — see §4.1 of that
document. For one endpoint that accepts one allowlisted key, it would have
added a pip dependency to a helper that currently runs on a bare Python
install, in exchange for validation and async neither of which this needs.)*
