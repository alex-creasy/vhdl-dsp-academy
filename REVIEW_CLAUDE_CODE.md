# Independent review: Waveform (VHDL & DSP Academy)

*Reviewed 15 Nov 2026 by Claude Code on branch `claude/waveform-code-review-12c7d1` at HEAD `07f3326`, in a
clean git worktree (only diff: `run_test.bat` and `start_waveform.bat` show as modified, and that is purely CRLF
line endings, since `git diff --ignore-cr-at-eol` is empty). Windows 11, Node 24.19.0, npm 12.0.2, Python 3.12.0,
GHDL 6.0.0 (mcode). Vivado is not installed here.*

No repository files were changed. Everything I ran that writes to disk (the GHDL sweeps, a probe script and a
build) ran on copies in a scratch directory outside the repo. The exceptions are `npm install`, which you asked
for (it creates `node_modules/` and left `package-lock.json` unchanged), and `tools/test_server.py`, which manages
its own temp files.

---

## 0. Headline

The project is careful and well tested in most places. But **"fully verified" does not hold for the committed
tree**:

1. **Both automated suites fail on a clean checkout of HEAD.** `npm run check` exits 1 and `test_server.py` exits
   1. They pass on the author's machine only because that working copy holds two things git does not: a built
   `dist/` and uncommitted coursework answers.
2. **The local helper has no Origin/Host check.** Any website open in the browser can overwrite coursework files
   and `progress.json`, and then start a simulation. Because VHDL can write files through `std.textio`, this can
   go further than the "harmless" outcome the security model claims.
3. **The release zip still contains the author's in-progress homework.** It is inlined into the JS bundle, even
   though `make_release.py` goes out of its way to ship the committed VHDL files.
4. **Two real bugs in `progress.ts`**, both reproduced with a probe script: a merge that can throw away a current
   quiz attempt, and a false "your quiz changed" banner after a deliberate reset.

---

## 1. Automated checks: real results

### `npm install`
Succeeded. Reported "4 vulnerabilities (1 moderate, 3 high)" (I did not run `npm audit`, so I can't name
them). Install scripts for `esbuild@0.28.1` and `esbuild@0.21.5` were blocked by npm's `allowScripts` policy;
the build still worked.

### `npm run check`: **FAILS (exit 1)**
`check` is one long `&&` chain, so it stops at the first failure:

| step | result |
|---|---|
| typecheck, validate, test:model, test:vcd, test:dsp, test:plot, test:analyse, test:stimulus, test:progress, test:glossary | pass |
| **test:syntax** | **FAIL**: `every seenIn is the first module whose code uses it`, token `subtype` |
| test:visuals, test:search, test:styles, test:render, test:readfile, test:quiz, verify:exercises | **never ran** because of the `&&`. I ran each one separately: all pass (exit 0) |

**Root cause (confirmed).** `src/content/syntax.ts:432` says `subtype` is first seen in `m06`.
`tools/sync_syntax_seen.ts:36-58` computes "seen in" from the `examples/` and `coursework/` files **on disk**.
In committed HEAD, no examples or coursework file uses `subtype`; it appears only in
`06-.../solutions/coursework_tb_solution.vhd` and `32-.../bonus/generic_filter_pkg.vhd`, which are not counted.
I checked the author's main checkout (read-only): `modules/06-testbenches-verification/coursework/coursework_tb_skeleton.vhd`
is modified there and contains `subtype`. So the reference was generated from the author's own unfinished answer.
The check is green only on that machine.

### `python tools/test_server.py`: **FAILS (exit 1)**
`1 FAILURE(S): serves /`. Every other check in sections [1] to [15] passed.

**Root cause.** `tools/test_server.py:1410` expects `GET /` to return 200. `tools/waveform_server.py:901-906`
deliberately returns the 503 "not built" page when `dist/` is missing, which is always the case in a fresh clone
(`dist/` is gitignored). Section [15] of the same file tests that 503 behaviour, so the suite contradicts itself. It
passes only where someone has run `npm run build`. The author's main checkout has a `dist/`; this one does not.

### Extra checks I ran
- **`vite build`** (into a scratch folder): succeeds. It produces a single **1,825 kB JS chunk (496 kB gzip)**
  and Vite warns about it.
- **GHDL sweeps on a scratch copy of HEAD** (`git archive HEAD`, `WAVEFORM_VIVADO_SETTINGS=none`):
  - `--run-all --backend ghdl`: **45 of 45 passed in 40 s**, exit 0.
  - `--run-all --solutions --backend ghdl`: **37 of 37 passed in 29 s**, exit 0.
  - Four of the "passes" are stimulus runs with no assertions, by design.
  - Some tests are thin: `ex2_uart_rx` reports 1 pass, and `coursework_m29` and `coursework_m32` report 2 each.
    "Passed" there means little; worth more checks.

---

## 2. NEXT_STEPS.md claims vs. what I could confirm

| claim (NEXT_STEPS.md) | status |
|---|---|
| 33 modules | **Confirmed** (`src/content/m01..m33.ts`) |
| 241 quiz questions | **Confirmed** (241 `correct:` fields) |
| 58 visuals | Roughly: I count 60 `kind: "viz"` blocks. Might count distinct renderers; not material |
| 147 glossary terms, 57 syntax entries | Roughly (my grep gives 148 / 58, which may include a type field) |
| "174 commits exist in one place" | 177 now; fine |
| "five files today" dirty | **Confirmed** in the main checkout: M03–M07 coursework skeletons (plus `check_python.bat` and both `.bat` line endings) |
| **Automated suites (`npm run check`): all green** | **False for the committed tree.** See §1. It depends on uncommitted learner edits |
| Vivado 2025.2: 45/45 and 37/37 | **Not checked.** No Vivado on this machine |
| GHDL 6.0.0: 45/45 and 37/37 | **Confirmed**, reproduced on committed HEAD (§1) |
| Visual claims: 110 assertions | **Can't confirm the number.** UNTESTED.md §U3 says "69 assertions across 15 diagrams"; the two documents disagree. The claims suite passes; I counted 301 `ok` lines across all three visuals suites, not per suite |
| Every module × tab in a real browser (132 pages), no render errors, no overflow | **Can't confirm.** No script, log or artifact for this run is in the repo. `test:render` (jsdom) passes, but it has no layout engine, so it can't detect overflow |
| Release zip, unpacked into an empty folder, serves and runs | **Not reproduced.** Doing it would write a zip into the repo. Also see H3: the zip has a content-integrity problem even when it "runs" |
| "A release … needs Python 3 and a simulator. No Node." | Plausible from the code, not run |

**Internal contradictions in UNTESTED.md** that a reader will trip over:
- `UNTESTED.md` "If you only do one thing" says U3 is "the forty diagrams whose arithmetic nothing checks", while
  the U3 section itself says "Nothing in this section is now blocked."
- "Deliberately not tested" says "M33, M31, M15 have no diagram", while U3 says all three now have one.
- U2's first command is `winget install ghdl.ghdl`; the appendix says that id does not exist and gives
  `ghdl.ghdl.ucrt64.mcode`.
- U8 expects "Open `index.html` directly, no helper → works". That can't work in v2 (see M1).

---

## 3. Findings, ranked

### HIGH

**H1. No CSRF/Origin protection on state-changing helper endpoints, and the result can go beyond the claimed
harm**
`tools/waveform_server.py:1178-1245` (`do_POST`), `:989` (`_do_save`), `:1146` (`_do_progress_post`), `:1121` (`_read_payload`).
- The server never reads `Origin`, `Host` or `Content-Type` (grep finds no check). `_read_payload` parses any
  body as JSON. So a `fetch("http://127.0.0.1:8756/api/save", {method:"POST", mode:"no-cors", body: JSON.stringify({...})})`
  from **any website** is a CORS "simple request": no preflight is sent, the server acts on it, and only the
  response is hidden from the attacker.
- What an attacker page can do while the helper runs:
  (a) overwrite any `.vhd` file that `exercises.json` lists (keys and paths are public in the repo);
  (b) replace `progress.json` with `{"modules":{}}`;
  (c) `POST /api/run` that exercise.
- (a) plus (c) is worse than the docstring's "at worst run one of your own testbenches, which is harmless"
  (`:24-28`). The testbench is now the attacker's VHDL, and `std.textio` `file_open(..., write_mode)` under
  xsim/GHDL can write any file the user can write (for example the Startup folder).
- I reasoned this from the code and did **not** demonstrate it, because that would have needed live writes.
- No `Host` check also means DNS rebinding can **read** any file under ROOT, because `_safe_path` (`:879-910`)
  serves everything in the repo: `progress.json`, `waveform_config.json`, `run_log.jsonl`, `.git/`.
- *Fix:* reject requests whose `Origin` (when present) or `Host` is not `127.0.0.1:<port>` / `localhost:<port>`.
  Require `Content-Type: application/json` on POST, which forces a preflight the server never approves.
  Optionally add a per-launch token.

**H2. "All green" depends on uncommitted state; on a clean checkout both suites fail**
`src/content/syntax.ts:432`, `tools/sync_syntax_seen.ts:36-58`, `tools/test_server.py:1410`. Details in §1.
- `sync_syntax_seen.ts` reads learner-editable coursework files, so the reference card changes as you do your
  homework. Running the sync from the author's tree bakes the author's answers into committed content.
- *Fix:* compute "seen in" from `git show HEAD:` (or from examples only), and make `test_server [1]` accept 503
  when `dist/` is absent. Otherwise, as NEXT_STEPS itself says, the planned CI will fail on its first push.

**H3. The release ships the author's in-progress coursework inside the JS bundle**
`src/lib/vhdl.ts:36-41` + `tools/make_release.py:31-35, 75-93`.
- `make_release.py` takes `modules/` from `git archive HEAD` precisely so that "part-finished answers" don't
  ship. But `npm run release` first runs `vite build`, and `import.meta.glob("/modules/**/*.vhd", {eager, ?raw})`
  inlines the **working-tree** `.vhd` files into `dist/assets/index-*.js`.
- So the zip's code listings show the author's half-done M03–M07 skeletons, while the `.vhd` files next to them
  are the pristine ones. That is the listing/file drift `vhdl.ts` was written to prevent, plus the privacy leak.
- `make_release.py` only prints "edited locally, shipped as committed" for the `.vhd` copies and says nothing
  about the bundle.
- *Fix:* build from a clean `git worktree`/`git archive` export, or refuse to release when `git status --porcelain modules/` is non-empty.

**H4. README's "double-click `index.html`" and `python -m http.server` routes cannot work**
`README.md:56-81`, `TEST_PLAN.md:238`, `UNTESTED.md` U8, `src/lib/api.ts:133-134`.
- The root `index.html:24` loads `/src/main.tsx`. A browser can't run TypeScript, so both routes give a blank
  page. That is the same failure commit `ccee42d` fixed in the helper, still recommended in README §1.
- `dist/index.html` doesn't work over `file://` either: it uses absolute `/assets/...` URLs and a
  `type="module" crossorigin` script.
- This is the first thing a learner reads. *Fix:* delete the section, or set `base: "./"` and test the file:// route for real.

### MEDIUM

**M1. `mergeProgress` + `dropStaleQuizAnswers` ordering discards a current quiz attempt** (reproduced)
`src/lib/progress.ts:315-326`, `src/app.tsx:89-90`.
- The merge picks the side with **more answers** and ignores the stamp. Stale answers are dropped **after** the
  merge.
- Probe: local `{m01: 1 answer, current stamp}` merged with disk `{m01: 3 answers, no stamp}` gives a result
  with `quizAnswers: {}`, `cleared: ["m01"]`. The learner's real answer is gone, and since `chosen !== local` it
  is saved and mirrored.
- This is exactly the post-August situation: an old `progress.json` with pre-stamp M01–M06 answers, plus a
  second origin (`localhost` vs `127.0.0.1`, which the code comments mention) or a cleared cache.
- *Fix:* run `dropStaleQuizAnswers` on each side **before** merging, or prefer the side whose stamp matches.

**M2. The quiz stamp doesn't cover the answer key, so corrected answers leave stale scores**
`src/lib/progress.ts:83-92`, `src/app.tsx:211-218`.
- `quizStamp` hashes question text and options but not `correct`. `quizScore` is stored, and only recomputed
  when an answer is given.
- NEXT_STEPS asks the learner to find wrong answer keys while studying. Fixing one (changing only `correct`)
  leaves every stored `quizScore`, and so the sidebar's "done" state and `weakModules`, computed against the old
  key. Meanwhile `Quiz.tsx:24-27` recomputes the score live, so the quiz page and the sidebar disagree.
- *Fix:* include `correct` in the stamp, or derive the score from the answers instead of storing it.

**M3. Resetting a quiz produces a false "the questions have changed" banner after reload** (reproduced)
`src/app.tsx:221-222`, `src/lib/progress.ts:112-117`, banner at `src/app.tsx:306-315`.
- `resetQuiz` stores `quizScore: 0, quizStamp: undefined`. On the next load, `dropStaleQuizAnswers` sees
  `quizScore !== undefined` with a stamp mismatch, and lists the module as `cleared`.
- The learner then reads "The questions or their options have changed since you took it", which is untrue.
- *Fix:* have reset set `quizScore: undefined`, or skip modules with no answers.

**M4. A fixed pass mark of 4 for quizzes of 4 to 14 questions**
`src/lib/progress.ts:352`, `Quiz.tsx:33`.
- M14 has 4 questions, so it needs 100%. M16 has 14, so 29% passes, and M18/M19/M21 have 12, so 33% passes.
  "Module done" means very different things across the course.
- *Fix:* a proportional mark, for example `ceil(0.67 × n)`.

**M5. Concurrent runs share one simulator library**
`tools/waveform_server.py:640-700, 1662` (`ThreadingHTTPServer`, no lock).
- GHDL runs with `--workdir=.` in a shared `WORK_DIR` (one `work-obj08.cf`), and xsim uses a shared
  `xsim.dir/work`. `RunPanel` disables only its own buttons (`RunPanel.tsx:127-146`).
- RUN on two exercises at once (two panels, two tabs, or the app while `run_all` is going) races on the library.
  `prune_work_dir` can also `rmtree` a snapshot another thread is using.
- *Fix:* a global run lock, or a work dir per run.

**M6. Vivado auto-detection doesn't pick "newest"**
`tools/waveform_server.py:224-243`, `README.md:215-218`.
- `hits.sort()` sorts full paths across all four patterns, so `D:\...` always beats `C:\...`, and
  `C:\Xilinx\Vivado\2023.1` beats `C:\Program Files\Xilinx\Vivado\2025.2`. Both comment and README say "newest".
- I also believe recent AMD installers default to `C:\AMDDesignTools\<ver>\Vivado`, which no pattern covers.
  Please check that against your 2025.2 install; I couldn't here.
- *Fix:* sort on the parsed version, and add that pattern.

**M7. Only 31 of 241 quiz questions have an explanation**
Counted across `src/content/m*.ts`.
- `Quiz.tsx:1-6` says the point of the v2 quiz is "an explanation shown after you answer". For 87% of
  questions, a wrong answer shows only red and green.
- For self-study this is the biggest gap in the learning loop. It also matters because NEXT_STEPS relies on the
  learner to spot wrong keys: without a stated reason, a learner can't tell their misconception from an error in
  the key.

**M8. Release consistency: `exercises.json` comes from the working tree, `modules/` from HEAD**
`tools/make_release.py:46-49, 87-100`.
- An uncommitted new exercise, or a renamed file, gives a zip whose manifest points at files the zip doesn't
  contain.
- `common/` (`run_sim.tcl`, `testbench_template.vhd`) isn't shipped, though README describes it. I didn't check
  whether anything at runtime needs it.

### LOW

- **L1. Negative or non-numeric `Content-Length`.** `waveform_server.py:1122-1124`: `int("-1")` passes the size
  check and `rfile.read(-1)` blocks until the client closes; `int("abc")` raises in the handler thread.
- **L2. `progress.json.tmp` is shared across threads.** `:1167-1170`: two tabs posting at once write the same
  temp file. On Windows, `os.replace` fails if the other thread still has it open, so that write is lost and a
  500 is returned.
- **L3. `os.path.relpath(ghw, ROOT)` can crash the GHDL note.** `:806`: it raises `ValueError` on Windows when
  `work_dir` is on another drive (which the docs encourage via `%LOCALAPPDATA%`; same drive is usually fine, but
  D: setups are common).
- **L4. The POSIX GHDL script never stops on failure.** `:409-414` has no `set -e`, so a failed `-a` still runs
  `-e` and `-r`. The verdict is probably still "error", but the transcript gets noisier.
- **L5. The checks merge isn't monotonic, despite the comment.** `progress.ts:306` together with the comment at
  `:289`: a local explicit `false` (unticked) beats a disk `true`. And the "a higher score is never removed"
  comment no longer matches the count-based pick at `:318-320`. Both comment blocks above `chooseProgress`
  (`:267-296`) describe different rules; the first is out of date.
- **L6. The disk mirror can miss the last edit.** `progress.ts:194-235`: an 800 ms debounce with no
  `pagehide`/`sendBeacon` flush means a tab closed within 0.8 s of the last tick isn't written to disk.
- **L7. Imported or loaded progress isn't validated.** `progress.ts:157-159, 388-394`: `load()` accepts any
  object (an array included), and `importProgress` doesn't run `dropStaleQuizAnswers` itself; `app.tsx` only
  does that on load.
- **L8. Stale numbers in the docs.**
  - `index.html:18` says `visuals.js` is 92 KB; it is 240 KB.
  - `README.md:285` says 36 exercises; `exercises.json` has 81 (45 swept plus skeletons and stimulus).
  - README's claim of "no network dependency" except Google Fonts is fine, but the fonts are also a privacy and
    offline dependency for a "local" app.
- **L9. `npm install` shows 4 vulnerabilities**, unreviewed. It is a dev and local tool, so likely low impact.

---

## 4. Architecture and efficiency

**What works well**
- Content is typed (zod schema plus `validate_content.ts`).
- VHDL has one source of truth (`import.meta.glob`).
- The run endpoint takes an allowlisted key and is never given a path.
- `_resolve_editable` re-checks against the manifest.
- The work dir is separate, and outside the synced tree.
- Prune is throttled, the process tree is killed on timeout, and progress files are written atomically.
- The tests are unusually thorough about what they *refuse*.

**Concerns**
1. **Learner state and course content live in the same files.** NEXT_STEPS already names this as the next
   prerequisite, and this review found three separate consequences of it: H2, H3 and the dirty tree. I agree it
   should come first: an overlay directory, with the helper resolving the learner's copy first.
2. **One 1.8 MB bundle.** Every module's prose (`src/content` is 888 KB of source) and every `.vhd` (~1 MB) is
   eagerly inlined into one chunk, parsed on every load.
   - Per-module dynamic `import()` for content would cut first load several times over, along with lazy VHDL
     (`eager: false`, or fetching through `readFile`, which already exists).
   - It's local, so this is low urgency, but it's the easiest efficiency win.
3. **`visuals.js` (240 KB) is an untyped global script** outside the TypeScript build, wired in through a global
   `const`. It is tested through a DOM shim, but it can't be type-checked or tree-shaken, and it now dominates the
   diagram logic. Converting it isn't "churn for no gain" (`index.html:17-19`) at this size.
4. **Two stylesheets** (`styles.css` 28 KB plus `src/styles/app.css` 30 KB, "layers on top") are a known
   source of cascade surprises. UNTESTED U5 says the merge has never been checked at any width.
5. **`waveform_server.py` is 1,679 lines in one file**, with long narrative comments. The history is valuable,
   but it hides the control flow. Moving the stories into `docs/` or commit messages and keeping comments to
   the *why* would help maintenance.
6. **Server efficiency is fine for one user.** One `stat` per request for the manifest, throttled prune,
   synchronous simulators. The concurrency gaps are correctness issues (M5, L2), not performance ones.
7. **`npm run check` is a 19-step `&&` chain**, so one failure hides the results of the rest, as happened here. A
   tiny runner that runs every suite and reports all failures would have shown the real state at once.

---

## 5. Quiz spot-check: M05, M09, M12

I read all 22 questions in these three modules, with their options and explanations.

**M05, Finite State Machines (6 questions): all keys correct.**
- Two-process register role, Moore/Mealy definitions, Mealy timing, latch from a missing default, enum
  encoding freedom, and binary vs one-hot are all accurate.
- No question has an explanation (see M7).
- Minor: Q4's key says "a latch is inferred". True for synthesis, but a learner running only simulation will
  see no latch, so one line saying "in synthesis" would help.

**M09, Fixed point (9 questions): all keys correct. I re-derived the numbers.**
- Q1.7 range of −1.0 to +0.992 (127/128): correct. Q1.7 × Q1.7 = Q2.14: correct.
- Truncation of two's complement = floor (Q5, with an explanation): correct.
- Q6 says round-half-up bias is "about 1/512 LSB with 8 bits dropped". Mean error =
  2^(k−1)/2^k − (2^k−1)/2^(k+1) = 1/2^(k+1), so with k = 8 it is 1/512 of an output LSB. **Correct.**
- Convergent rounding, saturation and 6.02 dB/bit: correct.
- Nit: Q9 calls 6.02N + 1.76 "dynamic range". Strictly it is the SQNR of a full-scale sine; a footnote would
  stop a careful learner tripping over it.

**M12, IIR filters (7 questions): keys correct. One question is arguably ambiguous.**
- FIR/IIR structure, the leaky integrator's feedback gain 1 − 2^−K < 1, DF-II sharing one delay line, no
  "end" to defer rounding to, poles strictly inside the unit circle: all correct.
- Q7 (K: 2 → 6) says noise gain goes from 2.3× to 32×, about 11.5 dB. Noise power gain is 1/(1 − (1 − 2^−K)²):
  2.286 at K = 2 and 32.25 at K = 6, a ratio of 14.1, which is 11.5 dB. **Correct.**
- **Ambiguous: Q5** (saturating the accumulator). The rejected option C ("a filter whose state cannot leave the
  representable range satisfies BIBO") is *literally true*: a clamped output is bounded for every input. The
  intended point, that the pole is still at z = 1, the response doesn't decay, and BIBO stability is defined for
  the linear system, is right, but the distractor is the textbook definition. Suggest wording such as "does it
  make the *linear* filter stable?" or "why does the output still not settle back?".
- **Confusing explanation: Q7.** It explains the *fix* ("extra fractional bits, rounded not truncated") instead
  of *why* the noise gain rises, so a learner who picked "DC gain rises" learns nothing about their mistake.

Overall the 22 questions I checked are technically sound. That is evidence the key is good, not proof for the
other 219.

---

## 6. Confusing for a learner, or missing

- **The README's first-run instructions are wrong** (H4). A new learner who double-clicks `index.html`, or uses
  `python -m http.server` as README suggests, gets a blank page.
- **The pass mark of 4** (M4) makes "module complete" mean 100% in one module and 29% in another.
- **No "why" on 87% of quiz questions** (M7).
- **The false "questions have changed" banner** after a deliberate reset (M3) undermines trust in the progress
  system.
- **FSM state isn't visible in the waveform under GHDL.** It is documented, and a GHW file is written, but the
  GHDL path is the one recommended for people without Vivado, and Module 5's main signal is the one it hides. An
  in-app note in M05 itself (not only in the run result) would help.
- **Contradictory status documents** (§2): UNTESTED.md says "no diagram" and "has a diagram" for the same
  modules, and two different assertion counts.
- **Missing:**
  - a LICENSE (NEXT_STEPS notes it, and `make_release.py` warns about it);
  - CI (planned);
  - an overlay so learner work survives updates (planned);
  - a way for the learner to see the answer key's *reasoning* when they disagree with it;
  - a proportional pass mark.

---

## 7. What I did not check

- **Vivado/xsim anything.** It isn't installed here, so the 45/45 and 37/37 Vivado claims are unverified.
- **The release zip end to end.** I didn't run `npm run release`, because it writes a zip into the repo. My
  findings about it come from reading `make_release.py` and inspecting a scratch `vite build`.
- **The browser**: layout, overflow, legibility, the 132-page browser pass, UNTESTED U5–U8. I didn't open the
  app in a browser.
- **The H1 CSRF chain.** Reasoned from the code, not exploited.
- **`npm audit` details.**
- **Quiz keys outside M05, M09 and M12** (219 questions), and the theory prose, glossary and syntax entries for
  technical accuracy.
- **Most VHDL.** I didn't review coursework, testbenches or solutions line by line, beyond running both GHDL
  sweeps, which passed.
- **`visuals.js` internals**, `analyse.ts`, `stimulus.ts`, `vcd.ts`, `fixed.ts`, `verify_exercises.py`,
  `vhdl_lint.py`, `renumber.py` and `shuffle_quiz.py`. I relied on their test suites passing and didn't review
  their logic.
- **Linux/macOS behaviour** of the helper.

---

## 8. Resolution (same day, after the owner asked for fixes)

Every finding below was fixed and checked, apart from the items marked
**not done**. "Verified" means I ran the check myself after the change.

| finding | fix | verified by |
|---|---|---|
| H1 cross-site writes / DNS rebinding | `request_allowed()`: loopback Host required; any Origin must be loopback; POST must be `application/json` (forces a never-approved preflight); `OPTIONS` refused; dotfiles, `progress.json`, `waveform_config.json`, run journal, `*.orig` never served | New `test_server` sections [4c]–[4g] (30 checks). Run against the **old** server they fail: a cross-site `text/plain` POST returned 200 and overwrote the coursework file in a scratch copy, which demonstrates the hole. Against the new server all pass. `curl` with `Origin: https://evil.example` against the release gets a 403. The real app's own saves, runs and progress mirror still work in a browser |
| H2 suites only green on the author's tree | `sync_syntax_seen.ts` reads edited files from `HEAD` and skips untracked ones. `test_server [1]` expects 503 without `dist/`, 200 with it | Clean worktree: `npm run check` all 18 suites pass, `test_server.py` passes. Scratch clone with a learner edit adding `subtype` to the M06 skeleton: `test:syntax` still passes |
| H3 release bundles working-tree VHDL | `vite.config.ts` plugin (with `WAVEFORM_RELEASE=1`) bundles edited `.vhd` files from `HEAD`. `make_release.py` builds with that flag and refuses to zip if any locally edited line is in the JS, or any manifest file is missing. `npm run release` now runs the script directly | Scratch clone with two edited skeletons: a plain build + `--no-build` is **refused**, naming both leaked lines. A real release succeeds, and neither marker is in the bundle |
| H4 README's `index.html` / `http.server` routes | Removed; README, TEST_PLAN E3, UNTESTED U8 and the `api.ts` comment now say it is not a supported route | Read through |
| M1 merge loses a current attempt | Stale answers dropped from the disk copy **before** merging. The merge prefers the attempt matching the current stamp, then any stamped attempt, then answer count, then score | New `test_progress` cases (both orders, with and without a known stamp) |
| M2 stored score stale after a key fix | `quizScoreOf()` derives the score from the answers and the current key. Sidebar, review and pass/fail no longer read the stored `quizScore` | `test_progress`: correcting a key regrades the answers |
| M3 false "quiz changed" banner after RESET | Reset stores no score. `dropStaleQuizAnswers` ignores (and tidies away) a module with no answers | `test_progress`, and in the browser: answer, RESET, reload. No banner, and the disk mirror holds `{"quizAnswers":{}}` |
| M4 flat pass mark of 4 | `passMark(n) = ceil(2n/3)`. 6-question quizzes still need 4; M14 needs 3, M16 needs 10. Quiz page and review show it | `test_progress`. In the browser, M14 reads "Score 3 or more" |
| M5 concurrent runs share a library | Headless runs serialise on one lock. A Vivado GUI run gets a private `gui_<snapshot>/` directory (no lock, so an open GUI blocks nothing), and prune skips it while it is open | New `test_server [6d]`: 4 threads, peak concurrency 1. GHDL sweeps rerun: 45/45, 37/37 |
| M6 Vivado "newest" by path | `newest_vivado()` compares parsed versions. Added `AMDDesignTools` patterns (the generated `run_test.bat` already searched there) | `test_server [6c]` |
| M7 explanations | **Partly done.** All 22 questions in M05, M09 and M12 now have one, and M12 Q7's was rewritten to explain the answer. **Not done: the other 210 questions** | `test:quiz`, `validate`, and the browser shows the new text |
| M8 release manifest from working tree | `exercises.json` and `common/` now come from `HEAD`, and every manifest file is checked present | Release run: "every exercise file present" |
| L1 Content-Length | Rejected unless all digits | `test_server [4g]` (the old server hung for 10 s) |
| L2 progress temp file | Writes serialised with a lock | Code review only |
| L3 relpath on another drive | `_display_path()` | `test_server [6c]` |
| L4 POSIX GHDL script | `set -e` | `test_server` script checks still pass |
| L5 merge comments vs behaviour | Ticks now merge as a true union, as the comment said. Out-of-date comment removed | `test_progress` |
| L6 debounce loses last write | `pagehide` flush with `fetch(keepalive)` | Code review only (can't close a tab under test here) |
| L7 shape of loaded progress | `isProgressMap()` rejects arrays and null | `test_progress` |
| L8 stale numbers | `index.html` size note, README's 81 exercises, UNTESTED's assertion count (110 across 28) and GHDL winget id fixed. Contradictory "no diagram" entry removed | Read through |
| M12 Q5 ambiguity | Stem reworded so it no longer reads as "is a bounded output BIBO". Options re-canonicalised with `shuffle_quiz.py`; key confirmed unchanged | `shuffle_quiz --check`, `test:quiz` |
| GHDL hides FSM state | Callout added on M05's Examples tab | Seen in the browser |
| Architecture #7 `&&` chain | `tools/run_checks.mjs` runs every suite and lists every failure | `npm run check` output |

**Side effect worth knowing:** rewording M12 Q5 changes M12's quiz stamp, so
any answers already given to M12 will be cleared once, with the banner.
M05 and M09 were changed only in their explanations, which the stamp does
not cover, so answers there survive.

**Not done** (recommendations rather than bugs; each is its own piece of work):
- explanations for the remaining 210 quiz questions;
- code-splitting the 1.8 MB bundle;
- moving `visuals.js` into TypeScript;
- merging the two stylesheets;
- splitting `waveform_server.py`;
- the learner-work overlay that NEXT_STEPS plans;
- stronger tests for `ex2_uart_rx`, `coursework_m29` and `coursework_m32`;
- `npm audit`.

Vivado still not run by me.
