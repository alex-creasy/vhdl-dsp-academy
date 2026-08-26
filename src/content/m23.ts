/* ============================================================
   Module 23 — AXI4-Stream Interfacing

   Generated from the legacy app.js by tools/migrate_module.py,
   then verified against the original by tools/verify_migration.py.
   Safe to hand-edit from here on; re-running the converter would
   overwrite it.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M23: ModuleInput = {
  id: "m23",
  index: 23,
  group: "INTEGRATION",
  title: "AXI4-Stream Interfacing",
  tagline: "The standard convention behind almost every Xilinx IP core and custom RTL block talking to each other — largely the valid signal you already know, plus one genuinely new piece.",

  theory: [
    { kind: "heading", level: 2, text: "23.1 — What AXI4-Stream is" },
    { kind: "prose", html: `<p><strong>AXI4-Stream</strong> is the simplest member of the AXI4 interface family — no addresses, just a
    continuous flow of data from one point to another. It's the standard way custom RTL blocks talk to each other
    and to Xilinx's own IP inside a Vivado design (DMA engines, the FFT and CORDIC IP mentioned in Module 14, and
    anything you connect together in IP Integrator).</p>` },
    { kind: "heading", level: 2, text: "23.2 — The signals, and what's actually new" },
    { kind: "prose", html: `<p>Three signals matter for this module: <strong>TDATA</strong> (the payload), <strong>TVALID</strong>
    (source asserts: "TDATA is valid this cycle" — this is exactly Module 10 and Module 13's <code>valid_out</code>,
    now with a standardized name), and <strong>TREADY</strong> (destination asserts: "I can accept data this
    cycle"). TVALID you already understand. TREADY is the genuinely new piece: <strong>backpressure</strong> — a
    way for the consumer to say "not yet," something Module 10 and Module 13's designs never needed because nothing
    downstream of them could ever refuse data.</p>` },
    { kind: "heading", level: 2, text: "23.3 — The core rule" },
    { kind: "prose", html: `<p>A transfer happens on any clock cycle where <strong>both TVALID and TREADY are high, simultaneously</strong>.
    That's the entire protocol, stated precisely. Everything else is consequences of that one rule.</p>` },
    {
      kind: "callout",
      tone: "foundation",
      label: "FOUNDATIONS: BACKPRESSURE, AS A PHYSICAL ANALOGY",
      html: `Picture a conveyor belt handing boxes to a worker who packs them into a truck. The belt raising TVALID is it
      saying "here's a box, ready for you." The worker's own equivalent of TREADY is only saying "yes, hand it over"
      once they've actually got a free hand — if the truck is momentarily full, they simply don't reach out, and the
      belt has to hold that box in place rather than shove it off the end regardless. Nothing is lost, nothing is
      duplicated — the handoff just waits for both sides to be ready at the same instant. That is the entire AXI4-
      Stream protocol, translated out of signal names.`,
    },
    {
      kind: "viz",
      viz: "axiHandshake",
      config: {},
      title: "INTERACTIVE — CLICK CYCLES, SEE WHICH ONES TRANSFER",
      caption: "Toggle TVALID and TREADY on any cycle. A transfer only occurs where both are high at once — try making one high while the other is low and confirm nothing moves. Notice TDATA holds steady through the stalls: backpressure delays data, it never drops or duplicates it.",
    },
    { kind: "heading", level: 2, text: "23.4 — Backpressure: what must happen when TREADY is low" },
    { kind: "prose", html: `<p>If TREADY is low, the source must <strong>hold TDATA and TVALID stable</strong> — never drop the data,
    never advance to the next value, never lower TVALID — until TREADY eventually goes high and the transfer
    completes. This module's Example 1 (a counter source) implements exactly this: it only advances to the next
    count value the cycle after a transfer was actually accepted (<code>valid AND ready</code>), otherwise it holds.</p>` },
    {
      kind: "callout",
      tone: "warn",
      label: "A REAL PROTOCOL RULE WORTH KNOWING",
      html: `TVALID must never depend combinationally on TREADY — a source shouldn't wait to see whether the destination
      is ready before deciding whether it even has valid data; those are logically independent facts. TREADY MAY
      depend combinationally on TVALID (a destination can reasonably decide its own readiness partly based on
      whether there's anything to receive) — the asymmetry is deliberate, and violating it is a genuine, well-known
      source of protocol bugs in real designs.`,
    },
    { kind: "heading", level: 2, text: "23.5 — Naming convention: \"s_\" and \"m_\"" },
    { kind: "prose", html: `<p>Standard AXI-Stream naming prefixes ports by which side of the interface they belong to:
    <strong>"m_"</strong> for a <strong>master</strong> interface (this entity is driving data outward,
    downstream — Example 1's source), and <strong>"s_"</strong> for a <strong>slave</strong> interface (this
    entity is receiving data from upstream — Example 2's sink). This convention is universal across Xilinx IP —
    recognizing it on sight is genuinely useful the first time you open an unfamiliar IP core's datasheet.</p>` },
    { kind: "heading", level: 2, text: "23.6 — Wiring two interfaces together" },
    { kind: "prose", html: `<p>Connecting a master to a slave always follows the same pattern: TVALID and TDATA flow from master to slave
    (the data direction), and TREADY flows the <em>opposite</em> way, from slave back to master — the only signal
    in the connection that flows "upstream." This module's coursework is exactly this wiring exercise, connecting
    Example 1 directly into Example 2.</p>` },
    {
      kind: "callout",
      tone: "stretch",
      label: "GOING FURTHER — THE REST OF THE AXI4-STREAM SIGNAL SET",
      html: `This module deliberately covers only TDATA/TVALID/TREADY — enough for a genuinely continuous, unframed stream.
      Real designs commonly add: <strong>TLAST</strong> (marks the final beat of a packet — turns an endless stream
      into discrete, framed transfers, e.g. one video line or one Ethernet frame at a time), <strong>TKEEP/TSTRB</strong>
      (byte-lane qualifiers — which bytes within a wide TDATA word are actually valid/meaningful on a given beat,
      needed once your data width no longer divides evenly into your packet sizes), and <strong>TID/TDEST</strong>
      (routing information, used when a single physical stream carries interleaved data from/to multiple logical
      sources or destinations, as inside an AXI-Stream interconnect or switch). Vivado's IP Integrator will show you
      exactly which of these a given IP core's stream interface actually implements — worth checking before
      assuming a core only needs the three signals this module covers.`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — AXI-Stream source (master)" },
    { kind: "prose", html: `<p>A free-running counter offered as a stream — advances only when a transfer is actually accepted.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/23-axi4-stream/examples/ex1_axis_counter_source.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex1_axis_counter_source.vhd (core)",
      lang: "vhdl",
      source: `valid_reg <= '1';  -- always has a next value ready to offer

if valid_reg = '1' and m_tready = '1' then
    count <= count + 1;  -- ONLY advance once actually accepted
end if;
-- if m_tready='0': count and valid_reg both hold — correct backpressure`,
    },
    { kind: "run", exercise: "ex1_axis_source", label: "Simulate this example" },
    { kind: "heading", level: 2, text: "Example 2 — AXI-Stream sink (slave)" },
    { kind: "prose", html: `<p>Accumulates every value it accepts, deliberately not ready 1 cycle out of every 4 — reusing Module 4's
    counter wraparound as a genuine feature (periodic backpressure) rather than a bug.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/23-axi4-stream/examples/ex2_axis_sink_accumulate.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex2_axis_sink_accumulate.vhd (core)",
      lang: "vhdl",
      source: `ready_reg <= '0' when pause_count = 3 else '1';
s_tready  <= ready_reg;

if s_tvalid = '1' and ready_reg = '1' then
    acc <= acc + resize(unsigned(s_tdata), ACC_WIDTH);
end if;`,
    },
    {
      kind: "callout",
      tone: "note",
      label: "NOT TESTED IN ISOLATION",
      html: `Example 2 doesn't have its own standalone testbench — the meaningful test is Example 1 and Example 2 actually
      connected, which is exactly this module's coursework.`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH — TRY THIS YOURSELF",
      html: `Change Example 2's pause pattern from a fixed "1 cycle in 4" to something irregular — e.g. not-ready whenever
      an internal free-running counter's bit 1 XOR bit 3 is set — and re-run the coursework's connected testbench
      unmodified. The handshake rule doesn't care how irregular the sink's readiness pattern is; every value the
      source produces should still be accepted exactly once, regardless of the exact stall pattern used to prove it.`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — Connect the Source to the Sink" },
    { kind: "prose", html: `<p><strong>Target time: ~30 minutes.</strong> Wire Example 1 directly into Example 2 — a genuine point-to-point
    AXI-Stream connection.</p>` },
    { kind: "heading", level: 2, text: "Spec" },
    { kind: "prose", html: `<p>Declare three internal signals (tvalid, tready, tdata), then:</p>

<ol>
      <li>Instantiate <code>axis_counter_source</code>, with its <code>m_tvalid</code>/<code>m_tdata</code> driving
      your internal signals, and its <code>m_tready</code> driven BY your internal tready signal.</li>
      <li>Instantiate <code>axis_sink_accumulate</code>, with its <code>s_tvalid</code>/<code>s_tdata</code>
      driven FROM the same internal signals, and its <code>s_tready</code> output driving your internal tready
      signal (this is the "flows backward" connection from section 23.6).</li>
    </ol>` },
    {
      kind: "callout",
      tone: "note",
      label: "WHAT SHOULD HAPPEN",
      html: `Despite the sink stalling 1 cycle in 4, every value the source produces should still be accepted exactly
      once — none skipped, none doubled. That's the entire point of the handshake rule: backpressure causes delay,
      never data loss or duplication.`,
    },
    {
      kind: "fileRef",
      label: "Also needed: both example files (compile all four together)",
      files: [
        { path: "modules/23-axi4-stream/coursework/coursework_skeleton.vhd", note: "Skeleton to edit" },
        { path: "modules/23-axi4-stream/coursework/coursework_tb.vhd", note: "Self-checking testbench (don't edit)" },
      ],
    },
    {
      kind: "code",
      file: "modules/23-axi4-stream/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m23", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "source", label: "source instantiated and wired correctly" },
        { id: "sink", label: "sink instantiated and wired correctly" },
        { id: "tready", label: "tready correctly flows backward (sink to source)" },
        { id: "testbench", label: "coursework_tb.vhd reports acc_out=15 after the check window" },
      ],
    },
    {
      kind: "solution",
      files: [
        "modules/23-axi4-stream/solutions/coursework_solution.vhd",
      ],
      html: `<p>Reference solution on disk at: — try it yourself first.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH GOAL — OPTIONAL",
      html: `Add a <code>TLAST</code> signal to both source and sink: have the source assert it on every 4th accepted
      transfer (marking a 4-beat "packet"), and have the sink use it to reset its accumulator back to zero the cycle
      after a TLAST-marked transfer is accepted — turning the running total into a per-packet sum instead of one
      ever-growing accumulation. This is the theory tab's TLAST concept, made into an actual working piece of RTL.`,
    },
  ],

  quiz: [
    {
      q: "What is the core AXI4-Stream transfer rule?",
      options: [
        "A transfer happens whenever TVALID is high, regardless of TREADY",
        "A transfer happens on any clock cycle where BOTH TVALID and TREADY are high simultaneously",
        "A transfer happens whenever TDATA changes value",
        "A transfer happens once per clock cycle unconditionally",
      ],
      correct: 1,
    },
    {
      q: "What must a source do when TREADY is low?",
      options: [
        "Drop the current data and wait for new data to arrive",
        "Hold TDATA and TVALID stable — never advance or lower TVALID — until TREADY goes high and the transfer completes",
        "Immediately lower TVALID until it's ready to try again",
        "Nothing specific — TREADY has no effect on the source's behavior",
      ],
      correct: 1,
    },
    {
      q: "Why must TVALID never depend combinationally on TREADY?",
      options: [
        "It's purely a style convention with no real consequence",
        "Whether a source HAS valid data and whether the destination happens to be ready are logically independent facts — conflating them is a well-known source of real protocol bugs",
        "VHDL syntax doesn't allow TVALID to be combinational at all",
        "TREADY is always allowed to depend on TVALID, so the reverse must also always be true",
      ],
      correct: 1,
    },
    {
      q: "In AXI-Stream naming convention, what does the 's_' prefix mean?",
      options: [
        "'Slave' — an interface receiving data from upstream",
        "'Source' — an interface sending data downstream",
        "'Synchronous' — as opposed to an asynchronous interface",
        "'Signed' — indicating the data is signed rather than unsigned",
      ],
      correct: 0,
    },
    {
      q: "When wiring a master interface to a slave interface, which signal flows in the OPPOSITE direction from the data itself?",
      options: [
        "TDATA",
        "TVALID",
        "TREADY",
        "TLAST",
      ],
      correct: 2,
    },
    {
      q: "(Stretch) What does the TLAST signal add to a plain AXI4-Stream connection?",
      options: [
        "It marks the final beat of a packet, turning an otherwise endless stream into discrete, framed transfers",
        "It replaces the need for TREADY entirely",
        "It indicates which byte lanes of TDATA are valid on a given beat",
        "It specifies the clock frequency of the interface",
      ],
      correct: 0,
    },
  ],
};

export default M23;
