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

### ~~U2. The GHDL backend, against real GHDL~~ — DONE, 82/82 on 28 Aug 2026

The second simulator backend exists so this course can be shared with
someone who does not have a 100 GB Vivado install. It has **never been
run against an actual GHDL** — only against a mock I wrote, which by
construction agrees with my assumptions about GHDL's behaviour.

```
winget install ghdl.ghdl.ucrt64.mcode
python tools\waveform_server.py --run-all --backend ghdl
```

**Expect:** unknown, honestly. VHDL-2008 support differs between
simulators; `std.env.stop`, `severity failure` handling and VCD naming
are the likely divergences.

Worth doing only if you care about sharing the course. Skip otherwise.

---

## Tier 2 — machine-checked for shape, not for truth

### U3. Diagram arithmetic — partly done, and it found two

`npm run test:visuals` now runs three suites, not two:

| suite | what it proves |
|---|---|
| `test_visuals_render.js` | every renderer produces well-formed markup, no `NaN` in view |
| `test_visuals_math.js` | the calculations are right, by re-implementing them |
| `test_visuals_claims.js` | **the numbers that reach the screen** are right |

The third is new, and exists because the first two between them do not
read what a reader sees. A renderer can compute correctly and then
print something else beside it. Two of those, found the day the check
was written:

* **M30 `pwmDutyCycle`** printed `duty = 6 / 16 (40%)`. It is 37.5%.
  The caption echoed the slider while the waveform showed what the
  counter could actually produce — and that gap is the whole lesson of
  the module. Now prints the achieved duty and names the shortfall.
* **M18 `fftScaling`** quoted 90 dB for a 16-bit input where **M10
  `noiseBudget`** quotes 98 dB. One used `6.02(N-1)`, the other
  `6.02N + 1.76`. Both defensible; both in one course is not. They now
  agree, and a check keeps them agreeing.
* **M19 `filterDesign`** measured its "stopband" as the largest
  response above `fc + 0.08` — a fixed offset unrelated to where the
  transition actually ends. At 9 taps that lands *on the slope*, so it
  reported −14.7 dB and made Hamming look **worse than rectangular**,
  while the caption beneath promised that stopband depth is set by the
  window and does not move with tap count:

  | taps | 9 | 21 | 41 | 81 |
  |---|---|---|---|---|
  | old measure (Hamming) | −14.7 | −49.5 | −57.0 | −59.3 dB |
  | past the first null | −45.6 | −54.9 | −54.4 | −54.2 dB |

  It now walks out to the first null before measuring, which gives
  −21 dB for rectangular, −54 for Hamming and −75 for Blackman — the
  textbook figures, flat in tap count, as the caption always claimed.

Covered so far: M02 `timingSlack`, M09 `roundingModes`, M10
`noiseBudget`, M12 `iirStability`, M14 `cordic`, M17 `twiddleRom`,
M18 `fftScaling`, `windowCompare`, `spectralLeakage`, M19
`filterDesign`, M20 `decimationAlias`, M24 `dds`, M30 `pwmDutyCycle` —
plus the eight already in `test_visuals_math.js`.

The three modules that had no diagram at all — M15, M31, M33 — now
have one, and all three were written with a claims check alongside:

* **M15 `restoringDivide`** — every step of a long division, so that
  "each row's remainder is the next row's input" is something you read
  off the table rather than take on trust. Checked by definition:
  quotient x divisor + remainder must be the dividend.
* **M31 `commaAlign`** — the same bits cut at eight different offsets.
  Checked by slicing the drawn bit string and comparing it against the
  bytes the diagram claims the receiver reads.
* **M33 `lineBufferWindow`** — the 3x3 window and the two rows behind
  it, with a toggle for the 2W+1 skew that shears it into a diagonal.
  Checked against 2W+3, which caught the diagram opening at a position
  where three of its nine taps were still negative: it showed a working
  set of 11 and quietly understated its own argument.

**The "blocked on a browser" limit was a wrong diagnosis, and it is
gone.** This section said the last four diagrams could not be checked
because the test harness's DOM shim ignored `addEventListener`. True,
and beside the point: `vizControls` does not use `addEventListener`. It
hangs ordinary `oninput`/`onclick` handlers off its elements and appends
them to the renderer's own root, where they had been sitting, reachable,
the whole time. One helper — `stateOf(name, actions)` — drives them.

So the remaining three are done, and checked against the definitions
rather than against their own arithmetic:

* **M13 `cicDecimate`** — stepped eight times; the integrator must be a
  running sum of the inputs drawn above it, and each output the plain
  boxcar sum of its R inputs.
* **M16 `dftCorrelation`** — driven twice, because either half alone
  proves nothing: on the signal's own bin the sum must be substantial,
  and four bins away it must cancel to zero.
* **M16/M17 `twiddleWheel`** — real and imaginary parts against
  cos and −sin of 2πk/N.
* **M17 `butterflyStep`** — every number recomputed from the three it
  started with, so a flipped imaginary sign fails instead of merely
  looking plausible, which per M16's own quiz is exactly what it does.

And two earlier fixes can now be checked where the claim actually
lives, which is under the slider rather than at the default:

* **M19 `filterDesign`** — the caption promises that more taps sharpen
  the transition and do not move the stopband depth. Now asserted across
  21, 41, 61 and 81 taps for three windows: about −21 dB rectangular,
  −54 Hamming, −75 Blackman, each varying by under 3 dB. Checking that
  at one tap count proved nothing; the claim was always about moving.
* **M30 `pwmDutyCycle`** — the printed percentage is checked against the
  waveform at all 84 combinations of duty and period, not just the one
  the diagram opens on, and it must name the shortfall wherever the
  requested duty cannot be expressed.

Nothing in this section is now blocked. Coverage: **110 assertions
across 28 diagrams** (counted from `node tools/test_visuals_claims.js`,
15 Nov 2026), at their default state and driven.

The remaining diagrams are not unchecked so much as uninteresting to
check this way — a block schematic or a wiring diagram prints no
numbers to disagree with. `test_visuals_render.js` still covers those
for the "draws nothing / draws NaN" class.

### U4. Quiz answers — the *shape* is now checked; the *truth* still is not

Two different problems, and only one of them is fixed.

**Fixed: the paper leaked.** The correct answer was the visibly longest
option in **199 of 241** questions, so "pick the longest" scored 83%
without reading anything. Fixing that exposed a second, independent
tell: the answer was option B in **214 of 241** — "always pick B"
scored 89%. Both came from one authoring habit: you write the question,
you write the true answer while it is still in your head, then you
write the wrong ones, so the answer lands in slot two with the full
explanation and the distractors land after it with a dismissal each.

All 241 have been rewritten. `npm run test:quiz` measures both tells
and is now part of `npm run check`; `tools/shuffle_quiz.py` keeps the
positions honest, ordering options by a hash of the question so a rerun
on unchanged content is a no-op.

**Not fixed: whether the marked answer is the right one.** No tooling
can settle that; it needs reading. Worth doing a module at a time as
you study it — you are the ideal reviewer, because a question that is
wrong will read as a question you got wrong.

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
| Stop the helper with the app open | works, RUN buttons become copy buttons |

`/api/save` has 21 automated tests covering what it *refuses*. What
nothing has tested is the ordinary path through the actual editor.

---

## Deliberately not tested

Not gaps — decisions, recorded so they are not rediscovered as bugs.

- **No synthesis or timing numbers.** M02 teaches the concepts; the app
  cannot run `synth_design`, and pretending otherwise would be worse
  than the honest gap.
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

**U4, the quiz answers.** Tiers 1 and 2's diagram work are closed: U3
says nothing there is blocked any more. What no tool can settle is
whether each marked answer is right, and 210 of 241 questions still
have no explanation to argue with (M05, M09 and M12 now have one for
every question). Read them as you study each module.

---

## Appendix — GHDL readiness, checked without GHDL (28 Aug 2026)

U2 stays open: GHDL still has to be installed and run. But "never run"
was being treated as "unknown", and most of it was knowable from here.
What follows was checked against the repo and against GHDL's own
documentation, so that the first real run fails for interesting reasons
or not at all.

**Checked and fine:**

* **Analysis order.** `ghdl -a f1 f2 f3` analyses in the order given and
  fails if a unit is used before it is analysed. All 81 exercises list
  their files in an order that satisfies their own dependencies.
* **Portability of the VHDL.** No vendor attributes anywhere — no
  `ASYNC_REG`, no `ram_style`, nothing applied without being declared.
  No `unisim`/`unimacro`/`xpm` primitives. No exotic VHDL-2008
  constructs: no external names, no `case?`, no `'subtype`, no
  `context` declarations. The only 2008-specific feature in use is
  `to_string()`, in 13 files, which GHDL supports under `--std=08`.
* **`severity error` does not abort the run.** This was the one expected
  blocker and it is not real. 224 of the 229 `severity error` uses are
  per-check FAIL reports rather than end-of-test summaries, so a
  simulator that stopped at `error` would abort at the first failing
  check and report 1 failure where Vivado reports N. GHDL's
  `--assert-level` defaults to `failure`, not `error`, so it behaves as
  Vivado does. Verified against GHDL's documentation, not from memory —
  the memory was wrong.
* **Exit codes.** GHDL returns 0 when the simulation completes and 1 on
  assertion failure, overflow or a constraint error. `summarise()`
  reaches its `returncode != 0` branch for the compile-failure case, so
  a GHDL analysis error is still reported as an error even though its
  messages carry no `VRFC` code for `FAIL_RE` to find.

**Real differences to expect, neither of them faults:**

* **Waveforms show fewer signals — but not the ones predicted here.**
  This entry originally read that GHDL would not dump `signed` or
  `unsigned`, on the reasoning that they are distinct array types rather
  than subtypes of `std_logic_vector`, and put the count at 180 signals.
  **Measured, that is wrong.** `signed` and `unsigned` are one-dimensional
  arrays of `std_ulogic`, and GHDL dumps them: `ex2_fir_generic`'s
  internal `y_s : signed(13 downto 0)` appears in the VCD.

  What GHDL genuinely cannot represent is anything that is not
  one-dimensional — **57 signals** across the course:

  | type | count | what it is |
  |---|---|---|
  | `state_t`, `light_state_t` | 26 | **enumerations — FSM state** |
  | `ram_t`, `mem_t`, `row_t`, `win_t`, `sample_array_t`, … | 27 | arrays of vectors: memories, tap and delay lines |
  | `boolean` | 4 | |

  The enumerations are the ones that matter. `ex2_mealy_101`'s VCD
  contains `clk`, `reset`, `bit_in` and `detected`, and does **not**
  contain `state` or `next_state` — so the one signal Module 5 exists to
  teach is the one a GHDL waveform cannot show. VCD has no enumeration
  type, so this is a limit of the format rather than of GHDL, and it
  applies to any VCD-based flow.

  Worth knowing before GHDL becomes the recommended onboarding path: a
  learner who never installs Vivado will not see an FSM state in the
  waveform viewer.
* **`--stop-delta` defaults to 5000** delta cycles in one time step.
  Nothing here should come near it, but a runaway combinational loop
  would stop differently than it does under xsim.

**Fixed while checking:** the in-app VCD parser accepted `U` and `-` but
not `H`, `L` or `W`. GHDL writes those literally unless given
`--vcd-4states`. Nothing in the course drives a weak value today, but
M27's GPIO and M29's I2C both teach open-drain buses with pull-ups,
which is precisely where `'H'` appears — and the parser dropped the
change rather than rejecting it, so the signal would have held its
previous value and drawn a confidently wrong waveform.

**Then it was installed and run, and everything above held.**

GHDL 6.0.0 (mcode, UCRT64), via winget. Note the package id — the
obvious guess `ghdl.ghdl` does not exist:

```
winget install ghdl.ghdl.ucrt64.mcode
python tools\waveform_server.py --run-all --backend ghdl
python tools\waveform_server.py --run-all --solutions --backend ghdl
```

| sweep | result | time |
|---|---|---|
| 45 examples and worked exercises | **45 / 45** | 51 s |
| 37 reference solutions | **37 / 37** | 32 s |

**82 of 82, first attempt, no source changes.** Every prediction above
held: analysis order was accepted as listed, no file needed a vendor
construct removed, and `severity error` did not abort a run.

The helper finds GHDL through `waveform_config.json`:

```json
{ "ghdl": "C:\\Users\\...\\WinGet\\Packages\\ghdl.ghdl.ucrt64.mcode_...\\bin\\ghdl.exe" }
```

winget does add it to PATH, but only for shells started afterwards, so
the explicit path is the reliable route for an already-running helper.
