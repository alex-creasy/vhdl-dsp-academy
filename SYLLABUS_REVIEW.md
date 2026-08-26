# Syllabus review — what's here, what's missing, what to build

*Written August 2026, after Stage 4. A planning document, not a spec:
the recommendations at the end need a decision before anything is built.*

---

## 1. What exists

Twenty built modules, ~26,000 words, 120 quiz questions, 53 runnable
exercises.

| Group | Modules |
|---|---|
| FOUNDATIONS | M03 entities/architectures · M04 signals/processes · M05 FSMs · M06 testbenches |
| DSP CORE | M09 fixed-point · M10 MAC/pipelining · M11 FIR · M12 IIR · M13 CIC · M14 CORDIC/FFT |
| INTEGRATION | M22 CDC · M23 AXI4-Stream · M24 stimulus/DDS · M25 QPSK |
| CAPSTONE | M32 resource-shared FSM-controlled filter |
| EMBEDDED INTERFACES | M26 UART · M27 GPIO · M28 SPI · M29 I2C · M30 PWM |
| ROADMAP | M33 2D convolution (declared, not built) |

The stated goal is *teach VHDL by applying it*, and the existing shape
honours that: nothing is taught as syntax for its own sake, and every
module ends in something that runs.

---

## 2. Assessment of the requested topics

Alex asked for: RTL, simulations, synthesis, timing analysis, high-speed
interfaces, control logic design, image processing.

### Already covered — don't add a module

**RTL design** is not a topic, it is the register-transfer *level* at
which M03–M30 are already written. Every exercise is RTL. A module
called "RTL" would either repeat M03–M05 or become a style guide.
→ *Better handled as a short reference page, not a module.*

**Simulation** is M06, plus the run/waveform/analysis machinery that has
been the last several sessions' work. What M06 does NOT cover is the
*mechanics* of a simulator — delta cycles, the two-phase signal update,
why `wait for 0 ns` is not a no-op. That is a real and commonly-missed
gap, but it is one section inside M06, not a module.
→ *Extend M06.*

**Control logic design** is M05 (FSMs) plus M32 (FSM-controlled
datapath). What is genuinely missing is the step up from *one* FSM to a
controller sequencing a datapath with handshakes and back-pressure —
which M23 touches from the interface side but never from the control
side.
→ *One new module, and it is a good one. See §3.*

### Genuinely missing, and worth building

**High-speed interfaces.** M26–M30 are all low-rate and single-ended.
Nothing covers source-synchronous capture, DDR registers, SERDES,
8b/10b, or elastic buffers. This is a real gap and simulable.

**Image processing.** M33 is declared and unbuilt. It is also the best
capstone the course could have: 2D convolution is a line-buffer problem,
which forces memory architecture, streaming, and boundary handling all
at once, and the analysis panel already knows how to compare against an
ideal convolution.

### Cannot be taught by this app as it stands

**Synthesis** and **timing analysis** are the important exception, and I
want to be direct about it rather than build something that pretends.

Everything in this course runs `xvhdl` → `xelab` → `xsim`. That is
*simulation*. Timing closure needs a different flow —
`synth_design`, `report_timing`, `report_utilization` — which produces
no VCD, has no notion of a testbench, and answers questions of the form
"does this meet 100 MHz on this part" rather than "does this compute the
right value".

Three consequences worth stating plainly:

1. **The helper cannot run it today.** Adding synthesis means a new
   backend path, a target part, constraint files, and parsing timing
   reports. That is comparable in size to everything built in Stage 2.
2. **Runs are slow.** Synthesis of a small filter is tens of seconds to
   minutes, against under ten for simulation. The whole "press RUN, see
   the answer" rhythm changes.
3. **Results are device-specific.** A timing number for a Zynq
   UltraScale+ part means nothing on a Spartan-7. The course has so far
   avoided device dependence entirely, which is why it works with no
   board.

This is worth doing *eventually* — an engineer who has never seen a
timing report is missing something central — but it is a **stage of its
own**, not a module, and it should be costed as such. Building the
content without the flow would be teaching timing closure from prose,
which is precisely the thing this course was built to avoid.

---

## 3. Recommended additions

Ordered by value per effort. Each fits the existing shape: theory,
two worked examples, coursework with a self-checking testbench, quiz.

### A. M33 — 2D convolution / image processing *(already declared)*
Line buffers, a 3×3 window, edge handling. Forces the student to think
about memory rather than arithmetic for the first time. The analysis
panel compares against an ideal 2D convolution with almost no new work.
**The single strongest addition available.**

### B. New — Datapath control & handshaking
From one FSM to a controller: valid/ready back-pressure, stall
propagation, flushing a pipeline, and why a `ready` that depends
combinationally on `valid` deadlocks. Bridges M05/M23/M32, and is the
skill that separates people who can write a filter from people who can
integrate one.

### C. New — Memory: RAM, ROM, FIFOs
Inferring block RAM, why a registered read port matters, dual-port
patterns, and a FIFO built properly with a full/empty distinction. This
is a prerequisite for A and B that the course currently skips — M13 and
M32 both quietly assume it.

### D. New — Source-synchronous & high-speed I/O
DDR registers, clock forwarding, an 8b/10b encoder, elastic buffering.
Simulable end to end. Naturally extends the EMBEDDED INTERFACES group.

### E. New — Arithmetic beyond MAC: division, square root, normalisation
Non-restoring division and CORDIC-based magnitude. Fills the gap
between M10 and M14 and is where fixed-point discipline stops being
theoretical.

### F. Later stage — Synthesis, utilisation & timing
See §2. Needs helper work first. Would answer "your 8-tap filter used 3
DSP48s and closed at 143 MHz", which nothing here can currently say.

---

## 4. Improving what exists

Worth doing alongside, and cheaper than new modules:

- **M06** — add delta cycles and the simulation scheduler. The most
  commonly misunderstood thing in VHDL, currently absent.
- **M09** — add rounding modes (truncate vs round-half-up vs
  convergent). Stage 4's analysis makes truncation bias *visible* now,
  so the module can finally show what it costs rather than assert it.
- **M32** — the capstone predates the analysis panel and the stimulus
  generator. It should end by characterising the design, not just
  passing ten vectors.
- **M14** — CORDIC and FFT in one module is too much. FFT deserves its
  own, or should be demoted to a concepts appendix.
- **Generated stimulus** currently reaches M11 and M12 only. M13, M25
  and M33 would all benefit.

---

## 5. Proposed ordering

The current numbering has grown by accretion — EMBEDDED INTERFACES sits
after the capstone, which reads oddly. A defensible order:

```
FOUNDATIONS        01 entities  02 processes  03 FSMs  04 testbenches
BUILDING BLOCKS    05 fixed-point  06 MAC/pipelining  NEW memory/FIFOs
DSP CORE           07 FIR  08 IIR  09 CIC  10 CORDIC  NEW division/sqrt  NEW FFT
CONTROL & FLOW     03.5→ NEW datapath control  11 CDC  12 AXI4-Stream
INTERFACES         16 UART  17 GPIO  18 SPI  19 I2C  20 PWM  NEW high-speed I/O
APPLICATIONS       13 stimulus  14 QPSK  21 image processing
CAPSTONE           15 resource-shared filter (re-scoped to characterise)
LATER              synthesis, utilisation & timing
```

**Renumbering is not free.** Module ids appear in `exercises.json`,
progress records, generated file paths and 53 exercise keys. It is a
mechanical change and the validator would catch mistakes, but existing
progress would need migrating. Worth doing once, now, rather than after
more modules exist — or not at all, if the current order doesn't
actually bother you when using it.

---

## 6. What I'd recommend

Build **C (memory/FIFOs)** → **B (datapath control)** → **A (image
processing)**, in that order. They form a chain: image processing needs
line buffers, which need memory; and it needs a controller, which needs
handshaking. Doing them in this order means each is used by the next
rather than sitting isolated.

Defer **F (synthesis/timing)** until the content work is done, and treat
it as its own stage with its own helper work.

Do the §4 improvements opportunistically — M09's rounding section in
particular is nearly free now that the analysis panel can show bias.

---

## 7. Verification status (August 2026)

Four modules were added after this review: M33 image processing, M07
memory/FIFOs, M08 datapath control, M31 high-speed I/O. Nine new VHDL
designs between them.

**All five worked examples now compile and pass under Vivado 2025.2
(xsim).** Every commit message written while building them says "not
compiled"; that is no longer true, and this section exists so nobody
reads those messages later and repeats the claim.

One defect was found by that verification: M07's RAM testbench expected
a freshly written value one cycle early. The design was correct. The
lesson generalised cleanly —

> For M33, M08 and M31 I modelled the DUT **and its testbench together**
> before committing, and that found real bugs each time: a producer
> counting a transfer that never happened, a 3x3 window that was
> actually a diagonal stripe, and a comma test that would have locked a
> bit late. For M07's RAM I modelled only the DUT and reasoned about the
> testbench by hand. That is the one that failed.

Modelling the testbench alongside the design is now the rule, not an
optional extra.

Still unverified: the four coursework skeletons, which cannot pass until
someone writes them, and their reference solutions, which have been
modelled but not simulated.

---

## 8. Revision to §2 — synthesis and timing (August 2026)

Section 2 concluded that synthesis and timing analysis "cannot be taught
by this app as it stands", and costed them as a stage of their own. That
conclusion answered a question nobody had asked.

The scoping was clarified: the app does **not** need to run synthesis.
It needs to teach what the stages *are* — so that a real Vivado run, done
outside the app, stops being opaque. That is a very different and much
cheaper thing, and the three objections in §2 (new backend, slow runs,
device-specific results) all apply only to *running* it.

Three modules followed:

| Module | Group | Covers |
|---|---|---|
| M15 Division & square root | DSP CORE | restoring division, integer sqrt, the start/busy/done shape |
| M01 What an FPGA actually is | FPGA FUNDAMENTALS | LUTs and INIT values, flip-flops, carry chains, DSP blocks, BRAM, clock regions, I/O banks |
| M02 The build flow | FPGA FUNDAMENTALS | synthesis vs implementation vs bitstream, XDC and `create_clock`, MMCM/PLL/BUFG, setup/hold/slack/WNS, CDC constraints, utilisation |

M01 exists because an audit found "LUT" used in 21 of 25 modules and
explained in none. FPGA FUNDAMENTALS is placed *first* in the group
order for that reason.

M02 closes a real gap in M22 rather than just adding new material. M22
teaches the two-flip-flop synchroniser and mentions `ASYNC_REG` in
passing, but never says that the timing tool has to be told the two
clocks are unrelated at all — so a student could follow M22 exactly, be
correct in RTL and in simulation, and still fail on hardware.
`set_clock_groups` and `set_max_delay -datapath_only` are the missing
half, and M22 now carries a forward pointer to them.

What is still deferred, and now genuinely is a stage of its own: an
actual `synth_design` / `report_timing` backend that would let the app
say "your 8-tap filter used 3 DSP48s and closed at 143 MHz". M02's
stretch task sends the student to Vivado to get that number by hand,
which is the honest substitute.

---

## 9. Section 4 follow-through (August 2026)

### Done

**M09 rounding modes.** Section 5.13 asserted a bias; it now measures
one. The thing that was missing entirely is that truncation in two's
complement is *floor*, not chop-toward-zero — so every value moves down
regardless of sign and the error is a DC offset rather than noise that
cancels. Convergent rounding added. New Example 3 sweeps every input and
accumulates each mode's total error, because bias is invisible in any
single sample; the three totals are hand-derivable and asserted exactly.

**M32 re-scoped to characterise.** Needed a streaming wrapper, which
turned out to teach what the coursework alone doesn't: a shared datapath
reads its inputs over several cycles, so the window must be held still
while it is walked. The expected result is an *exact* match — worth
seeing, because every other trade in the course costs something
numerical and resource sharing costs only throughput.

**M13 generated stimulus.** A chirp across the band, so the decimated
Nyquist frequency stops being a claim in section 13.2.

**Enabling fix.** The stimulus generator only mapped
clk/reset/input/output. A DUT with a valid strobe had that port left
unassociated — legal VHDL, elaborates, runs, and the analysis block's
gate silently has nothing to gate on. `validPort` is now part of the
block, wired through schema, emitter, generator and panel.

### Not done, with reasons

**M25 (QPSK).** `qpsk_baseband` takes a 2-bit symbol and produces
*two* outputs, I and Q. The generator drives one input and reads one
output, and none of the four reference models (`fir`, `iirLeaky`,
`cicDecimate`, `runningSum`) describes a QPSK mapper. What would
actually be worth looking at is a constellation or an eye diagram, and
the analysis panel draws neither. Forcing a fit here would produce a
plot that means nothing.

**M33 (2D convolution).** Two blockers, and the second is the real one.
`conv3x3` has an `en` input the generator doesn't drive — small, an
optional `enablePort` would fix it. But the reference would have to be a
2D convolution that replicates the design's **boundary handling
exactly**. Get that wrong and every row edge shows a large error, and
the plot accuses a correct design of being broken at regular intervals.
That is precisely the failure mode this whole feature exists to prevent,
so it needs the model written and tested against the design's actual
edge behaviour rather than bolted on.

Both are worth doing. Neither is worth doing quickly.

**M14 split.** Done. The module was "CORDIC & FFT Concepts" and covered
both badly: CORDIC had four sections and a full coursework, the FFT had
two sections and an apology for having no exercise. M14 is now
"CORDIC: Trigonometry Without a Multiplier" and M16 is "The FFT", with
the worked example, a coursework and the butterfly diagram.

The FFT module's scope is stated inside it rather than apologised for. A
general N-point core is production work; a fixed 4-point one needs only
the twiddles 1 and -j, which means it needs no multiplier at all -- and
that turns out to be the most interesting thing in the module rather
than a limitation of it. The coursework is the output stage, where
multiplying by -j has to be derived as a swap and a negate.

**Numbering.** Also done, and it is what made the ordering problem
visible. Position in the course is now computed from group order; the id
stays as an on-disk tag. The moment real positions appeared on screen,
CAPSTONE was obviously sitting at 20-21 with six interface modules after
it -- exactly what section 5 flagged. Moving it was one line.

---

## 10. The DSP expansion (August 2026)

Six modules and a pass over five existing ones, from the four
directions Alex picked.

| | |
|---|---|
| M16 | The FFT, rebuilt from first principles |
| M17 | Building an FFT: architecture, scheduling, twiddles |
| M18 | Fixed-point FFT: scaling, noise and **windowing** |
| M19 | Filter design: where coefficients come from |
| M20 | Multirate: polyphase, half-band, resampling |
| M21 | Correlation and adaptive filters |

**The window gap.** Before M18, nothing in the course mentioned Hann,
leakage or scalloping loss. For a course teaching DSP by application
that was a hole rather than an omission — windowing is the difference
between an FFT that is arithmetically perfect and an answer that is
true.

**Two things fell out that were not planned.** M19's filter turns out to
be half-band, so M20 could build its polyphase decimator directly on it
— the fc = fs/4 specification and the structural saving are the same
decision, two modules apart. And "choose the constants well and the
multiplier disappears" now appears five times: M13's CIC, M01's LUTs,
M16's 4-point FFT, M20's half-band even branch, M21's Barker code.

**Numerical depth** went into M10 to M13 and M32 rather than becoming a
module, because it is not a topic — it is four numbers you should write
down before choosing a width. Rounding placement (M10), headroom and
the L1/L2 gap (M11), feedback noise gain (M12), CIC sizing (M13), and
the whole budget assembled for one design (M32).

Every figure in those additions is computed rather than quoted, and the
window table is checked against Harris 1978 by the test suite.

### Two bugs of mine, kept in the files where they happened

M20's reference decimator paired the polyphase branches on the wrong
phase. The output was smooth, roughly the right size, and a different
filter; it surfaced only against a full-rate implementation over random
data. Then its testbench flushed with zeros between two single-branch
tests, which does not restore a known phase — so it ran the same test
twice and passed both.

Both are written up in the files rather than quietly fixed, because the
failure mode is the one this course keeps teaching: correct-looking
output from a wrong design.
