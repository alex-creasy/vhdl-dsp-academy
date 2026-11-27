# Waveform — VHDL & DSP Academy

A self-contained, local learning app for VHDL-2008, aimed at getting from
fundamentals through practical DSP building blocks (fixed-point arithmetic,
FIR/IIR/CIC filters, CORDIC, AXI4-Stream, etc.) against a real simulator —
no hosting, no account, nothing that leaves your machine.

**You need one simulator, and you have two choices.** Vivado if you already
have it — it is what the course targets and what you will meet
professionally. Otherwise **GHDL**: free, about 30 MB, one command to
install, and every exercise in the course has been verified against it.

```
winget install ghdl.ghdl.ucrt64.mcode
```

That is the whole prerequisite. See §3 for what differs between the two.

Target context: simulation-only for now, conceptually aimed at a
Zynq UltraScale+ part (no board-specific constraints needed until you
choose to move something to hardware).

---

## 1. Running the app

**If you are working on the course itself:** `npm install` once, then
`npm run dev`. That starts the page and the simulator helper together.

**If you were handed a release zip:** unzip it and double-click
`start_waveform.bat`. You need Python 3 and one simulator, and nothing
else — no Node, no build step. A release is made with `npm run release`,
which builds the page into `dist/` and zips it with the VHDL and the
helper; see §3.6.

> `start_waveform.bat` serves the *built* page from `dist/`. In a
> development checkout (one where `npm install` has been run) it rebuilds
> `dist/` first whenever a page source or `.vhd` file is newer than the
> build — so after a `git pull` the desktop shortcut opens the current
> course, at the cost of about 15 seconds that once. Without `npm install`
> and no `dist/`, the helper says so rather than showing a blank page.
>
> **Desktop shortcut:** double-click `make_desktop_shortcut.bat` once. It
> puts a Waveform icon on the Desktop and in the Start menu pointing at
> *this* folder; run it again if you move the folder.
> (For several months it did show a blank page: the helper served the
> TypeScript source to the browser, and this README recommended it.)

**What the helper does: double-click `start_waveform.bat`.** This starts a small local
helper and opens the app in your browser. With the helper running, every
exercise gets a real **▶ RUN SIMULATION** button — press it and the compile,
elaborate and simulate steps happen for you, with the PASS/FAIL transcript
appearing inline in the page. Leave the console window it opens alone while
you work; closing it just turns the RUN buttons back into copy buttons.

> **If it complains about Python or the Microsoft Store:** Windows ships a
> placeholder `python.exe` that does nothing except advertise the Store, and it
> sits on your PATH by default. `start_waveform.bat` detects and skips it, then
> falls back to **the Python that Vivado already bundles** — so you usually
> don't need to install anything at all. If it still can't find one, run
> `check_python.bat` for a report of what's actually on your machine.

**Not: double-clicking `index.html`, or `python -m http.server`.** Both used
to be recommended here and neither works any more. The `index.html` in this
folder loads `/src/main.tsx`, which is TypeScript: only Vite (`npm run dev`)
or the build (`dist/`, served by the helper) can turn it into something a
browser runs, so either route gives a blank page. `dist/index.html` does not
open from `file://` either — it uses absolute `/assets/…` paths. Use
`npm run dev` or `start_waveform.bat`.

Without a simulator the app still works fully — theory, examples, quizzes,
progress and all the interactive visuals — and the RUN buttons become
copy-to-clipboard command buttons instead.

It runs entirely locally. The only network request is for two Google Fonts
on first load; offline it falls back to system fonts.

Your progress (which modules/tabs you've viewed, coursework checklist,
quiz answers) is saved in the browser's `localStorage`, and — while the
helper is running — mirrored to `progress.json` in this folder, so
clearing the browser does not reset the course.

---

## 2. Folder structure

```
vhdl-dsp-academy/
  modules/
    01-combinational-logic/
      examples/       <- worked examples referenced in the app
      coursework/      <- skeleton + self-checking testbench
      solutions/       <- reference solution (don't peek early!)
    02-... (etc, added as you progress)
  common/
    run_sim.tcl              <- template batch simulation driver
    testbench_template.vhd   <- pattern to copy for new self-checking testbenches
  src/                       <- the app (Vite + TypeScript + Preact)
    content/mNN.ts           <- each module's content, as typed data
    components/              <- the UI
    lib/                     <- vcd, fixed-point, reference models, comparison, plotting
    schema.ts                <- what a module is allowed to contain
  styles.css, visuals.js     <- design language and interactive diagrams, kept from v1
  start_waveform.bat         <- double-click: starts the helper + opens the app
  check_python.bat           <- diagnostic, if the helper can't find Python
  run_test.bat               <- double-click: menu to run any exercise directly
  exercises.json             <- shared registry of what each exercise compiles
  progress.json              <- your progress, mirrored from the browser (gitignored)
  tools/
    dev.mjs                  <- starts the web app and the helper together
    waveform_server.py       <- the local helper behind the in-app RUN buttons
    sync_exercises.py        <- regenerates exercises.json
    validate_content.ts      <- checks every reference a module makes actually resolves
    verify_analysis.ts       <- analysis blocks vs real simulator output (see 3.5)
    test_*.ts / test_*.js    <- the suites behind `npm run check`
    new_vivado_project.tcl   <- scaffolds a Vivado project per module/example (see Option C)
  README.md (this file)
```

The app (browser) is where you read theory, browse examples, and take
quizzes. The **actual VHDL files** live on disk under `modules/` — that's
what you edit in Vivado (or any text editor) and what gets simulated.
The app links to the exact path for every file it discusses.

---

## 3. Ways to simulate your VHDL

### Which simulator

The helper takes either, prefers Vivado where it finds it, and needs no
configuration for either if they are on PATH.

|  | Vivado `xsim` | GHDL |
|---|---|---|
| install | ~100 GB, vendor account | ~30 MB, `winget install ghdl.ghdl.ucrt64.mcode` |
| the course's exercises | pass | **pass — 45 examples and 37 reference solutions, verified 28 Aug 2026** |
| in-app waveform | every signal | every signal a VCD can hold — see below |
| what the course targets | yes | no |

**The one real difference is the waveform, and it is worth knowing before
you choose.** GHDL writes a VCD, which is a Verilog format with no
enumeration type — so a signal declared `state : state_t` cannot appear in
one. That is the format's limit rather than GHDL's, and it lands awkwardly:
Module 5 is the FSM module and `state` is the signal you went there to
watch. When it applies, a GHDL run says so and points at the `.ghw` file it
wrote alongside, which holds every VHDL type and opens in GTKWave.

Everything else — `std_logic`, vectors, `signed`, `unsigned`, integers —
appears in both. Memories and tap arrays appear in neither.

To force one backend or the other:

```
python tools\waveform_server.py --backend ghdl
```

If either tool is installed somewhere unusual, name it in
`waveform_config.json` next to `index.html`:

```json
{
  "vivado_settings": "C:\\Xilinx\\Vivado\\2025.1\\settings64.bat",
  "ghdl": "C:\\path\\to\\ghdl.exe"
}
```

(That file is gitignored, since the paths are specific to your machine.)

### If this folder is inside OneDrive (or Dropbox, or Google Drive)

**Move the scratch directory out of it.** A full sweep writes hundreds
of files per exercise — `xsim.dir` alone ends up 78 directories and
1200+ files — and then prunes them again. Inside a synced folder, every
one of those is a sync event.

Three consequences, in rising order of seriousness:

1. It burns cloud quota on files regenerated in seconds.
2. It produces alarming *"Delete these 322 items?"* prompts. Those are
   safe to accept — the listed `xsim.*`, `.vdb` and `.vcd` files are
   simulator scratch, and the next run recreates whatever it needs. But
   you should not have to make that judgement call repeatedly.
3. **It can break runs.** The sync client holds handles open on a
   directory the simulator is writing, so a later elaboration fails to
   open its own output — with nothing in the transcript pointing at the
   cause.

Add `work_dir` to `waveform_config.json`:

```json
{ "work_dir": "%LOCALAPPDATA%\\waveform\\sim_work" }
```

Environment variables are expanded, so that path works as written. Or
set `WAVEFORM_WORK_DIR`. Then delete the old `.sim_work` folder once and
let OneDrive settle.

Waveforms still reach the browser: the helper serves them from
`/sim/<name>`, which is why the work directory is free to live anywhere.
(That route accepts basenames only — no separators, no `..` — for the
same reason `/api/run` accepts an exercise key and nothing else.)

Moving the whole repo out of OneDrive fixes this too, and also fixes
`node_modules` being synced, which is worse.

### How each one is found

**Vivado** is found by `settings64.bat`, in this order, first hit wins:

1. `--vivado-settings` on the command line
2. the `WAVEFORM_VIVADO_SETTINGS` environment variable
3. `vivado_settings` in `waveform_config.json`
4. a glob of the usual install locations —
   `C:\Xilinx\Vivado\*\settings64.bat`, the same on `D:`,
   `C:\Program Files\Xilinx\Vivado\*`, `C:\Xilinx\*\Vivado\*`, and the
   newer AMD layout `C:\AMDDesignTools\*\Vivado` (on Linux, `/opt/Xilinx`,
   `/tools/Xilinx`, `~/Xilinx` and `/opt/AMDDesignTools`). With several
   versions installed the highest version number wins, wherever it is
   installed — it used to sort by path, so a `D:` install or an older
   `C:\Xilinx` one beat a newer `C:\Program Files` one.
5. nothing — in which case the run just relies on `xvhdl` already being
   on PATH.

Note it looks for `settings64.bat` rather than for `xvhdl` directly. The
generated script *calls* that file first, and it prepends Vivado's own
bin to PATH, so the rest of the script gets a consistent toolchain
regardless of what was on PATH before. `--vivado-settings none` disables
the search entirely, which is how the tests get a mock toolchain to
survive.

**GHDL** is found in this order:

1. `--ghdl` on the command line
2. the `WAVEFORM_GHDL` environment variable
3. `ghdl` in `waveform_config.json`
4. **a copy bundled with the app**, at `vendor/ghdl/bin/ghdl.exe`
5. `ghdl` on PATH

Step 4 is what makes packaging a choice rather than a rewrite — see
below.

### Option 0 — The RUN button in the app (easiest, needs the helper)

If you started via `start_waveform.bat`, every Examples/Coursework section has
**▶ RUN SIMULATION** and **▶ RUN + WAVEFORM** buttons. Press one, wait a moment,
and the transcript appears right there in the page with PASS lines in green and
failures in red. Edit your `.vhd` file, press RUN again — that's the whole loop.

**If it says no simulator was found:** the helper scans the usual install
locations for both. See "Which simulator" above for how to point it at one.

**A note on what the helper can and can't do.** It only ever runs exercises
listed in `exercises.json`, and it only accepts an exercise *name* from the
page — never a file path or a command. That matters: the helper is a process
on your machine that can execute programs, and it's reachable by any tab in
your browser, so it deliberately can't be talked into running anything other
than your own testbenches. It also binds to `127.0.0.1` only, so nothing
outside your machine can reach it. If you extend it, keep that property.

### Option 0a - `run_all.bat` (compile and run EVERYTHING, once)

Double-click `run_all.bat`, or:

```
python tools/waveform_server.py --run-all
```

It compiles and runs all 45 non-skeleton exercises and prints a table,
followed by the first 25 transcript lines of anything that failed.
Coursework skeletons are skipped by default because failing is their
correct behaviour; `--skeletons` includes them, and `--only fft` narrows
to keys containing a substring.

**Why this exists.** `npm run check` verifies that every reference in
every module resolves. It compiles no VHDL, because it has no simulator.
That gap was not theoretical - seventeen testbenches once carried a
character Vivado's analyser rejects and sat in the tree for months,
because nobody had happened to run those particular exercises. "It
compiles" is a property of the files you have actually compiled, and
there are 81 of them here.

Worth running after any batch of new modules.

### Option 0b — `run_test.bat` (no helper, still one double-click)

Double-click `run_test.bat` for a numbered menu of all 81 exercises; pick one
and it compiles, elaborates and runs it in a console window. Or pass a key
directly: `run_test.bat coursework_m11`. Useful if you'd rather not have a
helper running, or if Python isn't available.

### Option A — Inside Vivado's GUI, Project Mode (recommended — this is your main workflow)

Vivado's own Project Mode is already a full desktop app for exactly this loop: edit a file, click one button, see
pass/fail and the waveform, no terminal involved. Set it up once per module (a few minutes), then every subsequent
run is a single click.

1. Open Vivado → **File → New Project**.
2. Name it and pick a location — anywhere is fine, including a `vivado_project` subfolder inside this
   `vhdl-dsp-academy` folder.
3. Project type: **RTL Project**. Leave "Do not specify sources at this time" unchecked if you want to add files
   now, or check it and add them after — either works.
4. Add your design source(s) (e.g. `ex2_mux4to1.vhd`, or the coursework skeleton) as **Design Sources**, and the
   matching testbench (e.g. `ex2_mux4to1_tb.vhd`, or `coursework_tb.vhd`) as a **Simulation Source** — Vivado's
   "Add Sources" wizard has separate steps for each, don't mix them up.
5. Default Part: doesn't matter for pure simulation — pick anything, or search for a Zynq UltraScale+ part if you
   want it to match your eventual target.
6. Once the project's open, in the **Sources** panel find the testbench under the `sim_1` tree, right-click it, and
   **Set as Top** (if it isn't already).
7. In the **Flow Navigator** on the left, click **Run Simulation → Run Behavioral Simulation**.

That's it — Vivado compiles, elaborates, and opens the waveform viewer automatically, with your testbench's
`report` output (the PASS/FAIL lines) printed in the Tcl Console. From here on, editing a source file and clicking
**Run Behavioral Simulation** again re-runs the whole thing — no terminal, no retyping paths.

One project can hold every module's files — as you move through the course, just add each new module's sources to
the same project (or start a fresh project per module, whichever you find tidier) and re-set the top module each time.

<b>One thing to avoid:</b> a `coursework_skeleton.vhd` and its matching `solutions/..._solution.vhd` deliberately
share the same entity name (they're meant to be swapped in for each other, never compiled together). If you add
both to the same Vivado project's Sources at once, you'll get a confusing duplicate-entity error that has nothing
to do with your own code. To peek at a solution, either read the file directly rather than adding it as a source,
or temporarily remove the skeleton from Sources first.

### Option C — Auto-scaffold a project with `tools/new_vivado_project.tcl`

If setting up a fresh project per module/example is starting to feel repetitive, there's a script that does
Option A's steps 1-5 for you: create the project, add the right design source(s), add the right testbench as a
simulation source, and set VHDL-2008 as the file type.

From a terminal with Vivado's `bin` directory on PATH, **run from this folder** (`vhdl-dsp-academy`, so its
relative paths resolve):

```
vivado -mode batch -source tools/new_vivado_project.tcl -tclargs 7
```

That creates `vivado_projects/m07_coursework/` with Module 11's coursework skeleton and testbench already added.
Add a second argument for a specific example instead of the coursework (`ex1`, `ex2`, ...):

```
vivado -mode batch -source tools/new_vivado_project.tcl -tclargs 7 ex2
```

For the handful of modules whose coursework pulls in another file (documented in the app's own "Also needed"
notes — e.g. Module 25's coursework needs Module 11's generic FIR too), the script adds those automatically. Open
the resulting project in the Vivado GUI, confirm the right testbench is set as top under `sim_1` (right-click →
Set as Top if Vivado guessed differently), then Run Behavioral Simulation as usual.

**Heads up:** this script was written against Vivado's documented Tcl commands but hasn't been run against a
real Vivado install (it was built in an environment without one). The file-selection logic has been tested
directly; the actual `create_project`/`add_files` calls haven't. Treat the first run per module as a trial.

### Option B — Command line (useful as a fallback, or if you're comfortable in a terminal)

The app's Examples/Coursework tabs include "COPY RUN COMMANDS" buttons that copy the equivalent
`xvhdl`/`xelab`/`xsim` sequence to your clipboard, for pasting into a Command Prompt window that's had
`settings64.bat` loaded first (see Vivado's install folder for that script). This is a fine way to get a quick
pass/fail transcript without opening a project, but Option A is the smoother day-to-day workflow — lean on that one.

---

## 3.5. After changing anything — the checks

**On GitHub, CI runs these for you.** Every push runs
`.github/workflows/ci.yml`: everything below, the helper tests
(`python tools/test_server.py`), and the full GHDL sweep of examples and
reference solutions on both Linux and Windows. Vivado cannot run on
GitHub's machines, so a Vivado run is still yours to do locally.

`app.js` is gone; content now lives as typed data in `src/content/mNN.ts`, validated by a schema. One command
runs everything:

```
npm run check
```

That is eighteen suites. All of them run even when one fails, and the
table at the end lists every failure (`npm run check -- quiz` runs only
the suites whose name matches). Each exists because of a specific bug
that shipped:

| Suite | Guards |
|---|---|
| `typecheck` | the schema itself |
| `validate` | every file, exercise, visual and checklist a module references actually exists |
| `test:model` | completion is derived from each module's OWN checklist (19 of 20 modules were once permanently incomplete) |
| `test:vcd` | VCD parsing, including minimal-form vectors and x/z |
| `test:dsp` | fixed-point decode, and the reference models' maths |
| `test:plot` | plot scaling and the verdict — the flat-plot and empty-comparison bugs |
| `test:analyse` | measured-vs-ideal comparison, sampling instants, reset and valid gating |
| `test:progress` | which copy of your progress wins on restore |
| `test:glossary` | glossary integrity |
| `test:visuals` | every renderer draws, and the numbers it teaches are right |
| `test:render` | every component mounts without throwing |
| `test:stimulus` | generated stimulus and the testbench it emits (including VHDL's case-insensitive identifiers) |
| `verify:exercises` | the exercise manifest, `run_test.bat`, testbench tallies that would silently under-report, and non-ASCII characters Vivado's analyser rejects |
| `test:search` | the sidebar's module filter — that extra words narrow rather than widen |
| `test:styles` | which of the two stylesheets wins, and that their overlap doesn't grow |

`verify:exercises` needs Python on your PATH — the same Python that runs the helper. It was outside `check` for a
while, which is how seventeen testbenches came to report `1/1` for however many checks they ran without anyone
noticing.

Two more that aren't in `check`, because they depend on your machine rather than the code:

```
npm run test:server          # helper end-to-end, with a mocked toolchain
npm run verify:analysis      # analysis blocks vs REAL simulator output
```

`verify:analysis` is the one to run after simulating. Each analysis block claims something specific about your
design — that this filter matches its model exactly, that this one sits an LSB low because a shift truncates.
Those claims are otherwise only checked against fixtures written by hand to mimic each testbench, and a fixture
is a second source of truth that can drift from the testbench it imitates. This runs the app's exact
configuration against the VCD the app actually reads:

```
  m07  ex2_fir_generic               .sim_work/fir_generic_sim.vcd
     fir h=[1,2,1]          11 samples · EXACT
  m08  ex1_iir_leaky                 not simulated yet
```

It fails outright if a block compares zero samples, because zero samples reports a maximum error of zero — which
by number alone is indistinguishable from a perfect match.

If you add or change an exercise, regenerate the shared registry:

```
python tools/sync_exercises.py
```

### Interactive visuals

Every module has 1–2 interactive diagrams or animations built into its Theory tab — timing diagrams you can step
through, an FSM you can clock manually, clickable fixed-point bits, a draggable filter-coefficient explorer, an
animated CORDIC rotation, a clickable AXI handshake, a QPSK constellation, and so on. They live in `visuals.js`
as hand-written inline SVG with no libraries or image files, so the app stays a single offline folder.

## 3.6. If you package this for other people

Two questions come up immediately, and they have different answers.

**Vivado can never be bundled.** It is a ~100 GB proprietary install
behind an AMD account, and its licence does not permit redistribution.
A packaged build finds an existing install by the search above, or it
does not, and falls back to GHDL. There is no third option.

**GHDL can be bundled, and it is a deliberate decision rather than a
default.** The helper looks in `vendor/ghdl/bin/` before it looks at
PATH, so dropping GHDL there is all the wiring required — no config
file, no install step, no PATH edit for the person receiving it.

What that costs you: **GHDL is GPL-2.0.** This app runs it as a separate
process rather than linking against it, which is "mere aggregation"
under GPLv2 §2 — so bundling it does not put this app's own code under
the GPL. But GPLv2 §3 does require that anyone distributing the binary
also provides the corresponding source, or a written offer for it valid
three years. In practice that means shipping the GHDL source archive
alongside, or a link plus the offer.

So there are two honest shapes for a release:

| | size | what the user does | your obligation |
|---|---|---|---|
| **thin** | ~15 MB | `winget install ghdl.ghdl.ucrt64.mcode`, once | none beyond your own licence |
| **bundled** | ~45 MB | nothing | carry GHDL's source or a written offer, and its licence text |

The thin build is the better default: one documented command, no
licensing paperwork, and the user gets security updates through their
package manager rather than whatever version you froze. The bundled
build is worth it only if "it must work with zero setup on a machine
with no internet" is a requirement you actually have.

*Not legal advice — if this ever ships commercially, have someone check
the GPL obligations properly.*

### Making a release

```
npm run release
```

builds the page and writes `waveform-<version>.zip` (under 1 MB). The
recipient unzips and double-clicks `start_waveform.bat`; they need
Python 3 and a simulator.

Things it is careful about, each because the obvious version gets it
wrong:

- **Coursework skeletons come from git, not from disk — in the files and
  in the page.** You learn from this same folder, so the skeleton files
  in your working tree are part-finished answers. The zip takes the
  committed `modules/`, `common/` and `exercises.json`, and the page is
  built with `WAVEFORM_RELEASE=1` so its code listings are the committed
  text too (they are inlined into the JS at build time). It then checks
  that none of your edited lines reached the bundle and that every file
  `exercises.json` names is in the zip, and refuses to write the zip if
  either check fails.
- **Your progress, run history and install paths are left out** —
  `progress.json`, `run_log.jsonl`, `waveform_config.json`.
- **It will tell you there is no LICENSE file**, which there currently
  is not. Decide one before sharing beyond people you know.

## 4. Extending the course

All 33 modules are built, across seven groups: FPGA Fundamentals, Foundations, DSP Core, Systems &
Integration, Communications, Embedded Interfaces, and the Capstone (M32, a resource-shared, FSM-controlled filter
that deliberately pulls together M05's FSMs, M09's fixed-point reasoning, M10's MAC shape and M11's filter
coefficients). To add a module, ask Claude something like:

> "Build out a module on <topic> — same structure as module 11: theory, two examples, a ~30 min coursework
> with a self-checking testbench, and a quiz."

Claude will write the new `.vhd` files and a `src/content/mNN.ts` alongside them, keeping the same structure as
the existing modules. Content is typed data validated by a schema, so a module that references a file that doesn't exist, or
declares no checklist items, fails `npm run check` rather than rendering oddly at runtime.

---

## 4.5. Bonus / stretch reference files

A few `bonus/` folders exist alongside some modules' usual `examples/coursework/solutions`, holding extensions
suggested by that module's own stretch-goal content:

- `modules/32-resource-shared-filter/bonus/` — the generalized NUM_TAPS version of the capstone filter (counter-
  driven FSM instead of fixed named states), tested against a 5-tap kernel.
- `modules/14-cordic-fft/bonus/` — a small, fixed 4-point radix-2 FFT (`fft4_radix2.vhd`), the honest middle ground
  between M14's CORDIC/FFT introduction and the from-scratch FFT built across M16–M18.
- `modules/25-qpsk-modulation/bonus/` — `qpsk_carrier_mixer.vhd`, the final `tx[n] = I*cos - Q*sin` carrier-mixing
  stage Module 25's theory (section 25.4) explicitly scoped out.

**This paragraph used to carry a warning, and the warning is now wrong — twice over.** It said these files and
"all of Modules 16-20 (UART, GPIO, SPI, I2C, PWM)" had been written without Vivado available and never compiled.

Both halves have since stopped being true, and leaving it here did real damage: an outside reviewer read this
section in August 2026 and reported, reasonably, that a whole track of the course was unverified.

- The **numbers** are pre-renumbering. UART, GPIO, SPI, I2C and PWM are **M26–M30** now. Modules 16-20 are the
  FFT, FFT architecture, fixed-point FFT, filter design and multirate modules — so as written, this warned
  readers off exactly the wrong five modules.
- The **claim** is superseded. `SYLLABUS_REVIEW.md` §7 records that these compile and pass under Vivado 2025.2,
  and `UNTESTED.md` U1 records all 37 reference solutions passing on 26 Aug 2026. That verification found one
  real defect (M07's RAM testbench expected a written value a cycle early) and fixed it.

The general point survives both corrections and is worth keeping: run a testbench yourself before trusting it,
and flag anything that does not behave as described.

## 5. Planned syllabus

**Foundations** — entities/architectures & combinational logic (built),
signals/processes/sequential logic, finite state machines, testbenches &
verification fundamentals.

**DSP Core** — fixed-point number representation, MAC units & pipelining,
FIR filters, IIR filters & stability, CIC filters (decimation/
interpolation), CORDIC & FFT concepts.

**Systems & Integration** (M22–M24) — clock domain crossing, AXI4-Stream
interfacing, stimulus generation & signal sources.

**Communications** (M25) — digital modulation (QPSK).

**Embedded Interfaces** (M26–M30) — UART, GPIO, SPI, I2C, PWM. Each
follows the same pattern as every other module (theory, worked examples,
coursework, quiz, interactive visuals) and reuses ideas from earlier
modules directly — UART and GPIO reuse M22's synchronizer, SPI and UART
both reuse M04's shift register, GPIO's debounce and edge-detect reuse
FSM ideas from M05, and PWM's double-buffering is the same "control
exactly when a value takes effect" idea as M27's GPIO sync and M28's SPI
mode-matching.

**High-speed I/O** (M31) — source-synchronous links, serialisation,
comma detection and word alignment.

**Capstone** (M32) — a resource-shared, FSM-controlled filter, tying
fixed-point, FSMs and DSP together.

**Image processing** (M33) — 2D convolution over a streaming line buffer.

Every group above is built. This section listed a "Roadmap" of unbuilt
work until August 2026; there is none left.
