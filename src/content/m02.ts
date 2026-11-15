/* ============================================================
   Module 2 — The Build Flow: Synthesis, Timing & Constraints

   Taught as concepts rather than run, deliberately. The app cannot
   synthesise anything and does not pretend to; what it can do is make
   the stages, the constraints and the arithmetic of slack legible, so
   that a real Vivado run stops being opaque.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M02: ModuleInput = {
  id: "m02",
  index: 2,
  group: "FPGA FUNDAMENTALS",
  title: "The Build Flow: Synthesis, Timing & Constraints",
  tagline:
    "What happens between your VHDL and a configured chip — and why the tool cannot check your timing until you tell it what a clock is.",

  theory: [
    { kind: "heading", level: 2, text: "2.1 — Four stages, four different questions" },
    {
      kind: "prose",
      html: `<p>Everything this course has run so far is <em>simulation</em>: does this compute the right value?
      The build flow asks a different question — will this fit, and will it be fast enough on a real device? — and
      it answers it in four stages, each deciding something the previous one deliberately left open.</p>`,
    },
    {
      kind: "viz",
      viz: "buildFlow",
      config: {},
      title: "Click each stage",
      caption:
        "Synthesis decides WHAT logic you need. Implementation decides WHERE it goes and how it is wired — which is where delay is actually determined. Only then are the timing numbers real.",
    },
    {
      kind: "callout",
      tone: "note",
      label: "Why post-synthesis timing estimates are not to be trusted",
      html: `<p>Synthesis knows what logic exists but not where it will sit, so it guesses routing delay. On a
      lightly-filled device those guesses are optimistic and on a congested one they are wildly optimistic. A design
      that "meets timing after synthesis" and fails after implementation has not regressed — it has simply been
      measured properly for the first time.</p>`,
    },
    { kind: "heading", level: 2, text: "2.2 — The tool knows nothing about your clock" },
    {
      kind: "prose",
      html: `<p>This is the single most surprising thing about the flow. Your VHDL says <code>rising_edge(clk)</code>
      hundreds of times, and the tool still does not know how fast <code>clk</code> runs. Nothing in the language
      expresses a frequency.</p>
      <p>You tell it in a <strong>constraints file</strong> — <code>.xdc</code> for Vivado:</p>`,
    },
    {
      kind: "code",
      name: "constraints.xdc",
      lang: "tcl",
      source: `# A 100 MHz clock on a pin. Without this line, timing analysis
# has nothing to analyse.
create_clock -period 10.000 -name sys_clk [get_ports clk]

# Which physical pin, and what I/O standard that bank uses.
set_property PACKAGE_PIN K17      [get_ports clk]
set_property IOSTANDARD  LVCMOS33 [get_ports clk]`,
      caption:
        "An unconstrained design does not fail timing. It reports nothing, which reads like success.",
    },
    {
      kind: "callout",
      tone: "warn",
      label: "An unconstrained design always passes",
      html: `<p>With no <code>create_clock</code>, static timing analysis has no paths to check, so it reports no
      violations. That is not the same as meeting timing — it is the same as not having looked. Plenty of designs
      have shipped on the strength of a clean report that was clean because it was empty.</p>`,
    },
    { kind: "heading", level: 2, text: "2.3 — Clocks on an FPGA" },
    {
      kind: "prose",
      html: `<p>A clock arrives on a pin from an external oscillator. From there it usually goes through an
      <strong>MMCM</strong> or <strong>PLL</strong> — a hard block that multiplies and divides it — and then onto a
      <strong>global clock buffer</strong> (BUFG), which drives the dedicated low-skew network described in
      Module 1.</p>
      <p>Clocks made by the MMCM are <em>derived</em>, and the tool knows their relationship to the source
      automatically. Clocks made any other way are not, and that distinction matters enormously.</p>`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "Never divide a clock in fabric",
      html: `<p>Writing <code>if rising_edge(clk) then slow_clk &lt;= not slow_clk;</code> produces a signal that
      toggles. It is not a clock: it does not travel on the clock network, it arrives at different flip-flops at
      noticeably different times, and every register it drives becomes a separate clock domain with all of Module 22's hazards.</p>
      <p>Use a <strong>clock enable</strong> instead — one clock everywhere, and a strobe that is high one cycle in
      N. Every flip-flop has an enable input already, so it costs nothing. This module's example and coursework are
      exactly that pattern, and it is worth noticing that the wrong version <em>simulates perfectly</em>.</p>`,
    },
    { kind: "heading", level: 2, text: "2.4 — Timing analysis is one subtraction" },
    {
      kind: "prose",
      html: `<p>Static timing analysis sounds forbidding and is arithmetic. For each path from one flip-flop to the
      next:</p>
      <ul>
        <li><strong>Arrival time</strong> — when the data actually shows up: clock-to-Q of the launching
        flip-flop, plus logic delay, plus routing delay.</li>
        <li><strong>Required time</strong> — when it must be there by: the clock period, minus the capturing
        flip-flop's setup time.</li>
        <li><strong>Slack</strong> = required − arrival.</li>
      </ul>
      <p>Positive slack is margin. Negative slack is what "failing timing" means. The tool does this for every path
      and reports the worst, which is the <strong>WNS</strong> (worst negative slack) you will see quoted.</p>`,
    },
    {
      kind: "viz",
      viz: "timingSlack",
      config: {},
      title: "Drag the sliders until it fails",
      caption:
        "Raise the logic delay or shorten the clock period and watch slack go negative. Notice there is no simulation here and no stimulus — timing analysis never runs your design, it only adds up delays.",
    },
    {
      kind: "callout",
      tone: "foundation",
      label: "This is why pipelining works",
      html: `<p>Module 10 will make the case that splitting a long combinational path with a register buys clock
      frequency. Here is the mechanism behind it, available to you now: fewer levels of logic between two
      flip-flops means a smaller arrival time, which means more slack, which means the period can be shortened
      until slack returns to zero. Pipelining does not make the work
      faster — it makes each <em>step</em> shorter, and the clock is limited by the longest step.</p>`,
    },
    { kind: "heading", level: 2, text: "2.5 — Hold time, and why it is a different kind of problem" },
    {
      kind: "prose",
      html: `<p>Setup asks whether data arrives <em>early enough</em>. <strong>Hold</strong> asks whether it stays
      stable <em>long enough after</em> the edge — whether the new value raced through and corrupted the capture.</p>
      <p>The asymmetry is worth knowing: setup violations are fixed by slowing the clock, and hold violations are
      not. Hold is independent of clock period, so a hold violation at 100 MHz is still there at 10 MHz. On modern
      FPGAs the tools fix hold automatically by inserting routing delay, and if you ever see one that they could
      not fix, the cause is almost always a clock domain crossing you have not told them about.</p>`,
    },
    { kind: "heading", level: 2, text: "2.6 — Constraining a clock domain crossing" },
    {
      kind: "prose",
      html: `<p>Moving a signal between two unrelated clock domains needs a two-flip-flop synchroniser — a pair of
      registers on the destination clock, which Module 22 builds and justifies properly. Take it on trust for the
      moment; what matters here is that the timing tool does not know any of it.</p>
      <p>What the tool sees is a path from a register on clock A to a register on clock B, with no defined
      relationship between the two clocks. It will either compute a meaningless requirement from their arbitrary
      alignment and report enormous negative slack, or — worse — try to <em>fix</em> it, and in doing so undermine
      the very structure that makes the synchroniser work.</p>`,
    },
    {
      kind: "code",
      name: "the constraints that go with Module 22's synchroniser",
      lang: "tcl",
      source: `# "These two clocks are unrelated. Do not analyse paths between
#  them, and do not try to fix what you find."
set_clock_groups -asynchronous \\
    -group [get_clocks sys_clk] -group [get_clocks rx_clk]

# For a data bus crossed with a handshake, bound the skew instead of
# ignoring it entirely: the bits must arrive within one destination
# period of each other, even though the paths are not synchronous.
set_max_delay -datapath_only 8.000 \\
    -from [get_cells cdc_src_reg*] -to [get_cells cdc_dst_reg*]`,
      caption:
        "ASYNC_REG on the synchroniser flip-flops is the third piece: it tells placement to put them adjacent, which maximises the time available for metastability to settle.",
    },
    {
      kind: "callout",
      tone: "warn",
      label: "A correct synchroniser plus no constraint is still a bug",
      html: `<p>This is the part that is genuinely hard to discover on your own. The RTL is right, the simulation is
      right, and the design can still fail on hardware because the tools were never told the two clocks are
      unrelated — so they optimised, retimed or reported across a boundary that exists only in your head.</p>
      <p>Module 22 covers the circuit. This is the other half, and neither is sufficient alone — which is why the
      two sit at opposite ends of the course and still have to be learned together.</p>`,
    },
    { kind: "heading", level: 2, text: "2.7 — Reading a utilisation report" },
    {
      kind: "prose",
      html: `<p>The other output of a build is what it cost. LUTs, flip-flops, block RAMs, DSP blocks — each with a
      count and a percentage of what the part has.</p>
      <p>The number that surprises people is that these run out <em>independently</em>. A filter that uses every
      DSP block on the device while leaving 90% of the LUTs idle does not fit, and the fix is not a bigger part but
      a different architecture — Module 32's resource sharing, trading cycles for multipliers. Utilisation is not a
      score. It is a map of which resource you have run out of first.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "Try this yourself",
      html: `<p>Take Module 11's generic FIR into Vivado, add a <code>create_clock</code> with a 10 ns period, and
      run synthesis and implementation. Look at the DSP count and the WNS. Then set the period to 4 ns and run it
      again. Somewhere between those two the design stops closing, and finding where — and seeing which path the
      report blames — is worth more than any amount of reading about it.</p>`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — A counter with a clock enable" },
    {
      kind: "prose",
      html: `<p>The right way to make something happen slowly. One clock, an enable that is high one cycle in four,
      and a counter that advances only on those cycles.</p>`,
    },
    { kind: "code", file: "modules/02-build-flow/examples/ex1_enabled_counter.vhd" },
    { kind: "run", exercise: "ex1_enabled_counter", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "The version you must not write",
      html: `<p><code>if rising_edge(slow_clk)</code>, where <code>slow_clk</code> was made by a toggling flip-flop,
      simulates <em>identically to this</em>. Every testbench passes. The difference appears only in the placed
      design, as clock skew, as a domain the tools were never told about, and as timing reports that describe a
      clock nobody declared. It is the same shape as Module 7's block-RAM inference and Module 1's LUT depth: a
      correctness question that simulation cannot see.</p>`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — generate the enable" },
    {
      kind: "prose",
      html: `<p>Produce a strobe that is high for exactly one clock in every <code>DIV</code>. Every real FPGA design
      contains one of these, usually several.</p>`,
    },
    { kind: "heading", level: 3, text: "Spec" },
    {
      kind: "prose",
      html: `<ol>
        <li><code>tick</code> defaults to <code>'0'</code> every cycle — it is a one-clock strobe, and leaving it
        high makes everything downstream advance every clock.</li>
        <li>Count <code>0 … DIV-1</code> and wrap.</li>
        <li>Raise <code>tick</code> on the single cycle that completes each group. There are <code>DIV</code>
        candidates and one right answer; the obvious two differ in whether the first tick lands after
        <code>DIV</code> clocks or after <code>DIV-1</code>.</li>
      </ol>
      <p>The testbench checks the strobe width, the spacing between ticks, and the total over 200 clocks — because
      an off-by-one still ticks, still looks periodic, and is simply the wrong rate.</p>`,
    },
    {
      kind: "fileRef",
      label: "Files for this exercise",
      files: [
        {
          path: "modules/02-build-flow/coursework/coursework_skeleton.vhd",
          note: "Skeleton to edit",
        },
        {
          path: "modules/02-build-flow/coursework/coursework_tb.vhd",
          note: "Self-checking testbench — don't edit",
        },
      ],
    },
    {
      kind: "code",
      file: "modules/02-build-flow/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m02", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "stages", label: "I can say what synthesis decides and what implementation decides, and why timing is only real after the second" },
        { id: "constraints", label: "I understand that an unconstrained design reports no timing violations because there is nothing to check" },
        { id: "slack", label: "I can compute slack as required minus arrival, and say what makes each term bigger or smaller" },
        { id: "hold", label: "I can explain why slowing the clock fixes setup violations but not hold violations" },
        { id: "cdc_con", label: "I can explain why a correct synchroniser still needs a constraint, and roughly what that constraint says" },
        { id: "enable", label: "I use clock enables rather than divided clocks, and can say what goes wrong otherwise" },
        { id: "tick", label: "My tick generator passes all three checks" },
      ],
    },
    {
      kind: "solution",
      html: `<p>Six lines. The only decision is which cycle of the group raises <code>tick</code> — and the
      testbench's spacing check is what tells you whether you chose the same one it did.</p>`,
      files: ["modules/02-build-flow/solutions/coursework_solution.vhd"],
    },
    {
      kind: "callout",
      tone: "note",
      label: "What this module deliberately does not do",
      html: `<p>It does not synthesise anything. The app runs a simulator, and a synthesis flow would need a target
      device, constraint files, runs measured in minutes rather than seconds, and results that mean nothing on a
      different part. Rather than fake that, this module makes the concepts legible so a real Vivado run stops being
      opaque — and the stretch task above is where you go and get the actual numbers.</p>`,
    },
  ],

  quiz: [
    {
      q: "What does implementation decide that synthesis does not?",
      options: [
        "Which physical LUT, block RAM and DSP each piece lands on, and the wires between",
        "Whether the VHDL is syntactically valid and its types are consistent",
        "Which logic functions the design needs in order to behave as described",
        "The clock frequency the design will be asked to run at on the board",
      ],
      correct: 0,
      explain:
        "Synthesis turns VHDL into a netlist of generic cells such as LUTs, flip-flops, block RAMs and DSPs, deciding what logic the design needs. Implementation (placement and routing) then picks which physical site on the die each cell occupies and which wires connect them, and only then are real delays known. Checking syntax and types happens at elaboration, before either step, and the clock frequency comes from your constraints, not from either tool.",
    },
    {
      q: "A design with no create_clock constraint reports zero timing violations. What does that mean?",
      options: [
        "Timing analysis had no clock to analyse, so it checked nothing at all",
        "The design is purely combinational, so no setup or hold check applies",
        "The clock has been inferred from the VHDL, and the inferred period was met",
        "It meets timing comfortably, with margin to spare on every path",
      ],
      correct: 0,
      explain:
        "Static timing analysis checks paths against clocks that you declare with create_clock; with no clock declared there is no requirement to check, so every register-to-register path is unconstrained and the report comes up empty. Zero violations then means nothing was checked, not that timing was met. The tool does not infer a period from the VHDL, and the design is clearly not combinational if it has registers.",
    },
    {
      q: "Slack is:",
      options: [
        "The proportion of the device's logic resources left unused after implementation",
        "Required time minus arrival time: the margin a path has, added up without simulating",
        "The clock period divided by the number of logic levels between two registers",
        "The difference in delay between the fastest and the slowest path in a design",
      ],
      correct: 1,
      explain:
        "Slack is the time a signal is required to arrive minus the time it actually arrives, worked out by adding up cell and wire delays along each path; positive slack is margin and negative slack is a violation. Static timing analysis does this arithmetically for every path, without simulating any vectors. Unused resources and the spread between fast and slow paths are both real quantities, but neither is slack.",
    },
    {
      q: "Why does slowing the clock fix setup violations but not hold violations?",
      options: [
        "Hold violations come from bad RTL, and no constraint or period can compensate",
        "It fixes both, but hold takes several more implementation passes to converge",
        "Setup is about arriving before the next edge; hold is about the current one",
        "Hold time applies only to block RAM and DSP blocks, which ignore the clock period",
      ],
      correct: 2,
      explain:
        "A setup check asks whether data launched on one edge arrives before the next edge, so a longer period gives it more time. A hold check asks whether data launched on an edge reaches the next register so quickly that it disturbs the capture of that same edge, and that race has nothing to do with the period. Hold is fixed by adding delay on the short path, which the router does automatically, not by slowing the clock.",
    },
    {
      q: "Why does a correct two-flip-flop synchroniser still need a timing constraint?",
      options: [
        "Synchronisers cannot be simulated, so the constraint is the only available check",
        "The tool sees a path between unrelated clocks and will report or 'fix' nonsense",
        "The constraint is what reserves the ASYNC_REG primitives the structure needs",
        "It does not: correct RTL is sufficient, and the constraint is documentation",
      ],
      correct: 1,
      explain:
        "The circuit is Module 22's subject; the constraint is this module's. Neither is sufficient alone, and the missing half fails only on hardware.",
    },
    {
      q: "Why use a clock enable rather than a divided clock?",
      options: [
        "It uses fewer flip-flops, since no counter is needed to divide the clock down",
        "Divided clocks are not supported in synthesisable VHDL, only in testbenches",
        "It makes the design run faster, because the enable path is shorter than a clock",
        "A fabric-divided clock has no dedicated network, real skew, and its own domain",
      ],
      correct: 3,
      explain:
        "A clock made by dividing in the fabric is a flip-flop output that has to travel on general routing, not the dedicated low-skew clock network, so the registers it drives see real skew. It also forms a new clock domain, and every signal crossing between it and the main clock is a CDC problem. A clock enable keeps everything on one clock and simply tells the registers which edges to act on; it does need a counter, so saving flip-flops is not the reason.",
    },
  ],
};

export default M02;
