/* ============================================================
   Module 15 — Division, Square Root & Multi-Cycle Arithmetic

   Fills the gap between M10 (MAC, one result per clock) and M14
   (CORDIC). The unifying idea is that some operations cannot be done
   in a cycle, so the design has to have a shape: start, busy, done.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M15: ModuleInput = {
  id: "m15",
  index: 15,
  group: "DSP CORE",
  title: "Division, Square Root & Multi-Cycle Arithmetic",
  tagline:
    "There is no divide operator you can synthesise. What there is, is long division — and a shape for any operation that takes more than one clock.",

  theory: [
    { kind: "heading", level: 2, text: "15.1 — Why there is no divider" },
    {
      kind: "prose",
      html: `<p>An FPGA gives you adders for free, multipliers as dedicated DSP blocks, and nothing at all for
      division. Write <code>a / b</code> in VHDL and it simulates perfectly; put it through synthesis and you get
      either an error or an enormous combinational block that will never meet timing, depending on the tool.</p>
      <p>The reason is structural. Addition is a chain of local decisions with a carry. Multiplication is a grid of
      those, which is why it fits in silicon. Division is <em>inherently sequential</em>: you cannot know the
      second digit of the quotient until you know the first, because the first determines what you subtract.</p>`,
    },
    {
      kind: "callout",
      tone: "foundation",
      label: "Except when it isn't division",
      html: `<p>Dividing by a power of two is a shift, which every module since M09 has been quietly relying on.
      Dividing by a fixed constant can often be done as a multiply by its reciprocal plus a shift — worth knowing,
      because "I need to divide by 3" sometimes has a one-cycle answer. It is <em>variable</em> division by a
      runtime value that costs you a sequence.</p>`,
    },
    { kind: "heading", level: 2, text: "15.2 — It is the long division you already know" },
    {
      kind: "prose",
      html: `<p>Bring down the next digit. Does the divisor go in? Subtract if so, write the digit, repeat. In
      binary, "does it go in" has exactly two answers — so each step is one comparison and one conditional
      subtract, and there are as many steps as the dividend has bits.</p>
      <p>Eight bits, eight steps, no multiplier, no lookup table. It is worth doing one division on paper in binary
      before reading the code, because the code is then a transcription rather than a new idea.</p>`,
    },
    {
      kind: "viz",
      viz: "restoringDivide",
      config: {},
      title: "INTERACTIVE — EVERY STEP OF A RESTORING DIVIDE",
      caption: "Each row's remainder is the next row's input. That single fact is why division is a chain of clock cycles rather than a grid of gates, and why a multiplier — whose partial products are all known from the operands alone — is not. The fourth column is also where WIDTH+1 comes from: the shifted remainder reaches nearly twice the divisor before the subtraction pulls it back.",
    },
    {
      kind: "callout",
      tone: "note",
      label: "One bit wider than you expect",
      html: `<p>The working remainder needs <code>WIDTH+1</code> bits. After shifting in a new dividend bit it can
      reach nearly twice the divisor before the subtract brings it back down, and truncating it to
      <code>WIDTH</code> silently produces wrong quotients for large operands only — which passes any test that
      uses small numbers.</p>`,
    },
    { kind: "heading", level: 2, text: "15.3 — Square root is long division's cousin" },
    {
      kind: "prose",
      html: `<p>Squaring doubles the number of bits, so a 16-bit input has an 8-bit root, and the algorithm consumes
      <strong>two</strong> input bits per step rather than one.</p>
      <p>At each step you hold a partial root and ask whether its next bit can be a 1. The test comes straight out
      of <code>(r+1)² = r² + 2r + 1</code>: the extra amount needed is <code>2r + 1</code>, which in the shifted
      working domain is <code>(root &lt;&lt; 2) | 1</code>. Compare, subtract if it fits, shift the answer bit in.</p>
      <p>No multiplier appears anywhere. A square root built from shifts, one comparison and one subtract per step
      is the kind of result that makes fixed-point hardware feel less like a compromise.</p>`,
    },
    { kind: "heading", level: 2, text: "15.4 — The shape of a multi-cycle operation" },
    {
      kind: "prose",
      html: `<p>Every design in this course until now produced a result every clock, or every N clocks on a fixed
      schedule. These do not: the answer takes as many cycles as the operand is wide, and while it is working the
      block cannot accept anything else.</p>
      <p>That forces an interface — <code>start</code>, <code>busy</code>, <code>done</code> — and it is the same
      shape as Module 8's controller, seen from inside. <code>done</code> is a one-cycle strobe, not a level:
      leave it high and whoever is downstream counts one answer as several.</p>`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "Don't count cycles in the testbench",
      html: `<p>Both testbenches here <em>wait</em> for <code>done</code> rather than waiting a fixed number of
      clocks. A design that takes a different number of steps than you expected is not necessarily wrong — one
      that never finishes is, and a guard counter catches that without hard-coding a latency the design is free to
      change.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "Try this yourself",
      html: `<p>The divider takes eight cycles for eight bits. Make it take four, by processing two bits per step —
      the same trick square root uses. You will need to test three multiples of the divisor rather than one, which
      is the classic area-versus-latency trade: fewer cycles, more logic per cycle, and a longer combinational
      path that may cost you clock frequency. That trade is what Module 10's pipelining was about, arriving from
      the other direction.</p>`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — Restoring division" },
    {
      kind: "prose",
      html: `<p>Eight bits, eight steps, producing a quotient and a remainder. Watch the <code>shifted</code>
      variable: it is computed, compared and subtracted all within one clock edge, which a signal could not do.</p>`,
    },
    { kind: "code", file: "modules/15-division-sqrt/examples/ex1_divider.vhd" },
    { kind: "code", file: "modules/15-division-sqrt/examples/ex1_divider_tb.vhd" },
    { kind: "run", exercise: "ex1_divider", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "The three cases that catch people",
      html: `<p>The testbench includes a divisor larger than the dividend (quotient 0, remainder the dividend), a
      dividend of zero, and a divisor of one (the dividend back, unchanged). All three are trivial on paper and all
      three break implementations that were only ever tried on comfortable numbers.</p>
      <p>Not included, deliberately: division by zero. There is no right answer in hardware — you either detect it
      and flag it, or you produce all-ones and document that. Deciding is part of the specification, not part of
      the algorithm.</p>`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — integer square root" },
    {
      kind: "prose",
      html: `<p>16 bits in, 8 bits of root out, two input bits consumed per step. The state machine, the widths and
      the interface are given; the arithmetic in <code>RUN</code> is yours.</p>`,
    },
    { kind: "heading", level: 3, text: "Spec" },
    {
      kind: "prose",
      html: `<ol>
        <li><code>shifted</code> := the remainder shifted left by two, with the next <em>pair</em> of bits of
        <code>x_r</code> brought down — that pair is <code>x_r(2*step+1 downto 2*step)</code>.</li>
        <li><code>trial</code> := <code>(root_r &lt;&lt; 2) or 1</code>. Resize <code>root_r</code> to the
        remainder's width first, or it won't fit.</li>
        <li>If <code>shifted &gt;= trial</code>: subtract it and shift a <strong>1</strong> into the root.
        Otherwise keep the remainder and shift a <strong>0</strong>.</li>
        <li>At <code>step = 0</code> go to FINISH, otherwise decrement.</li>
      </ol>
      <p>Check yourself against <code>sqrt(144) = 12</code> before running anything: 144 is 1001_0000 in binary,
      and 12 is 1100.</p>`,
    },
    {
      kind: "fileRef",
      label: "Files for this exercise",
      files: [
        {
          path: "modules/15-division-sqrt/coursework/coursework_skeleton.vhd",
          note: "Skeleton to edit",
        },
        {
          path: "modules/15-division-sqrt/coursework/coursework_tb.vhd",
          note: "Self-checking testbench — don't edit",
        },
      ],
    },
    {
      kind: "code",
      file: "modules/15-division-sqrt/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m15", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "why_seq", label: "I can explain why division is inherently sequential and multiplication isn't" },
        { id: "long_div", label: "I have done one binary long division on paper and recognise it in the code" },
        { id: "widths", label: "I know why the working remainder needs an extra bit, and what breaks without it" },
        { id: "algebra", label: "I can derive the (root << 2) | 1 trial value from (r+1)² = r² + 2r + 1" },
        { id: "works", label: "All seven roots come out right, including 0, 1 and 65535" },
      ],
    },
    {
      kind: "solution",
      html: `<p>Six lines of arithmetic. The work was in the widths and in seeing that the algebra removes the
      multiply — not in the code.</p>`,
      files: ["modules/15-division-sqrt/solutions/coursework_solution.vhd"],
    },
    {
      kind: "callout",
      tone: "note",
      label: "Where this goes next",
      html: `<p>Module 14's CORDIC computes magnitude — <code>sqrt(i² + q²)</code> — without ever squaring or
      rooting anything, by rotating a vector onto an axis. Having built a square root the direct way, that
      comparison is worth making: same answer, completely different structure, and a different cost.</p>`,
    },
  ],

  quiz: [
    {
      q: "Why can't `a / b` with a runtime divisor be synthesised as a single operation?",
      options: [
        "It can be, but only for unsigned operands; a signed divide needs the sign handled separately and that is what forces the multi-cycle form",
        "It is inherently sequential — the second quotient digit depends on what the first one caused you to subtract, so it becomes a chain rather than a grid",
        "FPGA fabric has no subtractor primitive, so each restoring step has to be built from an adder and an inverter and cannot be done in one pass",
        "Division is not defined for std_logic_vector, and numeric_std only provides it for the integer types, which are not synthesisable in a port",
      ],
      correct: 1,
      explain:
        "Long division decides one quotient bit at a time, and each decision depends on the remainder left by the previous one: you cannot choose the second bit until you know whether the first subtraction happened. That makes it a chain of dependent subtract-and-compare steps, which hardware has to do either over several cycles or as one very long combinational path. A multiplier's partial products are all independent, so they can be summed in parallel; that is the difference. Signedness and the fabric's primitives are not the reason.",
    },
    {
      q: "Which division does NOT need a multi-cycle sequence?",
      options: [
        "None of them: every division is sequential, and the apparent exceptions are just short sequences rather than single operations",
        "Division by a power of two — that is a shift, and by a fixed constant it is often a reciprocal multiply plus a shift",
        "Division where the dividend is smaller than the divisor, since the quotient is zero and the remainder is the dividend unchanged",
        "Division by a runtime value that happens to be small, because the restoring loop exits as soon as the remainder falls below it",
      ],
      correct: 1,
      explain:
        "Dividing by 2^k is a right shift by k bits, which is only wiring, so it takes no cycles. Dividing by a fixed constant can usually be turned into multiplying by a precomputed reciprocal and shifting, which is a single multiply. Neither needs the sequential long-division loop; it is a runtime divisor whose value is unknown in advance that forces the multi-cycle form, however small its value happens to be.",
    },
    {
      q: "Why does the working remainder in the divider need WIDTH+1 bits?",
      options: [
        "To carry the sign, since the trial subtraction produces a negative intermediate whenever the divisor does not fit and that value must be representable",
        "Because the quotient itself is WIDTH+1 bits wide, and the two share a single shift register in the restoring form of the algorithm",
        "It does not: WIDTH bits are sufficient, and the extra bit in the reference design is defensive rather than necessary for correctness",
        "After shifting in a new dividend bit it can approach twice the divisor before the subtract brings it back — truncating goes wrong only on large operands",
      ],
      correct: 3,
      explain:
        "In restoring division the remainder is kept smaller than the divisor, but each step first shifts it left and brings in the next dividend bit, giving 2r + bit, which can be almost twice the divisor. For a WIDTH-bit divisor, that intermediate needs WIDTH + 1 bits before the trial subtraction brings it back below the divisor. With only WIDTH bits the top bit is lost on large operands, which is why the error is easy to miss in tests that use only small values.",
    },
    {
      q: "Why does square root consume two input bits per step rather than one?",
      options: [
        "Squaring doubles the bit count, so a 16-bit input has an 8-bit root — each step of the answer corresponds to two steps' worth of input",
        "To halve the latency, at the cost of a wider comparator — taking one bit per step would be correct but twice as slow",
        "Because the working remainder is two bits wider than the operand, and each step has to shift in enough to keep the two aligned",
        "It is an arbitrary choice in this implementation; consuming one bit per step also works and is what the textbook version does",
      ],
      correct: 0,
      explain:
        "A number with 2k bits has a square root with k bits, so a 16-bit input gives an 8-bit root. Each step decides one bit of the root, and it has to take in two bits of the input to do so: appending a bit to the root multiplies its square by four, which is two input bits. One bit per step is not just a slower version of the same thing; it would not line up with the root's bits at all.",
    },
    {
      q: "Where does the trial value (root << 2) | 1 come from?",
      options: [
        "From a small lookup table of squares, indexed by the partial root, which is why the operand width is limited in this implementation",
        "It is the reciprocal of the current partial root, scaled so that the subtraction converges from above rather than from below",
        "From (r+1)\u00b2 = r\u00b2 + 2r + 1 — the extra needed to raise the root by one is 2r+1, rearranged so that no multiplier is required",
        "It is an empirical constant that happens to work for the operand widths used here and would need retuning for a wider input",
      ],
      correct: 2,
      explain:
        "Appending a 1 bit to the partial root r gives 2r + 1, and (2r + 1)² - (2r)² = 4r + 1. Since the remainder has been shifted left by two bits, 4r + 1 is exactly the amount to subtract to test whether the next root bit is 1, and 4r + 1 is (r << 2) | 1, a shift and a fixed bit set. This is the same identity as (r+1)² = r² + 2r + 1 at the doubled scale. It needs no table or multiplier and works at any width.",
    },
    {
      q: "Why do both testbenches wait for `done` rather than a fixed number of clocks?",
      options: [
        "A design that takes a different number of steps is not necessarily wrong, but one that never finishes is — and a guard counter catches that without hard-coding a latency",
        "To make the simulation shorter: waiting on `done` lets the testbench move on the moment the result is ready instead of counting out a worst case",
        "Because `done` is asynchronous to the clock, so the only safe way to observe it is to wait on the signal itself rather than sampling at a known edge",
        "Because latency in simulation does not match latency in hardware, so any fixed count that passes in the testbench would fail on the real device",
      ],
      correct: 0,
      explain:
        "A sequential divider or square root may take a different number of cycles depending on its inputs or design, and a different count is not a bug. A design that never asserts `done` is, so the testbench waits on `done` and also counts cycles as a guard, failing if it gives up. A fixed delay would build one design's latency into the test and fail a correct design that takes longer, or pass one that sampled too early.",
    },
  ],
};

export default M15;
