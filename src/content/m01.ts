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
    {
      kind: "callout",
      tone: "foundation",
      label: "If this is the first VHDL you have read",
      html: `<p>It probably is, and the file below uses fifteen pieces of notation nobody has
      explained yet. The two walkthroughs that follow read the design and then its testbench
      aloud, a few lines at a time. Step through both once before reading the listings — after
      that, the <strong>VHDL syntax</strong> tab in the sidebar has every construct with an
      example, each marked with the module where it first turns up.</p>
      <p>You do not need to be able to <em>write</em> any of this yet. Module 3 starts teaching
      that from nothing. Here the aim is only that the file stops looking like noise.</p>`,
    },
    {
      kind: "viz",
      viz: "codeAnatomy",
      title: "GUIDED READING — THE DESIGN FILE",
      caption: "This is the real file, the same copy the listing below shows and the RUN button compiles. Use NEXT to move through it.",
      config: {
        file: "modules/01-fpga-architecture/examples/ex1_lut4.vhd",
        regions: [
          { from: 1, to: 3, expect: "library ieee;",
            title: "Borrowing the vocabulary",
            body: "VHDL on its own barely knows what a wire is. These three lines bring in the standard definitions: <code>std_logic_1164</code> supplies the wire type <code>std_logic</code>, and <code>numeric_std</code> supplies arithmetic on groups of wires. Nearly every file in this course opens with exactly these lines, and you can treat them as a fixed header.",
            readAs: "use the standard wire types, and the standard arithmetic" },
          { from: 5, to: 22, expect: "-- A 4-input look-up table",
            title: "Comments",
            body: "Anything after <code>--</code> is ignored to the end of the line. There is no block comment in the older standards, so a long explanation is simply many <code>--</code> lines. In this course the comments carry real content — they are part of the lesson, not decoration." },
          { from: 24, to: 34, expect: "entity lut4 is",
            title: "The entity — the outside of the box",
            body: "An <code>entity</code> names a block and lists what goes in and out of it. It is the symbol you would draw on a schematic: a rectangle called <code>lut4</code> with pins. Nothing in it says what the block <em>does</em>.",
            readAs: "there is a component called lut4, and here is its pinout" },
          { from: 25, to: 29, expect: "generic (",
            title: "A generic — a setting fixed when the block is built",
            body: "<code>INIT</code> is not a wire. It is a parameter chosen each time the block is used and frozen from then on, like the value printed on a resistor. <code>natural</code> means a whole number that cannot be negative, and <code>:= 0</code> is the value used if nobody supplies one.",
            readAs: "INIT is a non-negative number, zero unless told otherwise" },
          { from: 30, to: 33, expect: "port (",
            title: "The ports — the actual pins",
            body: "<code>i</code> is an input and <code>o</code> an output. <code>std_logic</code> is one wire. <code>std_logic_vector(3 downto 0)</code> is four wires bundled together and numbered 3, 2, 1, 0 — <code>downto</code> puts the highest number on the left, the way you write a binary number.",
            readAs: "four wires in, called i(3) down to i(0); one wire out, called o" },
          { from: 36, to: 42, expect: "architecture rtl of lut4 is",
            title: "The architecture — the inside of the box",
            body: "The <code>architecture</code> is what the block does. <code>rtl</code> is just a name for it. Declarations go between <code>is</code> and <code>begin</code>; the hardware itself goes between <code>begin</code> and <code>end</code>. Everything in that second part exists <em>all at once</em> — it is a description of a circuit, not a list of steps.",
            readAs: "here is what is inside lut4" },
          { from: 37, to: 37, expect: "constant TABLE",
            title: "A constant, and a conversion",
            body: "<code>TABLE</code> is sixteen bits that never change. <code>unsigned(15 downto 0)</code> is sixteen wires treated as a number, and <code>to_unsigned(INIT, 16)</code> turns the plain number <code>INIT</code> into that sixteen-bit pattern. Note <code>:=</code> — it gives a value at the moment of declaration." },
          { from: 41, to: 41, expect: "o <= TABLE(",
            title: "The whole design, in one line",
            body: "<code>&lt;=</code> does not mean less-than-or-equal here. It means <em>is driven by</em>: a permanent connection, not a one-off assignment. Reading from the inside out — treat the four input wires as a number (<code>unsigned(i)</code>), turn that into a plain index (<code>to_integer</code>), and use it to pick one bit out of <code>TABLE</code>.",
            readAs: "the output wire carries whichever bit of TABLE the inputs are pointing at" },
        ],
      },
    },
    {
      kind: "viz",
      viz: "codeAnatomy",
      title: "GUIDED READING — THE TESTBENCH",
      caption: "A testbench is also VHDL, but none of it becomes hardware. It exists to drive the design and check what comes back — which is why it is allowed to do things a circuit cannot, like wait.",
      config: {
        file: "modules/01-fpga-architecture/examples/ex1_lut4_tb.vhd",
        regions: [
          { from: 13, to: 14, expect: "entity lut4_tb is",
            title: "An entity with no pins",
            body: "A testbench is the whole world as far as the simulator is concerned, so nothing connects to it from outside. An empty entity is the standard way to say so, and it is how you recognise a testbench at a glance." },
          { from: 18, to: 23, expect: "constant INIT_VAL",
            title: "Internal wires",
            body: "A <code>signal</code> is a wire inside this file. <code>i</code> and <code>o</code> will be connected to the design. <code>:= (others =&gt; '0')</code> is the starting value, and <code>others</code> means every bit not mentioned — here, all four — so the wires begin at zero rather than at unknown.",
            readAs: "four wires called i, starting at 0000; one wire called o" },
          { from: 25, to: 27, expect: "type int_array",
            title: "The answers, written down first",
            body: "Sixteen expected outputs, one per input combination. A new <code>type</code> has to be declared before anything can have it — VHDL has no anonymous arrays — so the first line defines what a list of integers is, and the next two make one. This table is the specification; the rest of the file checks the design against it." },
          { from: 29, to: 31, expect: "dut: entity work.lut4",
            title: "Placing the design on the bench",
            body: "This puts one copy of <code>lut4</code> into the testbench. <code>dut</code> is a label (device under test). <code>generic map</code> sets its <code>INIT</code>, and <code>port map</code> wires it up — in <code>i =&gt; i</code> the left side is the design's pin and the right side is the testbench's wire. <code>work</code> is simply the library your own files compile into.",
            readAs: "build a lut4 called dut, with this INIT, wired to these signals" },
          { from: 33, to: 36, expect: "stim: process",
            title: "A process — the one place steps run in order",
            body: "Inside a <code>process</code>, statements do execute top to bottom. A <code>variable</code> belongs to this process alone and changes the instant it is assigned, unlike a signal. <code>boolean</code> is true or false — a separate type from the wire values <code>'1'</code> and <code>'0'</code>." },
          { from: 37, to: 39, expect: "for idx in 0 to 15 loop",
            title: "Apply an input, then wait",
            body: "For each of the sixteen values, convert the loop counter to four bits and drive it onto <code>i</code>. Then <code>wait for 10 ns</code> lets simulated time pass so the design can respond. Without the wait, the check below would read the output before it had changed — the commonest testbench mistake there is.",
            readAs: "try every input from 0 to 15, giving the circuit 10 ns each time" },
          { from: 41, to: 47, expect: "if o = '1' then",
            title: "Compare, and complain",
            body: "<code>=</code> compares and <code>/=</code> means not-equal. <code>report</code> prints a message; <code>&amp;</code> joins pieces of text; <code>integer'image(n)</code> turns a number into text so it can be joined. <code>severity error</code> marks the line as a failure without stopping the run, so one bad case does not hide the rest." },
          { from: 57, to: 66, expect: "wait for 10 ns;",
            title: "The verdict, and stopping",
            body: "The app reads these <code>report</code> lines to decide PASS or FAIL — that is the whole grading mechanism. <code>std.env.stop</code> ends the simulation, and the bare <code>wait;</code> after it parks the process for ever, so that it cannot loop back to the top and run the test a second time." },
        ],
      },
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
        "A netlist of gates, which the device builds out of transistors at power-up",
        "The VHDL source for that function, compiled into a compact binary form",
        "A short sequence of instructions describing the logic function to evaluate",
        "The truth table of the function: one output bit per input combination",
      ],
      correct: 3,
      explain:
        "A k-input LUT is a tiny memory of 2^k bits, and configuration writes the function's truth table into it; the inputs act as the address that selects one bit. Nothing is executed or compiled at run time, so it is neither a stored program nor a copy of your source, and no gates are assembled at power-up: the same LUT becomes an AND or an XOR purely by what is written into it.",
    },
    {
      q: "Why does a function of more than six inputs cost you timing, not just area?",
      options: [
        "It does not cost timing; LUT depth affects area alone on modern parts",
        "The synthesiser stops optimising above six inputs and emits the expression as written",
        "It is split across several LUTs in series, and that series is propagation delay",
        "Wider functions need more configuration memory, which takes longer to load",
      ],
      correct: 2,
      explain:
        "A six-input LUT can hold any function of up to six inputs in one lookup, but a seventh input forces the synthesiser to split the function across several LUTs, with some feeding others. Each extra level adds a LUT delay plus the routing between LUTs, so logic depth turns directly into propagation delay on the path. It is not only an area cost, and the synthesiser keeps optimising above six inputs; it simply cannot fit the function in one level.",
    },
    {
      q: "Why is registering a result usually close to free on an FPGA?",
      options: [
        "Registers are packed into block RAM, which is separate from the logic budget",
        "Flip-flops are synthesised from spare LUTs, which most designs have plenty of",
        "A flip-flop already sits beside each LUT, wired to it; not using it saves nothing",
        "It is not free: each register consumes a slice that logic could otherwise use",
      ],
      correct: 2,
      explain:
        "Each LUT in a slice has a flip-flop right next to it on a short dedicated connection, and that flip-flop is there whether you use it or not. Registering a LUT's output therefore costs no extra LUTs and very little routing. Flip-flops are not built from spare LUTs, nor do they live in block RAM; they are their own resource, and modern parts provide more of them than LUTs.",
    },
    {
      q: "Why are block RAM and DSP blocks hard silicon rather than built from fabric?",
      options: [
        "They are common enough, and wasteful enough in LUTs, to deserve dedicated circuits",
        "They require supply voltages the general fabric cannot provide",
        "Vendor licensing requires memory and arithmetic to sit outside the programmable fabric",
        "Their behaviour cannot be described in synthesisable VHDL, so it is fixed in advance",
      ],
      correct: 0,
      explain:
        "Memories and multipliers turn up in almost every design, and building them from LUTs would waste a lot of fabric and run slowly. Vendors therefore put dedicated block RAM and DSP circuits on the die. Both are perfectly describable in synthesisable VHDL; the synthesiser infers the hard block from ordinary code, so being impossible to describe is not the reason.",
    },
    {
      q: "What does an I/O bank constrain?",
      options: [
        "Its supply voltage is shared, so one bank cannot mix 1.8 V and 3.3 V signalling",
        "How many distinct clocks may be brought into the device from outside",
        "The maximum toggle rate available to the pins grouped within it",
        "The number of differential pairs that can be formed from its pins",
      ],
      correct: 0,
      explain:
        "All the pins in a bank share one output supply (VCCO), and the output voltage of an I/O standard is set by that supply, so one bank cannot drive both 1.8 V and 3.3 V signalling. That is why pin planning starts with voltage: signals of different standards have to go in banks powered for them. Clock inputs, toggle rates and differential pairs are separate pin-level constraints, not what a bank fundamentally imposes.",
    },
    {
      q: "Your coursework builds a full adder from two LUTs. Why is that not how a real adder is implemented?",
      options: [
        "A real adder uses the dedicated carry chain, which is far faster than routing",
        "The truth tables grow too large to store once the adder is more than a few bits",
        "It is exactly how they are implemented; the coursework mirrors real silicon",
        "Two LUTs and their routing will not fit inside a single slice on most parts",
      ],
      correct: 0,
      explain:
        "The two-LUT adder is correct but slow, because the carry has to leave one LUT and travel through general routing to the next bit. Real devices have a dedicated carry chain (CARRY4 or CARRY8 on Xilinx) that ripples the carry between adjacent slices on hard-wired paths, much faster than the routing fabric, and synthesis maps `+` onto it automatically. The truth table does not grow with width, since each bit is still a small fixed function; it is the carry path that matters.",
    },
  ],
};

export default M01;
