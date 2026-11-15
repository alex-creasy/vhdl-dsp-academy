/* ============================================================
   Module 24 — Stimulus Generation & Signal Sources

   Generated from the legacy app.js by tools/migrate_module.py,
   then verified against the original by tools/verify_migration.py.
   Safe to hand-edit from here on; re-running the converter would
   overwrite it.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M24: ModuleInput = {
  id: "m24",
  index: 24,
  group: "INTEGRATION",
  title: "Stimulus Generation & Signal Sources",
  tagline: "The last Systems & Integration module — building the realistic test signals your Module 11-9 filters actually deserve to be tested against.",

  theory: [
    { kind: "heading", level: 2, text: "24.1 — Why synthetic signal sources matter" },
    { kind: "prose", html: `<p>Every filter testbench so far (Modules 11-13) used impulses, steps, or small hand-picked sequences — perfect
    for verifying exact correctness, but not very representative of what a filter actually has to handle in the
    real world. Feeding a filter a realistic signal — a sine wave, ideally with some noise mixed in — lets you
    directly observe (on a waveform) whether it's doing its actual job: passing what it should, rejecting what it
    shouldn't. Generating such signals in hardware is its own small, genuinely useful skill area.</p>` },
    { kind: "heading", level: 2, text: "24.2 — Direct Digital Synthesis (DDS)" },
    { kind: "prose", html: `<p>The standard technique for generating a sine wave in hardware: a free-running <strong>phase accumulator</strong>
    (just another counter — Module 4 and Module 12's familiar pattern) increments every cycle and wraps around; its
    upper bits index into a precomputed <strong>sine lookup table</strong> (a ROM). Frequency is controlled purely
    by how much the accumulator increments each cycle — a bigger increment wraps around faster, producing a higher
    frequency, with zero change to the hardware itself. This is precisely how most real digital sine-wave generators
    work, from simple test benches to actual RF synthesis hardware.</p>` },
    {
      kind: "callout",
      tone: "foundation",
      label: "FOUNDATIONS: THE DDS FREQUENCY FORMULA",
      html: `Put a number on section 24.2's description: for an <code>N</code>-bit phase accumulator running at clock
      frequency <code>Fclk</code> with increment <code>M</code> added every cycle, the output frequency is
      <code>Fout = (M · Fclk) / 2^N</code>. Intuitively: the accumulator takes <code>2^N / M</code> clock cycles to
      wrap all the way around once (one full sine cycle), and dividing the clock rate by "cycles per wrap" gives the
      output frequency directly. A wider accumulator (<code>N</code>) gives finer frequency resolution (smaller
      steps between selectable output frequencies) without needing a faster clock — the main reason real DDS
      designs often use accumulators considerably wider than the sine table's own address width.`,
    },
    {
      kind: "callout",
      tone: "note",
      label: "THE MODULE 14 CONNECTION",
      html: `CORDIC (Module 14) is genuinely an <em>alternative</em> way to produce sin/cos values — computed iteratively
      via shift-add rather than looked up from a table. DDS+LUT trades table memory for simplicity and speed;
      CORDIC trades a few cycles of latency for needing no memory at all. Which one a real design uses is a genuine
      resource trade-off, not a right-or-wrong choice.`,
    },
    {
      kind: "viz",
      viz: "dds",
      config: {},
      title: "ANIMATED — THE PHASE WHEEL DRIVING A SINE",
      caption: "The accumulator ticks around the wheel by a fixed increment each cycle; its upper bits index the sine lookup table, producing the trace on the right. Raise the increment and the wheel spins faster — higher output frequency, with the hardware completely unchanged.",
    },
    { kind: "heading", level: 2, text: "24.3 — LFSRs: pseudo-random noise with no multiplier" },
    { kind: "prose", html: `<p>A <strong>Linear Feedback Shift Register</strong> is exactly what it sounds like: a shift register (Module 4
    again) whose serial input is XOR feedback taken from specific bit positions ("taps"), rather than an external
    signal. With the right tap positions, an N-bit LFSR is <strong>maximal-length</strong> — it cycles through all
    <code>2ᴺ - 1</code> nonzero states exactly once before repeating, giving a simple, deterministic,
    good-enough-for-testing pseudo-random bit source, using nothing but a shift register and a couple of XOR gates.</p>` },
    {
      kind: "viz",
      viz: "lfsr",
      config: {},
      title: "ANIMATED — AN LFSR WALKING ALL 15 NONZERO STATES",
      caption: "Press PLAY and watch the state grid fill in. It visits every one of the 15 nonzero states exactly once before repeating — and never touches 0000, which is greyed out because it's genuinely unreachable (and would be a permanent trap if you ever seeded it there).",
    },
    {
      kind: "callout",
      tone: "warn",
      label: "THE CLASSIC LFSR GOTCHA",
      html: `A plain XOR-feedback LFSR can <strong>never escape the all-zero state</strong> — the XOR of all zeros is
      always zero, so once there, it's stuck there forever. This is precisely why the seed (and the reset value)
      must always be nonzero — a mistake here is a genuine, well-known, easy-to-make bug in real designs.`,
    },
    { kind: "heading", level: 2, text: "24.4 — What you already knew, now named" },
    { kind: "prose", html: `<p>Worth pausing on: the counter (Module 4), the impulse and step (Modules 11-12), the ramp — every one of these
    is itself a form of stimulus generation, already used constantly throughout this course without being named as
    a category. This module formalizes two more, DDS and LFSR, into the same toolkit — genuinely useful whenever you
    need to feed a design something more realistic than a single hand-picked test vector.</p>` },
    {
      kind: "callout",
      tone: "stretch",
      label: "GOING FURTHER — PHASE TRUNCATION AND SPURS",
      html: `Real DDS designs almost always use a phase accumulator far wider than the sine table's address width (13.2's
      "wider accumulator, finer resolution" trade-off) — which means only the accumulator's <em>upper</em> bits ever
      reach the lookup table, and the lower bits are silently discarded every cycle. This <strong>phase
      truncation</strong> isn't free: it introduces small, deterministic phase errors that show up in the output
      spectrum as unwanted low-level tones called <strong>spurs</strong>, quantified by a metric called
      <strong>Spurious-Free Dynamic Range (SFDR)</strong> — how far below the wanted tone the strongest spur sits.
      Techniques exist to reduce this (dithering the truncated bits, or the classic Sunderland/Nicholas error-
      feedback architectures), but the underlying trade-off — table size vs. spectral purity — never fully goes
      away. Worth knowing this exists if you ever see "SFDR" on a real DDS IP core's datasheet.`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — DDS sine wave generator" },
    { kind: "prose", html: `<p>A 16-entry lookup table and a phase accumulator — the standard hardware sine-generation technique, kept
    deliberately small here for a clean, fully hand-verifiable example.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/24-stimulus-generation/examples/ex1_dds_sine_gen.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex1_dds_sine_gen.vhd (core)",
      lang: "vhdl",
      source: `process (clk)
begin
    if rising_edge(clk) then
        if reset = '1' then
            phase_acc <= (others => '0');
        else
            phase_acc <= phase_acc + unsigned(phase_inc);
        end if;
    end if;
end process;

sine_out <= std_logic_vector(SINE_LUT(to_integer(phase_acc(PHASE_WIDTH-1 downto PHASE_WIDTH-4))));`,
    },
    { kind: "run", exercise: "ex1_dds_sine", label: "Simulate this example" },
    { kind: "heading", level: 2, text: "Example 2 — 4-bit maximal-length LFSR" },
    { kind: "prose", html: `<p>Verified by direct simulation (not assumed from memory) to correctly cycle through all 15 nonzero states —
    see the design file's comments for the full hand-traced sequence.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/24-stimulus-generation/examples/ex2_lfsr4.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex2_lfsr4.vhd (core)",
      lang: "vhdl",
      source: `feedback <= state(3) xor state(0);  -- taps at positions 4 and 1

process (clk)
begin
    if rising_edge(clk) then
        if reset = '1' then
            state <= "1000";  -- nonzero seed — NEVER "0000"
        else
            state <= feedback & state(3 downto 1);
        end if;
    end if;
end process;`,
    },
    { kind: "run", exercise: "ex2_lfsr4", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "WORTH WATCHING",
      html: `Run this one with the GUI/waveform option and watch it cycle through all 15 states — and notice it genuinely
      never touches "0000," exactly as the theory predicts.`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH — TRY THIS YOURSELF",
      html: `Add a second output to Example 1 that reads the SAME lookup table but offset by a quarter of a full cycle
      (add <code>2^(PHASE_WIDTH-2)</code> to the address before indexing) — since a cosine is just a sine shifted 90
      degrees, this gives you a genuine quadrature (I/Q) pair, sin and cos, from one shared table and phase
      accumulator. This is a direct preview of what Module 25's QPSK modulation needs both channels for.`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — Noisy Sine Wave Generator" },
    { kind: "prose", html: `<p><strong>Target time: ~30 minutes.</strong> Combines both examples into one realistic test signal — a clean
    sine wave (Example 1) with pseudo-random noise (Example 2) added on top, using Module 9's addition bit-growth
    rule to combine them safely.</p>` },
    { kind: "heading", level: 2, text: "Spec" },
    { kind: "prose", html: `<ol>
      <li>Instantiate <code>dds_sine_gen</code>, producing <code>sine_w</code>.</li>
      <li>Instantiate <code>lfsr4</code>, producing <code>lfsr_w</code>.</li>
      <li>Convert the LFSR's 4-bit output into a small, roughly zero-centered noise value by subtracting 8
      (giving a range of about -8 to +7, rather than a purely positive offset that would just shift the whole sine
      wave upward).</li>
      <li>Widen the sine sample by one bit and add the noise (identical bit-growth reasoning to Module 9's
      addition example).</li>
    </ol>` },
    {
      kind: "callout",
      tone: "note",
      label: "WHY THIS IS A REALISTIC EXERCISE, NOT JUST A TOY",
      html: `This is genuinely the kind of test signal you'd want for actually exercising one of Module 11-9's filters —
      feed this into your Module 11 FIR and you should be able to watch it smooth the noise while preserving the
      underlying sine shape, in a waveform, rather than just trusting pass/fail text.`,
    },
    {
      kind: "fileRef",
      label: "Also needed: both example files (compile all four together)",
      files: [
        { path: "modules/24-stimulus-generation/coursework/coursework_skeleton.vhd", note: "Skeleton to edit" },
        { path: "modules/24-stimulus-generation/coursework/coursework_tb.vhd", note: "Self-checking testbench (don't edit)" },
      ],
    },
    {
      kind: "code",
      file: "modules/24-stimulus-generation/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m24", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "dds", label: "DDS instantiated and wired correctly" },
        { id: "lfsr", label: "LFSR instantiated and wired correctly" },
        { id: "noise", label: "LFSR output correctly converted to a zero-centered noise value" },
        { id: "combine", label: "sine and noise correctly combined with proper bit growth" },
      ],
    },
    {
      kind: "solution",
      files: [
        "modules/24-stimulus-generation/solutions/coursework_solution.vhd",
      ],
      html: `<p>Reference solution on disk at: — try it yourself first.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH GOAL — OPTIONAL",
      html: `Extend your noisy generator to produce a second, independent noise source (a differently-tapped or
      differently-seeded LFSR) added to a quadrature (cosine) DDS output, so you end up with a noisy I channel AND a
      noisy Q channel from the same design. Beyond just doubling the exercise, this is genuinely the shape of test
      stimulus Module 25's QPSK coursework will actually need.`,
    },
  ],

  quiz: [
    {
      q: "In Direct Digital Synthesis, what controls the output sine wave's frequency?",
      options: [
        "The clock frequency alone: the accumulator advances one step per clock, so the output period is fixed by the table length",
        "The size of the lookup table, because the accumulator walks the whole table once per output cycle whatever its increment is",
        "The amplitude values stored in the lookup table, since a table holding a compressed sine completes its period in fewer samples",
        "How much the phase accumulator increments each cycle — a bigger increment wraps round faster, which produces a higher output frequency",
      ],
      correct: 3,
      explain:
        "A DDS adds a fixed increment to a phase accumulator every clock, and the top bits of the accumulator index the sine table. Each time the accumulator wraps, one output cycle is complete, so the output frequency is fout = increment × fclk / 2^N for an N-bit accumulator. A larger increment wraps sooner and gives a higher frequency, without changing the clock or the table. The table only sets how finely each cycle is sampled.",
    },
    {
      q: "What makes an LFSR 'maximal-length'?",
      options: [
        "It uses the widest register the target FPGA supports, which is what makes the repeat period long enough to be useful",
        "It produces genuinely random rather than pseudo-random values, because the feedback path has no repeating structure",
        "With the right tap positions it visits all 2^N \u2212 1 nonzero states exactly once before the sequence repeats",
        "It computes its feedback with a multiplier rather than an XOR chain, which is what lengthens the cycle beyond a plain shift register's",
      ],
      correct: 2,
      explain:
        "An N-bit LFSR has 2^N states, but one of them, all zeros, is stuck (see the next question), leaving 2^N − 1. With tap positions chosen from a primitive polynomial, the register steps through every one of those states once before repeating, which is the longest sequence possible: maximal length. It is pseudo-random, entirely determined by the seed, and it uses XOR feedback, not a multiplier; register width only sets how long the maximum is.",
    },
    {
      q: "Why must an LFSR's seed (and reset value) always be nonzero?",
      options: [
        "A zero seed makes the first few outputs correlated with each other, and the sequence only becomes properly pseudo-random after it has run a while",
        "VHDL does not allow a signal of a vector type to be initialised to all zeros when it is also assigned in a clocked process",
        "A plain XOR-feedback LFSR can never leave the all-zero state — the XOR of all zeros is zero, so it would sit there for ever",
        "It is a style convention inherited from the reference designs, and a zero seed works correctly on any LFSR with more than one tap",
      ],
      correct: 2,
      explain:
        "The feedback is an XOR of some register bits, and XOR of all zeros is zero, so from the all-zero state the next state is again all zeros and the register never leaves it. A zero seed or reset value therefore produces a constant 0 output for ever, not a delayed start. Any non-zero seed lies on the main cycle. (An XNOR LFSR has the all-ones state as its lock-up state instead.) VHDL itself allows any initial value.",
    },
    {
      q: "What's the relationship between CORDIC (Module 14) and DDS+LUT (this module) for generating sin/cos values?",
      options: [
        "They are alternative answers to the same problem: DDS+LUT trades table memory for simplicity, CORDIC trades a little latency for needing no memory at all",
        "DDS with a table can only produce a cosine and CORDIC only a sine, so a design needing both has to include one of each",
        "They are unrelated techniques for different purposes: CORDIC rotates an existing vector, whereas DDS generates a waveform from nothing",
        "CORDIC is strictly the better of the two in every case, and a lookup table survives only in designs written before CORDIC was widely understood",
      ],
      correct: 0,
      explain:
        "Both generate sin and cos for a phase: a DDS reads them from a table addressed by the phase, and CORDIC computes them by shift-and-add rotations, both from the same phase accumulator. The table is simple and fast but costs memory that grows with precision, while CORDIC needs almost no storage (a short angle table) at the cost of one stage of latency per bit of precision. Each produces both outputs, and neither is better in every case.",
    },
    {
      q: "Why does the coursework subtract 8 from the LFSR's 4-bit output before adding it to the sine sample?",
      options: [
        "To convert the LFSR's output from its natural binary encoding into the two's complement encoding the adder downstream expects",
        "To scale the four-bit value into the same fixed-point format as the sine sample, which is what makes the two safe to add together",
        "To centre the noise near zero, roughly \u22128 to +7, rather than leaving a purely positive value that would shift the whole sine wave upward",
        "It serves no real purpose and could be removed without changing anything, since the noise is symmetric about its own mean either way",
      ],
      correct: 2,
      explain:
        "The LFSR's four bits, read as unsigned, range from 0 to 15 with a mean of about 7.5, so adding them directly to the sine would shift the whole waveform up by about 7.5 LSB as well as adding noise. Subtracting 8 maps the range to −8 to +7, centred near zero, so the noise has almost no DC component. It is not an encoding conversion or a scaling; it is the offset that the unsigned noise would otherwise introduce.",
    },
    {
      q: "(Stretch) Why do real DDS designs use a phase accumulator considerably wider than the sine lookup table's own address width?",
      options: [
        "The extra bits hold the fractional part of the sample amplitude, which is what lets the design interpolate between adjacent table entries",
        "It makes the sine table itself smaller, because the unused low bits of the accumulator can address a coarser table without losing accuracy",
        "It is a legacy convention from designs whose accumulators had to be a multiple of the memory word width, and brings no benefit today",
        "A wider accumulator gives finer frequency resolution without a faster clock, at the cost of phase-truncation spurs in the output spectrum",
      ],
      correct: 3,
      explain:
        "The frequency step of a DDS is fclk / 2^N, so each extra accumulator bit halves it; a 32-bit accumulator at 100 MHz gives steps of about 0.023 Hz with no change of clock. Only the top bits address the table, so the table stays small. Discarding the lower phase bits is a periodic phase error, which shows up as spurs in the output spectrum; dithering or a larger table reduces them. The extra bits are phase, not amplitude, and the table does not shrink because of them.",
    },
  ],
};

export default M24;
