/* ============================================================
   Module 8 — Datapath Control & Handshaking

   The step up from one FSM (M05) to a controller sequencing a datapath
   with back-pressure. M23 teaches the AXI-Stream handshake from the
   interface side; this teaches it from the control side, which is where
   it actually goes wrong.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M08: ModuleInput = {
  id: "m08",
  index: 8,
  group: "BUILDING BLOCKS",
  title: "Datapath Control & Handshaking",
  tagline:
    "Two wires, one contract, and every way it breaks: dropped data, withdrawn valids, combinational loops and deadlock.",

  theory: [
    { kind: "heading", level: 2, text: "8.1 — The whole contract, in one sentence" },
    {
      kind: "prose",
      html: `<p>A transfer happens on any clock edge where <code>valid</code> and <code>ready</code> are both high.
      That's it. Everything else in this module is a consequence of that sentence, and every bug in it comes from
      one side believing a transfer happened when the other side didn't.</p>
      <p>Two rules follow immediately, and both are routinely broken:</p>
      <ul>
        <li><strong>Only assert ready when you can genuinely take the data this cycle.</strong> Asserting it while
        busy loses a sample — the producer saw a handshake and has moved on. There is no retry.</li>
        <li><strong>Once valid goes high it must stay high, with the data unchanged, until ready is seen.</strong>
        Withdrawing a valid because you changed your mind corrupts the stream downstream of you, not in you, which
        is why it takes so long to find.</li>
      </ul>`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "ready must not depend combinationally on valid",
      html: `<p>This is the deadlock. If you wait to see <code>valid</code> before asserting <code>ready</code>, and
      the block upstream waits to see <code>ready</code> before asserting <code>valid</code>, neither ever moves —
      and both are individually reasonable-looking designs that pass their own testbenches. The rule is one-way:
      <em>valid may not depend on ready</em>. Ready is allowed to depend on valid, but if you can avoid it,
      avoid it.</p>`,
    },
    { kind: "heading", level: 2, text: "8.2 — Why the obvious back-pressure costs you the clock" },
    {
      kind: "prose",
      html: `<p>The first thing everyone writes to pass back-pressure upstream is this:</p>`,
    },
    {
      kind: "viz",
      viz: "streamPipeline",
      config: {},
      title: "ANIMATED — WHERE THE DATA GOES WHEN THE CONSUMER STALLS",
      caption: "Numbered items leave the producer; the consumer stalls three cycles in every five. With ready merely registered, watch the received list skip numbers — nothing reports an error, the items are simply gone. Add the skid buffer and step through the same stall: one spare slot catches the one item already in flight.",
    },
    {
      kind: "code",
      name: "the obvious version",
      lang: "vhdl",
      source: `in_ready <= out_ready;   -- correct, and quietly expensive`,
      caption:
        "Functionally right. It also creates a combinational path from the far end of the pipeline back to the start.",
    },
    {
      kind: "prose",
      html: `<p>It works. It also means the last stage's <code>ready</code> has to travel combinationally all the
      way back to the first stage within one clock period. Chain five stages and that path is your critical path —
      the design fails timing not because any stage is slow but because the <em>stall signal</em> is.</p>
      <p>The fix is a <strong>skid buffer</strong>: register both directions, and keep one spare slot for the item
      that was already in flight when the downstream stopped taking. That spare slot is the "skid" — the room
      needed to come to a stop without losing what you were carrying.</p>`,
    },
    {
      kind: "callout",
      tone: "foundation",
      label: "Why one extra slot is exactly enough",
      html: `<p>When the consumer deasserts <code>ready</code>, at most one item can already have been accepted and
      be in flight. One slot catches it, and <code>ready</code> then drops on the following cycle before anything
      else arrives. Two slots would work too; they'd just be idle. Zero slots means either losing that item or
      keeping the combinational path.</p>`,
    },
    { kind: "heading", level: 2, text: "8.3 — Controller and datapath" },
    {
      kind: "prose",
      html: `<p>Module 5 built FSMs that produced outputs. Module 32 will put one to work sequencing a shared
      multiplier. The general pattern is worth naming: a <strong>datapath</strong> that can do things, and a
      <strong>controller</strong> that decides when.</p>
      <p>The controller's job is almost entirely about the two handshakes at the edges. It must know when it can
      accept, when it has a result, and — the part people skip — that those two questions are independent. A
      controller that can only accept while it is not emitting will stall a stream that a slightly better one
      would keep flowing, and a controller that accepts while emitting without somewhere to put the data will
      corrupt it.</p>`,
    },
    { kind: "heading", level: 2, text: "8.4 — Throughput, and the word 'stall'" },
    {
      kind: "prose",
      html: `<p>A design that produces one result every four inputs is not slow — it is decimating. A design that
      produces one result every four inputs and then <em>waits three more cycles</em> before accepting again has a
      throughput bug, and nothing about the values it produces will tell you. They are all correct. Only the
      timing is wrong.</p>
      <p>This is the reason the coursework's consumer stalls in bursts rather than always being ready. Against a
      permanently-ready consumer almost any controller looks fine.</p>`,
    },
    {
      kind: "viz",
      viz: "axiHandshake",
      config: {},
      title: "Transfers happen where both lines are high",
      caption:
        "Toggle valid and ready and count the transfers. The rule is one-way: ready may look at valid, but valid must never wait on ready — that is the loop that deadlocks.",
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "Try this yourself",
      html: `<p>After the coursework passes, change the skeleton so it can accept the first sample of the NEXT
      group while still waiting for the current result to be taken. The sums must not change. That one improvement
      is the difference between a block that stalls its producer every fourth sample and one that doesn't.</p>`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — A skid buffer" },
    {
      kind: "prose",
      html: `<p>Registers both directions and holds one spare item, so <code>in_ready</code> never depends on
      <code>out_ready</code> combinationally. Notice that <code>in_ready</code> is derived from the skid slot
      alone.</p>`,
    },
    { kind: "code", file: "modules/08-datapath-control/examples/ex1_skid_buffer.vhd" },
    { kind: "code", file: "modules/08-datapath-control/examples/ex1_skid_buffer_tb.vhd" },
    { kind: "run", exercise: "ex1_skid_buffer", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "Read the producer in that testbench",
      html: `<p>It holds each value and spins until it sees <code>in_ready</code> at a clock edge, rather than
      assuming the item was taken. Assuming is the classic testbench bug for handshakes: the testbench and the DUT
      end up disagreeing about what happened, and only the testbench is counting — so a design that silently drops
      data reports a clean pass.</p>`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — sum every four samples" },
    {
      kind: "prose",
      html: `<p>Accept samples on one handshake, emit the sum of each group of four on another. Both ends can stall
      you, and neither will be polite about it.</p>`,
    },
    { kind: "heading", level: 3, text: "Spec" },
    {
      kind: "prose",
      html: `<p>The state machine and the flag logic are given. Fill in the two states:</p>
      <ol>
        <li><strong>COLLECT</strong> — <code>in_ready</code> is already high here, so <code>in_valid</code> alone
        means a sample transferred. Add it to the accumulator and count it. On the <em>fourth</em>, latch the total
        into <code>res</code>, raise <code>out_valid</code>, reset the accumulator and counter, and go to EMIT.</li>
        <li><strong>EMIT</strong> — hold everything steady until <code>out_ready</code> is seen at a clock edge.
        Then drop the valid and go back to COLLECT.</li>
      </ol>
      <p>Expected output for inputs 1..12: <strong>10, 26, 42</strong>.</p>`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "The signal-versus-variable trap, doing real damage",
      html: `<p><code>acc</code> is a <em>signal</em>, so <code>acc + in_data</code> reads the value from the start
      of this clock edge. On the fourth sample you need the total <em>including</em> that sample — and if you latch
      <code>acc</code> instead of the running total, every sum comes out short by its last element. The skeleton
      declares a <code>total</code> variable for exactly this. It is Module 4's lesson, and here it silently
      changes your answer rather than your style.</p>`,
    },
    {
      kind: "fileRef",
      label: "Files for this exercise",
      files: [
        {
          path: "modules/08-datapath-control/coursework/coursework_skeleton.vhd",
          note: "Skeleton to edit",
        },
        {
          path: "modules/08-datapath-control/coursework/coursework_tb.vhd",
          note: "Self-checking testbench — don't edit",
        },
      ],
    },
    {
      kind: "code",
      file: "modules/08-datapath-control/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m08", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "contract", label: "I can state the transfer rule in one sentence, and both rules that follow from it" },
        { id: "deadlock", label: "I can explain why valid must never depend combinationally on ready" },
        { id: "skid", label: "I understand what a skid buffer buys and why one spare slot is exactly enough" },
        { id: "hold", label: "My design holds out_valid and out_data steady until out_ready is seen" },
        { id: "sums", label: "My sum4 passes all three checks against the stalling consumer" },
      ],
    },
    {
      kind: "solution",
      html: `<p>The EMIT state has no <code>else</code> branch, and that absence is the design: nothing moves until
      the consumer takes it. The COLLECT state uses the <code>total</code> variable so the fourth sample is included
      in the very edge that latches the result.</p>`,
      files: ["modules/08-datapath-control/solutions/coursework_solution.vhd"],
    },
    {
      kind: "callout",
      tone: "note",
      label: "Where this goes next",
      html: `<p>Put Module 7's FIFO between two of these and you have elastic buffering — the producer and consumer
      no longer have to agree cycle by cycle, only on average. That combination is what makes streaming image
      processing tractable, which is the next module.</p>`,
    },
  ],

  quiz: [
    {
      q: "When exactly does a transfer occur on a valid/ready handshake?",
      options: [
        "On any clock edge where valid AND ready are both high",
        "When ready rises, whether or not valid is high — the consumer sets the pace",
        "When valid rises, since the producer only asserts it once the data is on the bus",
        "One clock edge after both are high, once the data has been registered",
      ],
      correct: 0,
      explain:
        "A transfer happens on a clock edge where valid and ready are both high, and only then; it does not matter which went high first or in which order they rose. On that edge the consumer takes the data and the producer may present the next item. Ready alone moves nothing, because the producer may have nothing to send, and valid alone moves nothing, because the consumer may not be able to take it.",
    },
    {
      q: "Why must valid never depend combinationally on ready?",
      options: [
        "If one side waits for ready before asserting valid while the other waits for valid before asserting ready, neither ever moves — and both designs look reasonable on their own",
        "The synthesiser rejects a combinational loop between two ports, so the design will not build even though the simulation runs through it perfectly happily",
        "It creates a combinational path spanning both blocks, which is slow but still functionally correct, so it costs timing closure rather than behaviour",
        "It makes valid change asynchronously with respect to the consumer, so ready samples a signal that is mid-transition and can go metastable",
      ],
      correct: 0,
      explain:
        "The dependency rule is one-way. Ready may look at valid; valid may never look at ready.",
    },
    {
      q: "What does `in_ready <= out_ready;` actually cost you?",
      options: [
        "A combinational path from the far end of the pipeline back to the start, which becomes the critical path once a few stages are chained",
        "Data loss whenever the consumer stalls, since in_ready falls in the same cycle that the stage is still holding a live item",
        "Nothing measurable — it is the standard way to pass back-pressure, and every stage still registers its own data on the way through",
        "One extra cycle of latency per stage, because ready now has to be sampled before the stage can accept the next item behind it",
      ],
      correct: 0,
      explain:
        "Passing ready straight through makes it combinational all the way back up the chain: one stage's in_ready is the next stage's out_ready, and so on, so the far end's ready ripples through every stage within a single cycle. With a few stages chained this becomes the longest path in the design and limits the clock. It loses no data and adds no latency, which is why it looks free; the fix is a skid buffer that registers ready.",
    },
    {
      q: "Why does a skid buffer need exactly one spare slot?",
      options: [
        "It needs two: one for the item already in flight, and one for the item the producer has put on the bus behind it in the same cycle",
        "One slot is enough only for a producer that registers its output; a combinational producer needs a second to cover the extra cycle",
        "The spare slot is what doubles throughput: with two slots the buffer can accept and emit in the same cycle instead of alternating",
        "At most one item can already be in flight when the consumer deasserts ready; one slot catches it, and ready then drops before anything else arrives",
      ],
      correct: 3,
      explain:
        "With ready registered, the producer sees the consumer's ready one cycle late, so in the cycle the consumer drops ready the producer can still complete one more transfer that the stage cannot pass on. One spare slot holds that single item; by the next edge the registered ready has fallen, so nothing else arrives. Two slots are not needed, and the spare slot is about not losing data, not doubling throughput.",
    },
    {
      q: "A design asserts out_valid, then withdraws it two cycles later because no one took the data. What happens?",
      options: [
        "The simulator flags it as a protocol error, because a valid that is withdrawn trips the assertion built into the handshake package",
        "Nothing at all: the consumer simply waits for the next valid, which is exactly the case the handshake's retry behaviour exists to cover",
        "It breaks the contract — the data may already have been counted downstream, and the corruption surfaces in another block entirely, which is why it is hard to find",
        "It only matters across clock domains, where the far side may sample the withdrawn valid a cycle after it has already gone away",
      ],
      correct: 2,
      explain:
        "The rule is that once valid is high, the producer must hold it and the data steady until a transfer happens. A downstream block may already have started on that item, or a monitor may have counted it, so withdrawing it causes a mismatch that surfaces elsewhere: a missing or duplicated sample several blocks away. Nothing in the simulator catches it automatically unless you wrote an assertion for it, which is exactly why it is hard to find.",
    },
    {
      q: "Why does the coursework's consumer stall for 3 cycles in every 5 instead of always being ready?",
      options: [
        "To exercise the reset logic, which is only reachable when the pipeline is holding data at the moment reset is asserted",
        "To model a slower downstream clock domain, since 3-in-5 is the closest integer ratio to a typical 100 MHz to 60 MHz crossing",
        "To make the simulation finish sooner: stalling the consumer moves fewer items, so the testbench reaches its end in less wall time",
        "Against a permanently-ready consumer almost any controller passes — stalling is what exposes a withdrawn valid, a mistimed ready, and lost data",
      ],
      correct: 3,
      explain:
        "A consumer that is always ready never produces back-pressure, so the cases where controllers go wrong never happen: valid withdrawn while waiting, ready acted on a cycle too late, an item lost or duplicated during a stall. Stalling on an irregular pattern forces the producer through those paths, so the testbench can catch them. It is not modelling a second clock domain and it does not make the run shorter.",
    },
  ],
};

export default M08;
