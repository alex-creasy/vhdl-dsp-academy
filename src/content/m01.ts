/* ============================================================
   Module 1 — What an FPGA Actually Is

   The audit that prompted this found "LUT" mentioned in 21 of 25
   modules and explained in none of them. The course had been saying
   "this infers block RAM" and "this uses a DSP48" for 26,000 words
   without ever saying what those are.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M01: ModuleInput = {
  id: "m01",
  index: 1,
  group: "FPGA FUNDAMENTALS",
  title: "What an FPGA Actually Is",
  tagline:
    "Not a chip that runs your code. A field of look-up tables, flip-flops and wires, configured to become the circuit you described.",

  theory: [
    { kind: "heading", level: 2, text: "1.1 — The thing that is not happening" },
    {
      kind: "prose",
      html: `<p>An FPGA does not execute your VHDL. There is no processor, no instruction, nothing being interpreted.
      That sentence is easy to nod at and hard to actually believe, and until you believe it the rest of this course
      is a set of rules rather than a set of consequences.</p>
      <p>What is on the die is a large field of very simple, identical, <em>configurable</em> pieces: small memories
      that can act as any logic function, flip-flops to hold values, and a switchable interconnect between them.
      "Programming" an FPGA means loading the contents of those small memories and setting the switches. After that
      the chip <em>is</em> your circuit, and it does what it does because of its shape, not because anything is
      reading a program.</p>`,
    },
    {
      kind: "callout",
      tone: "foundation",
      label: "Why the course has been shaped this way",
      html: `<p>This module comes first so that the rest reads as consequences rather than rules. Once you know the
      chip is a field of look-up tables and wires, several things that would otherwise have to be memorised stop
      needing to be. Why a signal assignment doesn't happen in order — there is no order, only wires settling. Why
      everything is parallel by default. Why an array read outside a clocked process can silently cost a hundred
      times the area: block RAM is a specific physical thing, and asking for something it cannot do means the tool
      builds your memory out of the general-purpose fabric instead.</p>
      <p>None of that will mean much yet. It is here so that when you meet each one — the first is two modules
      away — you recognise it as something the silicon already told you.</p>`,
    },
    { kind: "heading", level: 2, text: "1.2 — The look-up table" },
    {
      kind: "prose",
      html: `<p>Here is the central idea, and it is smaller than people expect.</p>
      <p>A <strong>LUT</strong> is a tiny memory — 16 bits for a 4-input LUT, 64 for the 6-input ones on modern
      parts. Its inputs are the address. Its output is whatever bit is stored there. To implement a logic function,
      the synthesiser computes the function's <em>truth table</em> and stores it in that memory.</p>
      <p>That is the whole mechanism. Every AND, every mux, every comparator, the entirety of Module 3 — none of it
      builds gates. It works out what the answer should be for each input combination and stores the answers.</p>`,
    },
    {
      kind: "viz",
      viz: "lutExplorer",
      config: {},
      title: "Sixteen bits is the entire configuration",
      caption:
        "Pick a function and watch its INIT value appear, or click individual rows to flip output bits and invent your own. Nothing about the function exists anywhere else on the chip — change these sixteen bits and the logic is a different circuit.",
    },
    {
      kind: "callout",
      tone: "note",
      label: "Why 6 inputs, and why it matters to you",
      html: `<p>A 6-input LUT costs 64 configuration bits. Seven inputs would cost 128, and the extra capability
      isn't worth the area — most logic naturally decomposes into small chunks. So functions of more than six
      inputs are split across several LUTs in series, and <em>that series is a delay</em>. A deeply nested
      combinational expression becomes a chain of LUTs, each adding propagation time. This is why "just write the
      whole thing as one expression" and "pipeline it" have different timing, and it is the physical reason behind
      Module 10.</p>`,
    },
    { kind: "heading", level: 2, text: "1.3 — Slices, CLBs, and what surrounds a LUT" },
    {
      kind: "prose",
      html: `<p>LUTs do not sit alone. A few LUTs plus flip-flops and some dedicated extras form a
      <strong>slice</strong>; a couple of slices form a <strong>CLB</strong> (configurable logic block); the die is
      mostly a grid of CLBs.</p>
      <p>The flip-flop next to each LUT is the reason registering a result is nearly free. It is already there,
      wired to the LUT output, and not using it does not save you anything. That is worth internalising: in
      software an extra variable costs memory, but here an extra pipeline register frequently costs
      <em>nothing at all</em> and buys you clock frequency.</p>`,
    },
    { kind: "heading", level: 2, text: "1.4 — The hard blocks" },
    {
      kind: "prose",
      html: `<p>Some things are too common and too inefficient in LUTs to leave to the fabric, so they are built as
      dedicated silicon scattered through the array:</p>
      <ul>
        <li><strong>Carry chains.</strong> A dedicated fast path between adjacent slices, specifically for
        addition. This is why an adder is fast and why your LUT-built full adder in the coursework, while perfectly
        correct, is not how a real adder is implemented.</li>
        <li><strong>Block RAM.</strong> Columns of dedicated memory, typically 36 kbit each, dual-ported, with
        registered outputs. Module 7's rules come from this being a real, fixed, physical thing.</li>
        <li><strong>DSP blocks.</strong> Hard multiply-accumulate units. Module 10's MAC and Module 11's filter taps
        map onto these, which is why a multiply is cheap and a divide is not — there is silicon for one and not the
        other.</li>
      </ul>
      <p>Hard blocks are enormously more efficient than the equivalent in fabric, and there are a fixed number of
      them. Running out of DSP blocks while LUTs sit idle is a completely normal way for a design not to fit.</p>`,
    },
    { kind: "heading", level: 2, text: "1.5 — Clock regions and I/O banks" },
    {
      kind: "prose",
      html: `<p>Two more physical facts that leak into your RTL whether you like it or not.</p>
      <p>A clock has to reach thousands of flip-flops at very nearly the same instant, which needs a dedicated
      distribution network rather than ordinary routing. The die is divided into <strong>clock regions</strong>,
      each with a limited number of these networks. A design using more distinct clocks than a region can
      distribute will not place — not slowly, not badly, but at all.</p>
      <p>Pins are grouped into <strong>I/O banks</strong>, and every pin in a bank shares one supply voltage. You
      cannot have 1.8 V and 3.3 V signalling on the same bank. This is a constraint that shapes board layout, and
      it is the sort of thing that turns up late and expensively if nobody thought about it early.</p>`,
    },
    {
      kind: "viz",
      viz: "fpgaFabric",
      config: {},
      title: "What is actually on the die",
      caption:
        "Hover or tap each part. Not to scale and not a specific device, but the arrangement is real: logic in bulk, memory and multipliers in columns, pins in banks around the edge, clock regions cutting across everything.",
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "Try this yourself",
      html: `<p>Open one of your working designs in Vivado and run synthesis, then look at the utilisation report.
      Count the LUTs and flip-flops. Then change something — widen a bus, add a pipeline stage — and look again.
      The course cannot run that flow for you, but the numbers are the most direct evidence there is that
      everything above is true rather than a story.</p>`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — A look-up table, in VHDL" },
    {
      kind: "prose",
      html: `<p>This is not a <em>model</em> of a LUT. It is a LUT: a 16-bit constant indexed by four inputs. The
      testbench checks all sixteen combinations against the function the INIT value claims to implement.</p>`,
    },
    { kind: "code", file: "modules/01-fpga-architecture/examples/ex1_lut4.vhd" },
    { kind: "code", file: "modules/01-fpga-architecture/examples/ex1_lut4_tb.vhd" },
    { kind: "run", exercise: "ex1_lut4", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "The strange part",
      html: `<p>Synthesise <code>o &lt;= (a and b) or (c xor d);</code> and synthesise this LUT with
      <code>INIT = 0x8FF8</code>, and you get <strong>the same thing</strong> — one LUT, identically configured.
      The first is what you would write; the second is what it becomes. Seeing that they are the same object is
      the point of the whole module.</p>`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — a full adder with no logic in it" },
    {
      kind: "prose",
      html: `<p>Build a one-bit full adder out of two look-up tables. There is no logic to write — only two
      sixteen-bit truth tables to work out.</p>`,
    },
    { kind: "heading", level: 3, text: "Spec" },
    {
      kind: "prose",
      html: `<p>Both LUTs see <code>a</code> on <code>i(0)</code>, <code>b</code> on <code>i(1)</code> and
      <code>cin</code> on <code>i(2)</code>; <code>i(3)</code> is unused. Fill in two constants:</p>
      <ol>
        <li><code>SUM_INIT</code> — the truth table of <code>a XOR b XOR cin</code></li>
        <li><code>COUT_INIT</code> — the truth table of <code>majority(a, b, cin)</code></li>
      </ol>
      <p>Bit N of the value is the output when the inputs, read as the binary number
      <code>i(3)i(2)i(1)i(0)</code>, equal N. Because <code>i(3)</code> is ignored, bits 8–15 repeat bits 0–7 —
      so both answers have the same top and bottom byte, which is a useful check that you have not gone wrong.</p>`,
    },
    {
      kind: "callout",
      tone: "note",
      label: "This is not how a real adder is built",
      html: `<p>and knowing why is worth more than the exercise itself. A real adder uses the dedicated
      <strong>carry chain</strong> from §1.4, because routing a carry through general-purpose LUTs and
      interconnect is far slower than the fast path built into the silicon for exactly this. Your version is
      correct, teaches the mechanism, and would be several times slower on a real device.</p>`,
    },
    {
      kind: "fileRef",
      label: "Files for this exercise",
      files: [
        {
          path: "modules/01-fpga-architecture/coursework/coursework_skeleton.vhd",
          note: "Skeleton to edit",
        },
        {
          path: "modules/01-fpga-architecture/coursework/coursework_tb.vhd",
          note: "Self-checking testbench — don't edit",
        },
        {
          path: "modules/01-fpga-architecture/examples/ex1_lut4.vhd",
          note: "Referenced by the coursework — don't edit",
        },
      ],
    },
    {
      kind: "code",
      file: "modules/01-fpga-architecture/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the two constants, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m01", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "not_running", label: "I can explain why an FPGA is not executing my VHDL, and what it is doing instead" },
        { id: "lut", label: "I can describe a LUT as a memory, and say what its inputs and contents are" },
        { id: "depth", label: "I understand why a function of many inputs becomes a chain of LUTs, and why that is a delay" },
        { id: "hard", label: "I can name what block RAM, DSP blocks and carry chains are for, and why they exist as hard silicon" },
        { id: "regions", label: "I can explain what a clock region and an I/O bank constrain" },
        { id: "adder", label: "My two INIT values make eight input combinations add correctly" },
      ],
    },
    {
      kind: "solution",
      html: `<p><code>0x9696</code> and <code>0xE8E8</code>. Note the repeated bytes — the signature of a 3-input
      function sitting in a 4-input table.</p>`,
      files: ["modules/01-fpga-architecture/solutions/coursework_solution.vhd"],
    },
    {
      kind: "callout",
      tone: "note",
      label: "Where this goes next",
      html: `<p>Knowing what the silicon <em>is</em> makes the build flow legible: synthesis decides which LUTs,
      block RAMs and DSP blocks your design needs; implementation decides <em>which physical ones</em> and how to
      route between them; and timing analysis asks whether the signals arrive in time given where they ended up.
      That is the next module.</p>`,
    },
  ],

  quiz: [
    {
      q: "What is actually stored in a LUT?",
      options: [
        "A short sequence of instructions describing the logic function to evaluate",
        "The truth table of the function: one output bit per input combination",
        "A netlist of gates, which the device builds out of transistors at power-up",
        "The VHDL source for that function, compiled into a compact binary form",
      ],
      correct: 1,
    },
    {
      q: "Why does a function of more than six inputs cost you timing, not just area?",
      options: [
        "Wider functions need more configuration memory, which takes longer to load",
        "The synthesiser stops optimising above six inputs and emits the expression as written",
        "It is split across several LUTs in series, and that series is propagation delay",
        "It does not cost timing; LUT depth affects area alone on modern parts",
      ],
      correct: 2,
    },
    {
      q: "Why is registering a result usually close to free on an FPGA?",
      options: [
        "Flip-flops are synthesised from spare LUTs, which most designs have plenty of",
        "A flip-flop already sits beside each LUT, wired to it; not using it saves nothing",
        "Registers are packed into block RAM, which is separate from the logic budget",
        "It is not free: each register consumes a slice that logic could otherwise use",
      ],
      correct: 1,
    },
    {
      q: "Why are block RAM and DSP blocks hard silicon rather than built from fabric?",
      options: [
        "They require supply voltages the general fabric cannot provide",
        "They are common enough, and wasteful enough in LUTs, to deserve dedicated circuits",
        "Their behaviour cannot be described in synthesisable VHDL, so it is fixed in advance",
        "Vendor licensing requires memory and arithmetic to sit outside the programmable fabric",
      ],
      correct: 1,
    },
    {
      q: "What does an I/O bank constrain?",
      options: [
        "The maximum toggle rate available to the pins grouped within it",
        "How many distinct clocks may be brought into the device from outside",
        "The number of differential pairs that can be formed from its pins",
        "Its supply voltage is shared, so one bank cannot mix 1.8 V and 3.3 V signalling",
      ],
      correct: 3,
    },
    {
      q: "Your coursework builds a full adder from two LUTs. Why is that not how a real adder is implemented?",
      options: [
        "It is exactly how they are implemented; the coursework mirrors real silicon",
        "Two LUTs and their routing will not fit inside a single slice on most parts",
        "A real adder uses the dedicated carry chain, which is far faster than routing",
        "The truth tables grow too large to store once the adder is more than a few bits",
      ],
      correct: 2,
    },
  ],
};

export default M01;
