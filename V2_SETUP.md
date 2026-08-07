# Waveform v2 — Stage 1 scaffold

The new app lives alongside the old one. Nothing about the existing app has
changed: `index.html` still opens straight from disk and still has all 20
modules. The v2 app is a separate entry point (`app.html`) with Module 1
migrated as a proof of shape.

---

## 1. First run

You need Node 18+ (check with `node --version`).

```
cd C:\Users\User\OneDrive\Documents\vhdl-dsp-academy
npm install
npm run check      # typecheck + content validation
npm run dev        # opens http://localhost:5173/app.html
```

For the RUN buttons to work, start the Python helper in a second terminal as
usual (`start_waveform.bat`). The dev server proxies `/api` to it on port
8756, so both halves are on one origin and there's no CORS setup.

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
app.html                 v2 entry point (old app stays on index.html)
vite.config.ts           root = repo root, so /modules/**/*.vhd resolve
src/
  schema.ts              Zod schema — the shape of a module
  model.ts               queries over content, zero runtime deps
  app.tsx                shell, routing, state
  content/
    index.ts             registry: migrated modules + stubs for the rest
    m01.ts               Module 1, migrated
  components/            Blocks, CodeBlock, RunPanel, Quiz, Checklist, …
  lib/
    vhdl.ts              reads modules/**/*.vhd — single source of truth
    progress.ts          persistence + derived completion
    api.ts               typed client for the Python helper
    exercises.ts         typed view of exercises.json
    highlight.ts         VHDL tokeniser
  styles/app.css         layers on the existing /styles.css
tools/
  validate_content.ts    schema + cross-reference checks
  test_model.ts          tests for the completion logic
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

Verified here:

- `tools/test_model.ts` — 18 assertions on the completion logic, all pass
  (`node --experimental-strip-types tools/test_model.ts`, no install needed).
- Module 1's content: every referenced file, exercise key and visual resolves.
- All `.ts` files parse.
- The legacy app's suites still pass (`lint_content.js`, both visual suites,
  `test_server.py`, `sync_exercises.py --check`).

**Not verified here** — the sandbox this was built in has no npm registry
access, so `tsc` and `vite build` could not be run. The `.tsx` components were
reviewed by hand rather than compiled. Expect `npm run check` to possibly
surface a type error or two on first run; they should be small and local.
Send me the output and I'll fix them.

---

## 6. Next

Stage 1 finishes by migrating modules 2–20. Then Stage 2: FastAPI helper
rewrite plus GHDL as a second simulator backend, which is what makes the app
shareable with people who don't have Vivado. See `ARCHITECTURE_REVIEW.md`.
