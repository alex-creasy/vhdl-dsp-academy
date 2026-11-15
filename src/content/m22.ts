/* ============================================================
   Module 22 — Clock Domain Crossing

   Generated from the legacy app.js by tools/migrate_module.py,
   then verified against the original by tools/verify_migration.py.
   Safe to hand-edit from here on; re-running the converter would
   overwrite it.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M22: ModuleInput = {
  id: "m22",
  index: 22,
  group: "INTEGRATION",
  title: "Clock Domain Crossing",
  tagline: "Every module so far assumed one clock. Real designs rarely have just one — this is how you safely move a signal between clocks that don't share a common edge.",

  theory: [
    { kind: "heading", level: 2, text: "22.1 — Why this suddenly matters" },
    { kind: "prose", html: `<p>Every entity built in this course so far — every register, every FSM, every filter — assumed a single clock
    domain throughout. Real designs usually don't get that luxury: an ADC running at its own clock, a processing
    pipeline at another, an AXI or PCIe interface at a third. Any signal crossing between clocks that don't share a
    known, fixed phase relationship needs explicit handling, or you risk <strong>metastability</strong>.</p>` },
    { kind: "heading", level: 2, text: "22.2 — What metastability actually is" },
    { kind: "prose", html: `<p>A flip-flop has a <strong>setup time</strong> and <strong>hold time</strong> — a narrow window around the
    clock edge during which its input must stay stable, or its behaviour isn't guaranteed. If a signal changes
    inside that window (which is exactly what happens when a signal crosses from an unrelated clock domain, since
    there's no guarantee it won't), the flip-flop's output can briefly settle into an unstable voltage between '0'
    and '1' — <strong>metastability</strong> — before eventually resolving to a valid logic level, usually quickly,
    but not on any guaranteed schedule.</p>` },
    {
      kind: "callout",
      tone: "foundation",
      label: "FOUNDATIONS: A PHYSICAL PICTURE OF METASTABILITY",
      html: `A useful (if imperfect) mental image: balancing a ball exactly on top of a knife-edge ridge. Nudge it slightly
      to either side and it rolls decisively down to one stable resting point or the other — but land it precisely
      on the peak, and it can teeter there for an unpredictable amount of time before finally committing to a side.
      A flip-flop sampling a signal that changes right during its setup/hold window is in an analogous situation
      electrically: it's being asked to "decide" 0 or 1 at the exact moment there isn't yet a clear answer. It
      virtually always resolves to a valid level well before the next stage needs it — the entire point of the
      double-flop synchronizer (11.3) is giving it that extra clock period of "settling time" before anything
      downstream depends on the result.`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "AN HONEST LIMITATION OF EVERYTHING IN THIS MODULE",
      html: `Metastability is a genuinely <strong>analog</strong> phenomenon — a real voltage settling behaviour on real
      silicon. Digital RTL simulation models every register as an ideal, instantaneous device with no such state.
      This means <strong>no testbench in this module can demonstrate metastability protection</strong> — only the
      logical/structural correctness of the circuits that provide it. The actual protection synchronizers give you
      is a hardware-level statistical guarantee (an extremely low, well-characterized failure probability per
      transfer), verified through silicon characteristics and timing analysis, not through simulation. Worth
      knowing this clearly rather than assuming a passing testbench means more than it does.`,
    },
    { kind: "heading", level: 2, text: "22.3 — The double-flop synchronizer" },
    { kind: "prose", html: `<p>The standard technique for a single-bit <strong>level</strong> signal: two flip-flops in series, both
    clocked by the destination domain, with <strong>no combinational logic between them</strong>. The first flop may
    go metastable; by the time the second flop samples it — one full clock period later — it has almost certainly
    resolved to a clean '0' or '1'. That "no logic between them" rule is crucial: any combinational logic sampling a
    still-metastable value could produce different, inconsistent results on different downstream paths, defeating
    the entire point.</p>` },
    {
      kind: "viz",
      viz: "cdcSync",
      config: {},
      title: "ANIMATED — A SIGNAL CROSSING CLOCK DOMAINS",
      caption: "async_in changes whenever its own domain feels like it — including right at clk_dst's edge. Stage 1 absorbs that risk; stage 2 samples a full clock period later, by which point it has resolved. Note the honest caveat: simulation can show you the structure, never the metastability itself.",
    },
    { kind: "heading", level: 2, text: "22.4 — Why a plain double-flop isn't enough for a pulse" },
    { kind: "prose", html: `<p>A single-cycle <strong>pulse</strong> is a genuinely different problem: if that one source-domain cycle
    simply doesn't line up with when the destination clock happens to sample it, the pulse can be missed entirely —
    silently, with no error, no warning. The standard fix: don't send the pulse itself — <strong>toggle</strong> a
    bit every time the source event occurs (a level, which can't be "missed" the way a narrow pulse can), double-flop
    <em>that</em> toggle bit across domains, then detect a <strong>change</strong> in the synchronized copy to
    regenerate a clean pulse on the destination side. This module's Example 2 is exactly this pattern.</p>` },
    { kind: "heading", level: 2, text: "22.5 — Multi-bit data: why double-flopping each bit independently fails" },
    { kind: "prose", html: `<p>If you naively double-flop every bit of a multi-bit bus independently, different bits can resolve on
    different cycles relative to when the source actually updated the whole bus — producing a genuinely garbled
    mix of old and new bits that never existed as a real value on either side. This is the <strong>bus coherency
    problem</strong>, and it's why multi-bit CDC needs a different technique: either a <strong>handshake</strong>
    (this module's coursework) that only samples data once both sides have agreed it's stable, or (for continuously
    updating values like FIFO pointers) <strong>Gray coding</strong> — a numbering scheme where only one bit ever
    changes between consecutive values, so even if bits resolve on slightly different cycles, the result is
    guaranteed to be either the old or the new value, never a spurious third one. Gray coding is the standard
    technique behind async FIFOs specifically — worth knowing the name and the idea, even though building a full
    async FIFO is beyond this module's coursework.</p>` },
    { kind: "heading", level: 2, text: "22.6 — A handshake, built from pieces you already trust" },
    { kind: "prose", html: `<p>This module's coursework builds a minimal round-trip request/acknowledge handshake by reusing the
    already-verified double-flop synchronizer <strong>twice</strong> — once per direction — exactly Module 3's
    half_adder/full_adder structural composition style, applied to a genuinely new problem.</p>` },
    {
      kind: "callout",
      tone: "stretch",
      label: "GOING FURTHER — MTBF, ASYNC_REG, AND WHEN 2 FLOPS ISN'T ENOUGH",
      html: `<p style="margin-bottom:10px;">The "virtually certain to have resolved" language in 11.3 has a precise,
      quantifiable form: a synchronizer's reliability is characterized by its <strong>Mean Time Between Failures
      (MTBF)</strong> — the average time before a metastable event fails to resolve within the available settling
      window. MTBF depends on clock frequency, the crossing signal's toggle rate, and the specific flip-flop's
      silicon characteristics; real designs sometimes use a 3-flop (or deeper) synchronizer chain specifically to
      push MTBF from "very good" to "effectively never fails across the product's lifetime," at the cost of one
      extra cycle of latency per stage added.</p>
      <p style="margin-bottom:0;"><strong>A Vivado-specific practical note:</strong> synchronizer registers need an
      <code>ASYNC_REG</code> attribute set in the constraints. It tells the synthesis and place-and-route tools to
      keep the synchronizer flops physically close together, so a metastable first flop has as long as possible to
      settle before the second samples it; not to merge them into a shift-register primitive; and, in simulation,
      not to drive X when the first flop's setup is violated. It does <em>not</em> relax timing between the two
      flops: that path is inside one clock domain and should meet timing with as much slack as possible. The path
      that is expected to violate setup/hold is the one <em>into</em> the first flop, and that is constrained
      separately (next callout). Without the attribute, the tools might "optimize" your carefully-built
      synchronizer in ways that break the very property it exists to provide.</p>`,
    },
    {
      kind: "callout",
      tone: "note",
      label: "The other half of this lives in Module 2",
      html: `<p><code>ASYNC_REG</code> is one of three things a crossing needs from the constraints file, and the
      other two matter just as much. The tool still sees a path between two clocks whose relationship you have never
      declared, so it either computes a meaningless requirement from their arbitrary alignment and reports enormous
      negative slack, or tries to <em>fix</em> what it finds. <code>set_clock_groups -asynchronous</code> tells it
      the clocks are unrelated; <code>set_max_delay -datapath_only</code> bounds the skew on a multi-bit crossing
      without demanding synchronous behaviour.</p>
      <p style="margin-bottom:0;">This is the awkward part of CDC: the circuits on this page are correct, they
      simulate correctly, and they can still fail on hardware because of a file that contains no VHDL at all.
      Module 2 covers that file.</p>`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — Double-flop synchronizer" },
    { kind: "prose", html: `<p>The fundamental building block: two registers in series, destination-clocked, nothing between them.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/22-clock-domain-crossing/examples/ex1_sync_2ff.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex1_sync_2ff.vhd (core)",
      lang: "vhdl",
      source: `process (clk_dst)
begin
    if rising_edge(clk_dst) then
        stage1 <= async_in;  -- may briefly go metastable in real hardware
        stage2 <= stage1;    -- by now, virtually certain to have resolved
    end if;
end process;

sync_out <= stage2;`,
    },
    { kind: "run", exercise: "ex1_sync_2ff", label: "Simulate this example" },
    { kind: "heading", level: 2, text: "Example 2 — Pulse synchronizer (toggle + edge detect)" },
    { kind: "prose", html: `<p>Solves the "pulse might be missed" problem from section 22.4, built directly on top of Example 1's
    structure.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/22-clock-domain-crossing/examples/ex2_pulse_sync.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex2_pulse_sync.vhd (core)",
      lang: "vhdl",
      source: `-- source domain: toggle on every pulse
if pulse_in = '1' then
    toggle_reg <= not toggle_reg;
end if;

-- destination domain: double-flop the toggle bit, then detect a change
sync1 <= toggle_reg;
sync2 <= sync1;
sync2_delayed <= sync2;

pulse_out <= sync2 xor sync2_delayed;`,
    },
    { kind: "run", exercise: "ex2_pulse_sync", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "A DIFFERENT KIND OF TESTBENCH",
      html: `This example's testbench uses two genuinely independent clocks with unrelated periods, and checks something
      deliberately robust — "exactly one destination pulse occurred, somewhere in a generous window" — rather than
      an exact cycle number. That's a more honest way to verify cross-domain behaviour than pinning down fragile
      exact timing that isn't really the point.`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH — TRY THIS YOURSELF",
      html: `Drive Example 2 with two source pulses spaced only 1 source-domain cycle apart (rather than the testbench's
      well-separated ones) and observe what happens at the output. Because the toggle bit only has two states, two
      pulses that occur faster than the synchronizer can propagate a change can merge into what looks like a single
      destination event — a real limitation of the toggle technique worth seeing directly, not just being told
      about.`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — Round-Trip Request/Acknowledge Handshake" },
    { kind: "prose", html: `<p><strong>Target time: ~30 minutes.</strong> Two instances of Example 1's already-proven <code>sync_2ff</code>,
    wired in opposite directions, form a minimal complete handshake.</p>` },
    { kind: "heading", level: 2, text: "Spec" },
    { kind: "prose", html: `<ol>
      <li>Instantiate <code>sync_2ff</code> once to synchronize <code>req_in</code> (a level, held by the source
      side — deliberately avoiding pulse-timing complexity) into the destination domain, producing
      <code>req_seen_dst_i</code>.</li>
      <li>Instantiate a <strong>second</strong> <code>sync_2ff</code> to synchronize
      <code>req_seen_dst_i</code> back into the source domain, producing <code>ack_out</code>. This is the
      acknowledge path — the destination automatically "echoes" its awareness of the request back to the source.</li>
    </ol>

<p>The component's port named <code>clk_dst</code> just means "whichever domain you're synchronizing INTO" —
    for the second instance, that's genuinely the source domain, even though the generic port name doesn't change.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/22-clock-domain-crossing/coursework/coursework_skeleton.vhd", note: "Skeleton to edit" },
        { path: "modules/22-clock-domain-crossing/coursework/coursework_tb.vhd", note: "Self-checking testbench (don't edit)" },
        { path: "modules/22-clock-domain-crossing/examples/ex1_sync_2ff.vhd", note: "Also needed: (compile this too)" },
      ],
    },
    {
      kind: "code",
      file: "modules/22-clock-domain-crossing/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m22", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "reqsync", label: "request correctly synchronized into the destination domain" },
        { id: "acksync", label: "acknowledge correctly synchronized back into the source domain" },
        { id: "deassert", label: "both correctly return low once the request is deasserted" },
        { id: "testbench", label: "coursework_tb.vhd runs clean — all checks report PASS" },
      ],
    },
    {
      kind: "solution",
      files: [
        "modules/22-clock-domain-crossing/solutions/coursework_solution.vhd",
      ],
      html: `<p>Reference solution on disk at: — try it yourself first.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH GOAL — OPTIONAL",
      html: `Add a <code>busy</code> output (source domain) that goes high the moment <code>req_in</code> is asserted and
      only returns low once <code>ack_out</code> confirms the destination has seen it AND <code>req_in</code> has
      been deasserted again — a proper return-to-zero handshake that prevents the source from starting a second
      request before the first one has genuinely completed round-trip. This is the kind of guard real handshake-based
      CDC logic needs once more than one request might ever be in flight.`,
    },
  ],

  quiz: [
    {
      q: "What can RTL simulation actually verify about a clock domain crossing synchronizer?",
      options: [
        "Nothing useful: a synchronizer's behaviour depends entirely on timing the simulator does not model, so simulating one at all is a waste of effort",
        "Only the circuit's logical and structural correctness — metastability itself is an analogue phenomenon that a digital simulator cannot model at all",
        "It can verify the metastability protection completely, in the same way that testing the circuit on real hardware at speed would verify it",
        "It can verify metastability provided the two clock periods are chosen to be very different, so that the sampling window is exercised at every offset",
      ],
      correct: 1,
      explain:
        "RTL simulation treats every flip-flop as ideal, so it can show that the synchroniser is wired correctly, that the handshake logic follows the protocol and that the bits arrive in order. It cannot show metastability, which is an analogue state between 0 and 1 that a two-value or nine-value digital simulator has no way to represent. Simulation is still worth doing for the logic; the metastability protection is shown by MTBF analysis and structure, not by running vectors.",
    },
    {
      q: "Why does a double-flop synchronizer need NO combinational logic between the two flip-flops?",
      options: [
        "Logic sampling a still-metastable value from the first flop could give different, inconsistent answers on different paths, which defeats the synchronizer's purpose",
        "VHDL does not permit combinational logic between two registers inside the same clocked process, so the second flop has to take the first one's output directly",
        "It would only matter if the two flip-flops were clocked from different domains; within one domain the logic between them settles before the next edge",
        "It is a style preference rather than a functional requirement: the second flop resolves whatever it is given, so intervening logic changes nothing",
      ],
      correct: 0,
      explain:
        "The first flop may be metastable for part of a cycle, and its output may sit at an in-between voltage. If that output feeds logic, different gates or paths can read it differently, so the logic's outputs may be inconsistent or glitch, and the second flop may catch a value that does not correspond to any valid input. The second flop needs a clean, direct path to give the first as much time as possible to resolve. VHDL allows the logic; it is a functional requirement, not a language rule.",
    },
    {
      q: "Why can't a single-cycle pulse just be double-flopped directly, the way a level signal can?",
      options: [
        "Pulses work perfectly well through a plain double-flop, and the extra handshake circuitry usually shown is a defensive habit rather than a requirement",
        "If the source pulse's single cycle does not line up with when the destination clock samples it, the pulse can be missed entirely and silently",
        "A pulse needs three flip-flops rather than two, because the extra stage is what widens it enough for the destination domain to catch it",
        "Double-flopping is defined for buses only; a single bit has no companion to compare against and so cannot be resolved by the same technique",
      ],
      correct: 1,
      explain:
        "A double-flop synchroniser samples its input on destination clock edges. A pulse one source cycle long may sit entirely between two destination edges, especially if the destination clock is slower, so it is never sampled and the event is silently lost. A level stays put long enough to be sampled, so it is safe. The usual fixes are a toggle synchroniser or a handshake, which turn the event into a level; a third flop does not help.",
    },
    {
      q: "What goes wrong if you double-flop each bit of a multi-bit bus independently?",
      options: [
        "Different bits can resolve on different cycles relative to the source's update, producing a garbled mix of old and new bits that never existed as a real value",
        "It works correctly but uses about twice as many flip-flops as it needs to, since one synchronizer per bit duplicates a resolution the bus shares",
        "Nothing goes wrong: this is the standard technique for crossing a multi-bit value, and each bit is resolved independently by its own pair of flops",
        "It only fails once the bus is wider than eight bits, at which point the skew between the first and last bit exceeds one destination clock period",
      ],
      correct: 0,
      explain:
        "Each bit's synchroniser resolves independently, so when the bus changes, some bits may be seen with their new value one cycle and others a cycle later. For that cycle the destination sees a word made of some old and some new bits, a value the source never held, such as 0111 turning into 1000 being read as 1111. It fails for any width of two bits or more. The fixes are Gray coding, a handshake with a stable bus, or a FIFO.",
    },
    {
      q: "What property does Gray coding give a value's binary representation that makes it useful for CDC?",
      options: [
        "It reduces the number of bits needed to represent a large value, which shortens the bus that has to be crossed and so lowers the risk of skew",
        "Only one bit changes between consecutive values, so even if bits resolve on different cycles the synchronizer reads either the old or the new value, never a third",
        "It makes two values easier to compare for magnitude, so the receiving domain can tell whether the value it read is newer than the one before it",
        "It corrects any single-bit error introduced while crossing, because the coding is redundant enough for the receiving domain to detect and repair it",
      ],
      correct: 1,
      explain:
        "Consecutive Gray code values differ in exactly one bit, so when a counter steps by one only one synchronised bit is in doubt. Whichever way that bit resolves, the destination reads either the old value or the new one, never a third value that never existed. That is why FIFO pointers cross clock domains in Gray code. It does not save bits, compare magnitudes or correct errors.",
    },
    {
      q: "(Stretch) What does the ASYNC_REG attribute tell Vivado's synthesis and implementation tools about a synchronizer's flip-flops?",
      options: [
        "To clock them faster than the rest of the design, which shortens the window in which a metastable value can still be propagating",
        "Nothing functional: the attribute is documentation for the reader, and the tools ignore it when deciding placement and timing",
        "To duplicate them automatically for redundancy, so that a flop caught mid-transition can be outvoted by the copies that resolved cleanly",
        "To place them physically close and keep them out of shift-register optimisation, so a metastable first flop has the longest possible time to settle",
      ],
      correct: 3,
      explain:
        "ASYNC_REG marks flip-flops as a synchroniser chain, so Vivado places them as close together as it can (ideally in the same slice) to give the first as much time as possible to resolve, keeps them from being optimised into an SRL and stops simulation driving X on a timing violation. It does not exempt the path between the two flops from timing: that path is in one clock domain and must meet timing with as much slack as possible. The asynchronous path into the first flop is the one you constrain, with set_max_delay or set_clock_groups. Faster clocks shorten the settling time rather than lengthen it, and the attribute neither duplicates flops nor is ignored.",
    },
  ],
};

export default M22;
