/* ============================================================
   Module 3 — Entities, Architectures & Combinational Logic

   First module migrated to the block schema. Note what changed from the
   v1 version of this content:

   * Code listings that have a real file on disk now reference it by
     path instead of carrying a pasted copy. There is one source.
   * The coursework checklist declares its items as data, so completion
     is derived from this array rather than a hardcoded list elsewhere.
   * Callouts, file references and run buttons are typed blocks, not
     hand-written markup that has to be parsed back out of the DOM.

   Prose stays as HTML because prose is genuinely just prose.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M03: ModuleInput = {
  id: "m03",
  index: 3,
  group: "FOUNDATIONS",
  title: "Entities, Architectures & Combinational Logic",
  tagline:
    "The two building blocks every VHDL design is made of — plus your first real coursework.",

  /* ---------------------------------------------------------- THEORY */
  theory: [
    {
      kind: "callout",
      tone: "foundation",
      label: "New to hardware description languages? Start here",
      html: `If you've written software before but never VHDL, the single most important thing to unlearn is
        that code runs top-to-bottom. VHDL doesn't describe a sequence of instructions a processor executes one
        at a time — it describes a piece of <strong>physical circuitry</strong> that all exists and operates
        <strong>at the same time</strong>, permanently, the instant power is applied. When you write
        <code>y &lt;= a and b;</code>, you're not telling a machine to "compute this now" — you're describing an
        AND gate that is physically wired up and will continuously, forever, output the AND of whatever's on its
        two input wires. There's no "before" or "after" between two such statements unless you explicitly build
        that ordering out of registers (Module 4). Keep that image — real wires, real gates, all active
        simultaneously — in mind through everything below.`,
    },
    { kind: "heading", level: 2, text: "3.1 — Two halves of every design unit" },
    {
      kind: "prose",
      html: `<p>Every piece of VHDL you write splits into two parts. The <strong>entity</strong> is the black-box
        interface — what pins go in, what pins come out, nothing about behaviour. The <strong>architecture</strong>
        is the implementation bound to that entity — what actually happens electrically. You'll recognise this
        immediately from Vivado: it's the same split you see between a block's symbol in the schematic view and
        its RTL underneath.</p>`,
    },
    {
      kind: "code",
      file: "modules/03-combinational-logic/examples/ex1_and_gate.vhd",
      lang: "vhdl",
    },
    {
      kind: "viz",
      viz: "gate",
      config: { op: "and" },
      title: "Interactive — an AND gate is always on",
      caption:
        "Toggle a and b. The output doesn't wait to be 'called' — it follows its inputs continuously, the way real wired-up silicon does. That's what a concurrent signal assignment describes.",
    },
    {
      kind: "prose",
      html: `<p>Note the <code>library ieee; use ieee.std_logic_1164.all;</code> pair at the top — almost every
        file you write will start with this. It brings in <code>std_logic</code>, the 9-value logic type
        ('0','1','Z','X','U'...) that VHDL uses instead of a plain bit, which matters once you start simulating
        undriven or contended signals.</p>`,
    },
    {
      kind: "callout",
      tone: "foundation",
      label: "Why 9 values, not just 0 and 1?",
      html: `A plain <code>bit</code> type (also built into VHDL) only has '0' and '1' — fine for abstract logic,
        but real wires can be in other states too: <code>'Z'</code> (high-impedance — disconnected, as with a
        tristate bus), <code>'U'</code> (uninitialized — a simulator's honest "nothing has driven this yet"),
        <code>'X'</code> (unknown/contended — two things fighting to drive the same wire to different values),
        plus a few weaker "signal strength" variants you'll rarely touch directly. Seeing <code>'U'</code> or
        <code>'X'</code> in a waveform during simulation isn't decoration — it's the simulator telling you
        something concrete is wrong or not yet set up, and it's worth treating as seriously as an actual error.`,
    },
    { kind: "heading", level: 2, text: "3.2 — Port modes" },
    {
      kind: "prose",
      html: `<p>Ports are declared with a direction: <code>in</code>, <code>out</code>, or <code>inout</code>.
        Unlike a plain software function signature, direction is enforced by the simulator and synthesis tool —
        you cannot read an <code>out</code> port back inside the architecture in VHDL-93/2002 (VHDL-2008 relaxes
        this with <code>out</code> ports being readable, which is one of several reasons we're targeting
        2008).</p>`,
    },
    {
      kind: "callout",
      tone: "note",
      label: "Vivado connection",
      html: `When you create a Vivado project and add this file as a design source, the entity's ports are exactly
        what shows up as pins on the block symbol in the Schematic view, and what you'd map to a package pin in
        the constraints file (.xdc) if this were going to real hardware.`,
    },
    { kind: "heading", level: 2, text: "3.3 — Concurrent statements: order doesn't matter" },
    {
      kind: "prose",
      html: `<p>The line <code>y &lt;= a and b;</code> is a <strong>concurrent signal assignment</strong>. This is
        the single biggest mental shift from software: statements inside an architecture (outside a process) all
        execute <strong>simultaneously and continuously</strong>, not top-to-bottom. If you wrote two such
        statements, both would be "always on" hardware, re-evaluating any time an input changes — there's no
        sequencing between them. Sequencing only exists inside a <code>process</code>, which we'll get to in
        Module 4.</p>`,
    },
    { kind: "heading", level: 2, text: "3.4 — Behavioural style: process + case" },
    {
      kind: "prose",
      html: `<p>For anything beyond a one-line boolean expression, you'll usually reach for a <code>process</code>
        with a <code>case</code> statement instead of a long chain of <code>when...else</code>. Here's a 4-to-1
        multiplexer:</p>`,
    },
    {
      kind: "code",
      file: "modules/03-combinational-logic/examples/ex2_mux4to1.vhd",
      lang: "vhdl",
    },
    {
      kind: "viz",
      viz: "mux4",
      config: {},
      title: "Interactive — 4-to-1 multiplexer",
      caption:
        "Move sel and watch which input gets routed through. All four inputs are permanently wired in and present at once; sel only decides which one reaches the output.",
    },
    {
      kind: "callout",
      tone: "warn",
      label: "Common trap",
      html: `The process <strong>sensitivity list</strong> — <code>(sel, d0, d1, d2, d3)</code> — must list every
        signal read inside the process. Miss one and your RTL simulation can disagree with what actually gets
        synthesized (a classic source of "works in sim, wrong on hardware" bugs). VHDL-2008's
        <code>process(all)</code> avoids this by auto-inferring the list — worth using once you're comfortable,
        but write it out by hand for now so the habit sticks.`,
    },
    { kind: "heading", level: 2, text: "3.5 — The dataflow alternative" },
    {
      kind: "prose",
      html: `<p>The same multiplexer can be written without a process at all, as a single concurrent conditional
        assignment. Neither style is more "correct" — they synthesize to the same logic. Process+case tends to
        read better as the number of cases grows; <code>when...else</code> is tighter for two or three.</p>`,
    },
    {
      kind: "code",
      name: "mux4to1_altstyle.vhd",
      lang: "vhdl",
      source: `y <= d0 when sel = "00" else
     d1 when sel = "01" else
     d2 when sel = "10" else
     d3;`,
      caption: "Dataflow style — the architecture body, with the entity unchanged.",
    },
  ],

  /* -------------------------------------------------------- EXAMPLES */
  examples: [
    { kind: "heading", level: 2, text: "Example 1 — 2-input AND gate (dataflow)" },
    {
      kind: "prose",
      html: `<p>The simplest possible design unit: one entity, one concurrent assignment. Worth typing out by hand
        once even though it's trivial — it's the template every other file you write will follow.</p>`,
    },
    {
      kind: "code",
      file: "modules/03-combinational-logic/examples/ex1_and_gate.vhd",
      lang: "vhdl",
    },
    { kind: "heading", level: 2, text: "Example 2 — 4-to-1 multiplexer (behavioural)" },
    {
      kind: "prose",
      html: `<p>Same idea as the theory section, given here as its own runnable file with a matching testbench so
        you can see the full simulate loop end-to-end before you're asked to write one yourself.</p>`,
    },
    {
      kind: "code",
      file: "modules/03-combinational-logic/examples/ex2_mux4to1.vhd",
      lang: "vhdl",
    },
    {
      kind: "code",
      file: "modules/03-combinational-logic/examples/ex2_mux4to1_tb.vhd",
      lang: "vhdl",
      caption: "The self-checking testbench — read it, don't edit it.",
    },
    { kind: "run", exercise: "ex2_mux4to1", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "stretch",
      label: "Stretch — try this yourself",
      html: `Rewrite <code>ex2_mux4to1.vhd</code> using the <code>when...else</code> dataflow style from the
        theory tab instead of process+case, and re-run the same testbench against it unmodified — it should pass
        identically, since the testbench only cares about the entity's ports, not how the architecture is written
        inside. A good early exercise in separating "what a design does" (interface, behaviour) from "how it's
        written" (style).`,
    },
  ],

  /* ------------------------------------------------------ COURSEWORK */
  coursework: [
    { kind: "heading", level: 2, text: "Coursework — Structural 4-bit Ripple-Carry Adder" },
    {
      kind: "prose",
      html: `<p><strong>Target time: ~30 minutes.</strong> This exercise checks entity/architecture fundamentals,
        component instantiation (structural style — your third architecture style after dataflow and behavioural),
        and reading a self-checking testbench.</p>`,
    },
    { kind: "heading", level: 3, text: "Spec" },
    {
      kind: "prose",
      html: `<ol>
        <li>Write a <code>half_adder</code> entity/architecture: inputs <code>a, b</code>; outputs
          <code>sum, carry</code>.</li>
        <li>Write a <code>full_adder</code> entity/architecture: inputs <code>a, b, cin</code>; outputs
          <code>sum, cout</code> — built by <strong>structurally instantiating two half_adders and an OR
          gate</strong>, not by writing <code>sum &lt;= a xor b xor cin</code> directly. The point of this
          exercise is component instantiation and port mapping, not the boolean algebra.</li>
        <li>Write a <code>ripple_adder4</code> entity/architecture: inputs
          <code>a, b : std_logic_vector(3 downto 0)</code>, <code>cin : std_logic</code>; outputs
          <code>sum : std_logic_vector(3 downto 0)</code>, <code>cout : std_logic</code> — built by instantiating
          four <code>full_adder</code>s in a chain, carry rippling from bit 0 to bit 3.</li>
      </ol>`,
    },
    {
      kind: "fileRef",
      label: "Files for this exercise",
      files: [
        {
          path: "modules/03-combinational-logic/coursework/coursework_skeleton.vhd",
          note: "Skeleton to edit",
        },
        {
          path: "modules/03-combinational-logic/coursework/coursework_tb.vhd",
          note: "Self-checking testbench — don't edit",
        },
      ],
    },
    {
      kind: "code",
      file: "modules/03-combinational-logic/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m03", label: "Simulate your coursework attempt" },
    {
      kind: "callout",
      tone: "note",
      label: "How grading works",
      html: `The testbench sweeps every combination of a 2-bit-representative test set plus edge cases
        (0000+0000, 1111+1111, carry propagation through all 4 bits) and asserts your <code>sum</code>/
        <code>cout</code> against the expected integer addition. It reports <code>PASS</code> or <code>FAIL</code>
        per vector and a final summary line.`,
    },
    {
      kind: "checklist",
      items: [
        { id: "half_adder", label: "half_adder compiles and passes its own truth table by inspection" },
        { id: "full_adder", label: "full_adder built structurally from 2× half_adder + OR gate" },
        { id: "ripple", label: "ripple_adder4 chains 4× full_adder with correct carry wiring" },
        { id: "testbench", label: "coursework_tb.vhd runs clean — all vectors report PASS" },
      ],
    },
    {
      kind: "solution",
      files: ["modules/03-combinational-logic/solutions/coursework_solution.vhd"],
      html: `<p>Try the exercise yourself first — this is here for after, or if you get stuck.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "Stretch goal — optional",
      html: `Once your ripple_adder4 passes, try building an 8-bit version by extending the pattern — either by
        hand (8 full_adder instantiations) or, if you want a preview of Module 11's technique, with a
        <code>for...generate</code> loop instead. Compare resource usage conceptually: a ripple-carry adder's
        worst-case delay grows with every extra bit (each stage waits on the previous stage's carry) — a real
        limitation worth knowing about before you assume "just add more bits" is always free.`,
    },
  ],

  /* ------------------------------------------------------------ QUIZ */
  quiz: [
    {
      q: "In VHDL, an entity declaration defines:",
      options: [
        "The internal behaviour of a module: the logic that makes it do its job",
        "The external interface of a module — its ports — and no behaviour at all",
        "The stimulus sequence a testbench will apply to the design under test",
        "A clock constraint that Vivado's timing engine reads during implementation",
      ],
      correct: 1,
      explain:
        "The entity is purely the interface. Behaviour lives in the architecture bound to it — and one entity can have several architectures.",
    },
    {
      q: "Two concurrent signal assignments written one after another in an architecture (outside any process) execute:",
      options: [
        "Top to bottom, in the order written, exactly as software statements would",
        "In an order the simulator picks, which may differ between tools and runs",
        "Simultaneously and continuously, with no top-to-bottom order between them",
        "Once each at time zero, and then never again unless a process re-triggers them",
      ],
      correct: 2,
      explain:
        "They describe permanently-wired hardware. Both re-evaluate whenever any input changes; textual order carries no meaning.",
    },
    {
      q: "Why must a process's sensitivity list include every signal it reads?",
      options: [
        "It is a style convention that linting tools enforce but simulators ignore",
        "Omitting one can make the simulation disagree with the synthesised hardware",
        "Vivado refuses to elaborate a design whose sensitivity lists are incomplete",
        "It matters only in testbenches, where processes have no clock to wake them",
      ],
      correct: 1,
      explain:
        "Synthesis infers the real sensitivity from the logic; simulation obeys the list you wrote. Disagreement between them is the classic 'works in sim, wrong on hardware' bug.",
    },
    {
      q: "std_logic_vector is best described as:",
      options: [
        "A numeric type supporting addition and subtraction directly, like an integer",
        "An array of std_logic bits — a bus — carrying no numeric meaning of its own",
        "A keyword for declaring a clock signal and its associated timing behaviour",
        "A type valid on output ports only, with std_logic required for every input",
      ],
      correct: 1,
      explain:
        "It carries no numeric meaning on its own — that's why you cast to signed/unsigned from numeric_std before doing arithmetic.",
    },
    {
      q: "In VHDL-2008, what changes about 'out' ports compared to VHDL-93/2002?",
      options: [
        "They no longer require a type, which is inferred from whatever drives them",
        "They become bidirectional automatically when read anywhere in the architecture",
        "Nothing at all: the port modes are identical across every VHDL standard",
        "They can be read back inside the architecture, which VHDL-93 did not allow",
      ],
      correct: 3,
      explain:
        "This removes the old ritual of shadowing every output with an internal signal just so you could read it.",
    },
    {
      q: "(Stretch) Why is 'wait for 10 ns;' never used in synthesizable RTL, only in testbenches?",
      options: [
        "It is permitted in RTL but considered poor style by most coding standards",
        "It fails to compile in any file that also contains a clocked process",
        "Hardware has no notion of absolute delay — only edges — so it has no circuit",
        "It is a testbench-only keyword that the synthesisable subset does not define",
      ],
      correct: 2,
      explain:
        "A synthesis tool has no way to build 'wait 10 nanoseconds' out of gates. Timing in real hardware comes from clock edges and the constraints you give the timing engine.",
    },
  ],
};

export default M03;
