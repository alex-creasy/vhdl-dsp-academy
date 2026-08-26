# What is still untested

`TEST_PLAN.md` is the walkthrough for things that are *ready* to be
checked. This is the honest inventory of what nothing has checked yet,
ordered by how likely each is to be hiding something.

Nine real bugs turned up in the last two days. Every one of them was in
a file that nothing had ever executed. That is the pattern this list is
built around: **untested is not the same as unlikely.**

---

## Tier 1 — nothing has ever executed these

### ~~U1. The 34 reference solutions~~ — DONE, 37/37 on 26 Aug 2026

Found two bugs, both in coursework *testbenches* rather than solutions:
M12 drove `to_signed(-200, 8)` (wraps silently to +56) and M28 read the
slave's byte four cycles after the slave had reloaded. Both were failing
a correct answer. Fixed; check `[13]` now catches the first class at
lint time. Re-run any time with:

```
python tools\waveform_server.py --run-all --solutions
```

<details>
<summary>original entry</summary>

### U1. The 34 reference solutions ⭐ *the big one*

```
python tools\waveform_server.py --run-all --solutions
```

**Expect:** 37 exercises, all `ok`. Allow ~10 minutes.

**Why this is first.** `exercises.json` names the *skeleton*, because
that is the file you edit. So the solutions are referenced by no
exercise, `run_all` has never compiled one, and `npm run check` only
validates files that are referenced. Thirty-four files, zero executions,
in a repo where six of nine recent bugs were exactly that.

A wrong solution is worse than a wrong exercise. It is the answer you
check your own work against, so it teaches the mistake with authority —
and you would reasonably assume you were the one who got it wrong.

**What a failure means:**

- `ERR` or `ERROR: [VRFC` → the solution does not compile
- `FAIL` → the solution compiles but does not pass the coursework's own
  testbench, which means the exercise as set is not solvable as
  intended, or the answer is wrong

Either is a genuine defect. Send me the transcript.

</details>

### U2. The GHDL backend, against real GHDL

The second simulator backend exists so this course can be shared with
someone who does not have a 100 GB Vivado install. It has **never been
run against an actual GHDL** — only against a mock I wrote, which by
construction agrees with my assumptions about GHDL's behaviour.

```
winget install ghdl.ghdl
python tools\waveform_server.py --run-all --backend ghdl
```

**Expect:** unknown, honestly. VHDL-2008 support differs between
simulators; `std.env.stop`, `severity failure` handling and VCD naming
are the likely divergences.

Worth doing only if you care about sharing the course. Skip otherwise.

---

## Tier 2 — machine-checked for shape, not for truth

### U3. Forty of the 48 diagrams have their arithmetic unchecked

`npm run test:visuals` runs two suites. `test_visuals_render.js` proves
every renderer produces well-formed markup with no `NaN` leaking into
view. `test_visuals_math.js` proves the *numbers* — and it covers about
eight of them.

That gap is not hypothetical. The Barker correlator I wrote yesterday
rendered perfectly while its caption claimed a sidelobe of 1 and the
code produced 5. The render test passed it without complaint.

**This is mine to do, not yours.** Listing it so it is not mistaken for
covered. Priority order, worst consequence first:

| module | diagram | claim that is currently unchecked |
|---|---|---|
| M09 | `roundingModes` | truncation bias vs round-half-up vs convergent |
| M13 | CIC decimation | the gain is R^N, and where the bits go |
| M16 | `dftCorrelation`, `twiddleWheel` | the DFT-as-correlation sums |
| M17 | `butterflyStep`, `twiddleRom` | Q1.15 twiddles, the ±1 LSB story |
| M18 | `windowCompare` | ENBW, scalloping loss, peak sidelobe |
| M19 | `filterDesign` | the windowed-sinc response |

### U4. Quiz answers

Every module has a quiz. `npm run validate` checks the *schema* — that
each question has options and exactly one marked correct. Nothing checks
that the marked answer is the right one. **241 questions** (I previously
wrote "roughly 100" here from memory; counted, it is 241), all graded
against my own opinion.

No tooling can fix this; it needs reading. Worth doing a module at a
time as you study each one — you are the ideal reviewer, because a
question that is wrong will read as a question you got wrong.

---

## Tier 3 — the browser, which nothing automated can reach

`npm run test:render` mounts every component in jsdom and proves it does
not throw. jsdom has no layout engine, so nothing has ever checked that
a thing is *visible, positioned, or legible*. Everything below is a
human-eyes job.

Start the app with `npm run dev`, then:

### U5. Layout and legibility (~10 min)

Open **M01 → Theory** (the largest diagram in the app), **M18 → Theory**
(six windows, dense numbers), and **M16 → Theory** (six diagrams, two
with players). On each, look only for: text overlapping other text, a
diagram running past its panel edge, a control whose label does not
match what it changes, unreadable contrast.

Then narrow the browser to about half width and look again. Two
stylesheets were merged during the rebuild and nothing has confirmed the
result at any width.

### U6. The two new diagrams (~5 min)

Neither has been seen in a browser at all.

- **M20 → Theory → 32.3** — set input frequency above 0.25 with the
  filter OFF; the kept samples should trace a *lower* frequency than the
  input. Switch the filter ON: they should go nearly flat.
- **M21 → Theory → 33.3** — drag "code position": the peak follows it,
  always 7, nothing else above 1. Drag "corrupted chips" to 2 and a
  sidelobe should overtake the peak.

Both readouts print measured numbers, so if the words and the numbers
disagree on screen, that is a real bug.

### U7. Navigation and search (~10 min)

| do this | expect |
|---|---|
| Look at the sidebar | 1 to 33, no gaps, each with a dim `Mnn` tag |
| Type `fifo` | one result: Memory, ROM & FIFOs |
| Type `22` | **two** results — `m22` and whatever sits at position 22 |
| Type `qqq` | "nothing matches" with a hint, not a blank sidebar |
| Escape, then Enter on a single hit | clears; jumps |
| Bottom of any module | Prev/Next with position and title, never an empty page |
| Glossary → click a term's module link | goes there |

### U8. Editing and persistence (~10 min)

| do this | expect |
|---|---|
| Any coursework code block → EDIT, change a comment, SAVE | writes to the real file |
| then REVERT | original comes back |
| Tick checklist items, answer quiz questions, close the browser, reopen | still there |
| Clear browser data, reopen | restores from `progress.json` on disk |
| Open `index.html` directly, no helper | works, RUN buttons become copy buttons |

`/api/save` has 21 automated tests covering what it *refuses*. What
nothing has tested is the ordinary path through the actual editor.

---

## Deliberately not tested

Not gaps — decisions, recorded so they are not rediscovered as bugs.

- **No synthesis or timing numbers.** M02 teaches the concepts; the app
  cannot run `synth_design`, and pretending otherwise would be worse
  than the honest gap.
- **M33, M31, M15 have no diagram.** Three of the original five; M20 and
  M21 now have one.
- **M25 and M33 have no generated stimulus.** Reasons in
  `SYLLABUS_REVIEW.md` §9.
- **Three analysis blocks cannot be checked until the coursework is
  written** — `coursework_m13`, `stim_m13`, `stim_m32` run a skeleton.
  `npm run verify:analysis` says so rather than reporting a mismatch.

---

## While you are learning

Every simulation you run is now recorded in `run_log.jsonl` -- what ran,
when, the verdict, and the **full transcript**. It is local and
gitignored.

```
python tools\waveform_server.py --journal          # last 25 runs
python tools\waveform_server.py --journal 0        # everything
python tools\waveform_server.py --journal --journal-transcript coursework_m13
```

It also flags anything you have run three or more times without passing.
That pattern is worth more than any single transcript: an exercise you
have retried eleven times is usually an exercise that is unclear, not a
learner who is slow.

## If you only do one thing

**U3.** Tier 1 is closed. The largest remaining gap is the forty
diagrams whose arithmetic nothing checks -- the class of bug that had a
caption claiming a sidelobe of 1 while the code produced 5.
