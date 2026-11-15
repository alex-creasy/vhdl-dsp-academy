# Test plan — nothing here needs you to write VHDL

> **See also `UNTESTED.md`** — the inventory of what nothing has checked
> yet, ordered by likelihood of hiding something. This file is the
> walkthrough; that one is the gap list. The single biggest item there is
> `--run-all --solutions`: 34 reference answers that nothing has ever
> compiled.

Ordered by how likely each is to find something. Tick as you go and tell
me what broke; anything that fails is mine to fix.

**Time:** Part A is ~10 minutes of waiting. Parts B–D are ~30 minutes of
clicking. Part E is optional.

---

## Part A — the commands

Run these from a terminal in `vhdl-dsp-academy`. Copy the whole output
back to me if anything is not a clean pass.

### A1. Compile and run every exercise ⭐ *the important one*

```
run_all.bat
```

or, equivalently:

```
python tools\waveform_server.py --run-all
```

**Expect:** a table of 45 lines ending `45 of 45 passed`. Forty-three
start `ok`; the four generated stimulus sweeps (`stim_m11`, `stim_m12`,
and any others present) start `ran` and say **no assertions** instead of
a pass count.

That is correct, not a fudge. A stimulus sweep has no assertions on
purpose — it drives 512 samples through a design so the analysis panel
has something to measure, and correctness is checked by that module's
own testbench. It was never going to print a PASS. What the runner
checks for these is that the simulator accepted the file and exited
cleanly; a compile error or a bad exit code still comes out `ERR`.

**Why it matters:** `npm run check` verifies that every reference in
every module resolves. It compiles no VHDL, because it has no simulator.
That is exactly how seventeen broken testbenches survived in this repo
for months. This is the first time anything has compiled all of them.

**If some fail:** the transcripts print automatically. Paste them.

### A2. The skeletons, once

```
run_all.bat --skeletons
```

**Expect:** the same 45 pass, and ~36 skeletons FAIL. Allow ~15 minutes.

**That is correct.** A skeleton has its logic removed for you to fill in,
so failing is its job. What I am looking for is the difference between:

- `FAIL` with a transcript full of `FAIL:` lines → healthy, the testbench
  ran and correctly reported the missing logic
- `ERR` or a transcript with `ERROR: [VRFC` → **broken exercise**, the
  file does not even compile

Only report the second kind. If you see any, paste them.

**Also report anything that takes much longer than ~15s, or much less
than ~9s.** A skeleton that sits for 180s is *hanging*, not failing —
its testbench is waiting for a signal the unfinished design never
drives. One that returns in under 3s never simulated at all, which
means it did not compile. Both are bugs; a genuine skeleton failure
takes about as long as a passing exercise.

That check found `coursework_m30` (2.6s) and `coursework_m15` (2.7s),
both since fixed.

### A3. Check the analysis captions against real waveforms

Only meaningful after you have simulated some things, so do it after
Part C.

```
npm run verify:analysis
```

You can capture everything it needs in one command instead of visiting
each page:

```
python tools\waveform_server.py --run-all --waveform --only ex2_fir_generic,stim_m11,ex1_iir_leaky,ex2_iir_unstable,stim_m12
```

then

```
npm run verify:analysis
```

**Expect:** it checks the exercises you have actually run and stays
quiet about the rest.

**Baseline, confirmed against Vivado 2025.2 on 11 Aug 2026.** If a
future run disagrees with these, either a testbench changed or a caption
has gone stale:

| block | measured |
|---|---|
| `m07 ex2_fir_generic` | EXACT, 11 samples |
| `m07 stim_m11` | EXACT, 516 samples |
| `m08 ex1_iir_leaky` | max 1.36 · rms 1.01 · **bias −0.90** |
| `m08 ex2_iir_unstable` | **max 32.00** · rms 22.6 · bias −16 |
| `m08 stim_m12` | max 2.71 · rms 1.56 · bias −1.5 |

The −0.90 and the 32.00 are the two the captions name explicitly.

**Three of the eight cannot be checked yet, and that is not a bug.**
`coursework_m13`, `stim_m13` and `stim_m32` run a coursework *skeleton*
— the logic is deliberately removed for you to write. An empty design
disagrees with the reference model whatever the caption says, so those
only become meaningful once you have done M13 and M32. The tool now
says so rather than reporting a mismatch.

It reads `.sim_work/<snapshot>.vcd`, which only a **RUN + WAVEFORM**
press writes — a plain RUN does not capture one. The eight blocks it
wants are in M11, M12, M13 and M32, so running an exercise in some
other module will not satisfy it. Running a sweep in between used to
delete the VCDs; it no longer does.

**Why it matters:** the analysis panels make specific factual claims —
"expect a bias of about −0.9", "expect an exact match". This is the only
thing that checks those claims against your machine rather than my
arithmetic.

### A4. The helper's own tests

```
npm run test:server
```

**Expect:** `All server tests passed.`

---

## Part B — does the app still work at all

Start it with `start_waveform.bat`, then:

| # | Do this | Expect |
|---|---|---|
| B1 | Look at the sidebar | Numbers run **1 to 33 with no gaps**, top to bottom. Each lane also shows a dim id like `M01` on the right |
| B2 | Type `fifo` in the search box | One result: Memory, ROM & FIFOs |
| B3 | Type `22` | **Two** results — `m22` and whatever sits at position 22. This is deliberate |
| B4 | Type `m5` | One result, M09. Short ids get padded |
| B5 | Type `qqq` | "Nothing matches" with a hint, not a blank sidebar |
| B6 | Press Escape in the search box | Clears |
| B7 | Search something with one hit, press Enter | Jumps to it |
| B8 | Scroll to the bottom of any module page | Previous / Next buttons, showing position and title |
| B9 | Click Next a few times | Order matches the sidebar. Never lands on an empty page |
| B10 | Open the Glossary (sidebar, bottom) | ~60 terms, each linking to a module |
| B11 | Click a glossary term's module link | Goes there |

**Watch for:** anything visually broken — overlapping text, a diagram
running off the edge, a button you cannot read. Two stylesheets got
merged recently and that is exactly where breakage would show.

---

## Part C — the RUN buttons and the panels

| # | Do this | Expect |
|---|---|---|
| C1 | M07 → Examples → **RUN SIMULATION** | Transcript inline, green PASS lines, `ALL TESTS PASSED` |
| C2 | Same exercise → **RUN + WAVEFORM** | Transcript **and** a waveform appears below it |
| C3 | In the waveform, click around the trace | Cursor moves, values update |
| C4 | M11 → **Examples** → the **stimulus panel** | Controls for shape / samples / amplitude. Press GENERATE + RUN |
| C5 | After C4, the **analysis panel** on the same page | Two traces plotted, plus an error plot and figures underneath |
| C6 | M12 → **Examples** → `ex1_iir_leaky` → **RUN + WAVEFORM**, then read the analysis panel | Caption predicts a **negative** bias of about −0.9. ✅ **Confirmed −0.90 against Vivado.** Re-check only that the on-screen panel shows the same figure the CLI does |
| C7 | M13 → Coursework → stimulus, set shape to **chirp**, run | Output amplitude should fall away as the input speeds up |
| C8 | M32 → Coursework → stimulus → GENERATE + RUN | The panel renders and plots. The caption's **exact match** claim cannot be judged until you have written the M32 coursework — the design is still a skeleton |
| C9 | Any coursework code block → press **EDIT**, change a comment, **SAVE** | Saves to the real file. Then press **REVERT** and check it comes back |

**Note the tabs.** M11's and M12's analysis blocks read exercises that
live under **Examples**, not Coursework — this table said Coursework and
was wrong, which is why `verify:analysis` kept reporting "not simulated
yet" after what looked like the right runs. You no longer have to trust
this table: `npm run verify:analysis` now prints the exact page for
every block still waiting.

**Only RUN + WAVEFORM writes the `.vcd`** that the analysis panel and
`verify:analysis` read. A plain RUN SIMULATION does not.

**C6 is the one I most want to know about**, and C5. Those captions make
numeric predictions against designs that work as shipped, so a
disagreement means the caption is wrong — the exact failure this whole
analysis feature was built to prevent.

C8 was on that list until I checked: M32's exercise is a skeleton, so
its output is zero until you write it, and no caption about a working
filter can be judged against that. Same for both M13 blocks. Those three
are a test of your coursework, not of my arithmetic.

---

## Part D — the new diagrams

All of these are new and none have been seen in a browser. Just open the
page and play with the controls.

| # | Where | What to try |
|---|---|---|
| D1 | M16 (The FFT) → Theory | **Six** diagrams. Two have PLAY/PAUSE and a scrubber — press play, then drag the scrubber back |
| D2 | M16 → the correlation diagram at the top | Set "signal bin" and "testing bin" to the same number, then different. The sum should collapse when they differ |
| D3 | M18 → Theory → window comparison | Click through all six windows. Numbers underneath should change |
| D4 | M18 → the leakage diagram | Drag "input bin" off a whole number and watch the spectrum smear |
| D5 | M19 → Theory → filter designer | Drag taps and cutoff. Press NO WINDOW and watch the stopband get worse |
| D6 | M10 → Theory → dynamic range budget | Toggle "round every product" |
| D7 | M01 → Theory → the FPGA fabric diagram | It is the biggest one in the app — check it does not overflow the panel |
| D8 | M20 → Theory → 32.3 → **new** | Set the input above 0.25 with the filter OFF: the kept samples should trace a *lower* frequency than the input. Switch the filter ON and they should go nearly flat |
| D9 | M21 → Theory → 33.3 → **new** | Drag "code position": the peak follows it, always 7, nothing else above 1. Then drag "corrupted chips" to 2 and watch a sidelobe overtake the peak |

**Watch for:** a diagram that renders blank, controls that do nothing, a
slider whose label does not match what changes, text overflowing its box.
The headless test proves they *produce markup*; it cannot prove they look
right.

---

## Part E — optional, if you have the patience

| # | Do this | Why |
|---|---|---|
| E1 | Close the browser, reopen the app | Progress should still be there |
| E2 | Tick some checklist items, answer some quiz questions, then delete browser data and reopen | Should restore from `progress.json` on disk |
| E3 | Stop the helper while `npm run dev` is running | Everything except RUN works; RUN buttons become copy buttons. (Double-clicking `index.html` is not a supported route: it loads TypeScript and shows a blank page.) |
| E4 | Resize the browser narrow | Prev/Next should stack vertically |

---

## What to send back

Just the failures. For each:

- which number above (`A1`, `C6`, …)
- what you expected vs what happened
- a screenshot for anything visual, the terminal output for anything else

A pass with no comment is fine — I do not need confirmation that things
worked, only what didn't.

---

## What I already know is missing

So you do not waste time reporting these:

- **Three modules have no diagram at all:** M33, M31, M15.
  M20 and M21 now have one each (`decimationAlias`, `barkerCorrelator`)
  — worth a look in Part D, they have never been seen in a browser.
- **M25 and M33 have no generated stimulus** — deferred deliberately;
  reasons in `SYLLABUS_REVIEW.md` §9
- **No synthesis or timing numbers anywhere** — M02 teaches the concepts;
  the app cannot run `synth_design`
- **The GHDL backend has never been used for real**, only against a mock
