/* ============================================================
   Module 03 — Finite State Machines (Moore & Mealy)

   Generated from the legacy app.js by tools/migrate_module.py,
   then verified against the original by tools/verify_migration.py.
   Safe to hand-edit from here on; re-running the converter would
   overwrite it.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M03: ModuleInput = {
  id: "m03",
  index: 3,
  group: "FOUNDATIONS",
  title: "Finite State Machines (Moore & Mealy)",
  tagline: "The workhorse pattern for anything with 'modes' or 'sequences of behaviour' — and the Moore/Mealy split that shapes how fast your output can react.",

  theory: [
    {
      kind: "callout",
      tone: "foundation",
      label: "NEVER WORKED WITH STATE MACHINES BEFORE? START HERE",
      html: `Forget VHDL for a second. A <strong>state machine</strong> is just a system that's always in exactly one of a
      fixed, known set of "modes" — and moves between them according to fixed rules. A traffic light is one: it's
      always exactly RED, or exactly GREEN, or exactly YELLOW, never a blend, and there are clear rules for what
      comes next (RED → GREEN → YELLOW → RED). A vending machine is another: IDLE, COIN_INSERTED, DISPENSING — each
      a distinct mode with its own behaviour. That's the whole concept. Everything in this module is about how to
      express exactly that idea precisely enough that VHDL (and the hardware it becomes) can execute it. A genuinely
      useful habit before writing any FSM in code: sketch the states as circles and the transitions as labelled
      arrows between them on paper first. If you can't draw it cleanly, the code won't come out clean either — the
      hard thinking is in the diagram, not the VHDL syntax.`,
    },
    { kind: "heading", level: 2, text: "3.1 — What an FSM actually is in VHDL" },
    { kind: "prose", html: `<p>A finite state machine is nothing exotic: it's a register (Module 2's clocked process) holding "which state
    are we in," plus combinational logic that decides the next state and the outputs. Everything you need is already
    in your toolkit — this module is really about a specific, very common <em>way of organising</em> the processes
    you already know how to write.</p>` },
    { kind: "heading", level: 2, text: "3.2 — Two-process style" },
    { kind: "prose", html: `<p>The convention this course uses (and the one you'll see most often in real designs) splits an FSM into two
    processes with clearly separate jobs:</p>` },
    {
      kind: "code",
      name: "two_process_skeleton.vhd",
      lang: "vhdl",
      source: `type state_t is (S_A, S_B, S_C);
signal state, next_state : state_t;

-- process 1: state register — the ONLY place "state" is ever assigned
p_reg: process (clk)
begin
    if rising_edge(clk) then
        if reset = '1' then
            state <= S_A;
        else
            state <= next_state;
        end if;
    end if;
end process p_reg;

-- process 2: next-state logic — pure combinational function of
-- (state, inputs), decides what next_state should become
p_next: process (state, some_input)
begin
    case state is
        when S_A => ...
        when S_B => ...
        when S_C => ...
    end case;
end process p_next;`,
    },
    { kind: "prose", html: `<p>Keeping these separate is a deliberate discipline, not a VHDL requirement — it makes the design much easier
    to reason about (and debug) once it grows past a handful of states, because "what triggers a state change" and
    "what happens on a clock edge" are never tangled together in the same block.</p>` },
    {
      kind: "viz",
      viz: "fsm",
      config: {},
      title: "INTERACTIVE — STEP AN FSM THROUGH ITS TRANSITIONS",
      caption: "A sequence detector for 1011. Set the input bit, then press STEP to apply a clock edge. The lit arrow is the transition just taken; the double-ringed state is where the output asserts. Try feeding it 1-0-1-1.",
    },
    { kind: "heading", level: 2, text: "3.3 — Moore: output is a function of state only" },
    { kind: "prose", html: `<p>In a <strong>Moore</strong> machine, outputs depend <em>only</em> on the current state — never directly on
    inputs. This means outputs can be written as a simple concurrent assignment outside any process, exactly like
    Module 1's dataflow style:</p>` },
    {
      kind: "code",
      name: "moore_output.vhd",
      lang: "vhdl",
      source: `some_output <= '1' when state = S_MATCH else '0';`,
    },
    { kind: "prose", html: `<p>Because the output is purely registered state, it's glitch-free and stable for the entire clock period — but
    it also means the output can only ever change the cycle <em>after</em> the state that produces it is reached.</p>` },
    { kind: "heading", level: 2, text: "3.4 — Mealy: output is a function of state AND input" },
    { kind: "prose", html: `<p>In a <strong>Mealy</strong> machine, outputs depend on state <em>and</em> the current input, computed
    combinationally — usually right inside the next-state process, since both share the same
    <code>(state, input)</code> dependency:</p>` },
    {
      kind: "code",
      name: "mealy_output.vhd",
      lang: "vhdl",
      source: `p_comb: process (state, some_input)
begin
    some_output <= '0';  -- default, avoids an unintended latch (see 3.5)
    case state is
        when S_B =>
            if some_input = '1' then
                next_state   <= S_C;
                some_output  <= '1';  -- asserted THIS cycle, combinationally
            else
                next_state <= S_B;
            end if;
        -- ...
    end case;
end process p_comb;`,
    },
    { kind: "prose", html: `<p>The practical trade-off: Mealy machines often need <strong>fewer states</strong> than the equivalent Moore
    machine (no need for a dedicated "just matched" state to hold an output for a cycle) and react <strong>one clock
    cycle faster</strong> — but the output is a raw combinational function of a possibly-noisy input, so in a design
    with real timing constraints it's more exposed to glitches than a registered Moore output. Both styles are used
    constantly in real designs; picking one is a genuine engineering decision, not a right-or-wrong question.</p>` },
    {
      kind: "callout",
      tone: "note",
      label: "SEE IT SIDE BY SIDE",
      html: `This module's two examples implement the <em>exact same</em> detector — Mealy style — and this module's
      coursework asks you to build the Moore equivalent of that same detector. Once both are working, that's the
      best way to actually feel the one-cycle timing difference, rather than just reading about it.`,
    },
    { kind: "heading", level: 2, text: "3.5 — Common trap: forgetting a default assignment" },
    { kind: "prose", html: `<p>Look again at the <code>some_output &lt;= '0';</code> line right at the top of the Mealy process above,
    before the <code>case</code>. If a signal isn't assigned on every possible path through a combinational process,
    VHDL infers a <strong>latch</strong> to hold its previous value on the paths where it wasn't touched — almost
    always not what you intended for control logic like this. The fix is the same instinct as Module 1's sensitivity
    list warning: give every output a default value at the top of the process, then let the case/if statements
    override it only where needed.</p>` },
    { kind: "heading", level: 2, text: "3.6 — VHDL-2008 enumerated types for state" },
    { kind: "prose", html: `<p><code>type state_t is (S_IDLE, S_GOT1, ...);</code> is an <strong>enumerated type</strong> — Vivado picks an
    actual bit encoding for you at synthesis time (binary, one-hot, or gray, depending on settings and state count),
    which is one of several reasons to prefer this over manually declaring states as raw <code>std_logic_vector</code>
    constants: it's more readable, and you're not prematurely committing to an encoding the synthesis tool might
    choose better than you would by hand.</p>` },
    {
      kind: "callout",
      tone: "stretch",
      label: "GOING FURTHER — STATE ENCODING AND ROBUSTNESS",
      html: `<p style="margin-bottom:10px;"><strong>Binary vs one-hot encoding.</strong> With <strong>binary</strong>
      encoding, N states need only ceil(log2(N)) flip-flops, but the next-state logic often needs wider comparisons
      (checking several bits at once). With <strong>one-hot</strong> encoding, each state gets its own single bit
      (N states, N flip-flops — more registers), but the logic deciding "am I in state X?" is just reading one bit,
      which is often faster and simpler for the synthesis tool to optimize, especially at high state counts. FPGAs
      have flip-flops in relative abundance compared to the logic fabric between them, which is part of why one-hot
      is frequently the synthesis tool's own default choice for FPGA targets specifically — letting Vivado choose
      (section 3.6) rather than hardcoding an encoding by hand is usually the right call precisely because this
      trade-off is real and device-dependent.</p>
      <p style="margin-bottom:10px;"><strong>Registered Mealy outputs — a common hybrid.</strong> You don't have to
      choose purely Moore or purely Mealy. A frequent real-world pattern: compute the output combinationally
      (Mealy-style, reacting the same cycle) but then register it one more time before it leaves the block —
      getting Mealy's faster reaction to the FSM's own internal state changes while still presenting a clean,
      glitch-free, fully registered signal to whatever's downstream. More registers, but often the best of both.</p>
      <p style="margin-bottom:0;"><strong>What happens if the state register lands somewhere invalid?</strong> A
      one-hot-encoded FSM has states that are supposed to have exactly one bit set — but a glitch, an uninitialized
      power-up state, or (in space/high-reliability applications) a radiation-induced single-event upset could
      leave it with zero bits set, or more than one. A <strong>safe state machine</strong> explicitly adds a default
      "invalid combination" case (VHDL's <code>when others =></code> already gives you this for free in a
      <code>case</code> statement) that forces a return to a known-good state rather than leaving next-state logic
      undefined for combinations that "shouldn't" occur. Cheap insurance, and standard practice in
      safety-/reliability-conscious designs.</p>`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — Moore traffic light controller" },
    { kind: "prose", html: `<p>A minimal Moore FSM: three states, cycling every clock edge (deliberately simplified — a real controller
    would gate each transition behind a timer, which you now have everything you need to add yourself using Module
    2's counter). The point here is purely the two-process structure and the concurrent Moore outputs.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/03-finite-state-machines/examples/ex1_traffic_light_moore.vhd", note: "On disk at" },
      ],
    },
    { kind: "code", file: "modules/03-finite-state-machines/examples/ex1_traffic_light_moore.vhd", lang: "vhdl" },
    { kind: "heading", level: 2, text: "Example 2 — Mealy overlapping \"101\" detector" },
    { kind: "prose", html: `<p>Watches a serial bit stream and asserts <code>detected</code> the same cycle it sees a bit complete the
    pattern "101" — including overlapping matches (e.g. the stream "10101" matches twice: bits 1-3 and bits 3-5).</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/03-finite-state-machines/examples/ex2_mealy_101_detector.vhd", note: "On disk at" },
      ],
    },
    { kind: "code", file: "modules/03-finite-state-machines/examples/ex2_mealy_101_detector.vhd", lang: "vhdl" },
    { kind: "run", exercise: "ex2_mealy_101", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "WHY ONLY 3 STATES",
      html: `Notice this Mealy version needs no dedicated "matched" state — the moment of detection is just an output
      asserted while still transitioning out of S2. The Moore version you'll build in the coursework needs a fourth
      state purely to hold that output steady for a cycle. That extra state is the concrete cost of Moore's
      glitch-free, fully-registered output.`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — Moore-style Overlapping \"101\" Detector" },
    { kind: "prose", html: `<p><strong>Target time: ~30 minutes.</strong> Same functional detector as this module's Mealy example, built
    Moore-style — the point isn't the detector itself (you've effectively already designed it), it's translating a
    given state-transition table into the two-process structure and getting comfortable with a 4-state Moore machine.</p>` },
    { kind: "heading", level: 2, text: "Spec" },
    { kind: "prose", html: `<p>Build <code>moore_101_detector</code>, with a 4-state machine: <code>S_IDLE, S_GOT1, S_GOT10, S_MATCH</code>.
    Transition table:</p>

<ul>
      <li><code>S_IDLE</code>: bit=1 → <code>S_GOT1</code>; bit=0 → <code>S_IDLE</code></li>
      <li><code>S_GOT1</code>: bit=1 → <code>S_GOT1</code>; bit=0 → <code>S_GOT10</code></li>
      <li><code>S_GOT10</code>: bit=1 → <code>S_MATCH</code>; bit=0 → <code>S_IDLE</code></li>
      <li><code>S_MATCH</code>: bit=1 → <code>S_GOT1</code>; bit=0 → <code>S_GOT10</code></li>
    </ul>

<p>Output: <code>detected = '1'</code> exactly when <code>state = S_MATCH</code>, otherwise <code>'0'</code> —
    a pure function of state (Moore), so it belongs as a single concurrent assignment, not inside either process.
    Reset is synchronous, active-high, returning to <code>S_IDLE</code>.</p>` },
    {
      kind: "callout",
      tone: "warn",
      label: "TIMING REMINDER",
      html: `Because this is Moore, <code>detected</code> will read high starting the cycle <em>after</em> the third
      matching bit is clocked in — not the same cycle, like the Mealy example. The testbench checks it at exactly
      that point; if your simulation is one cycle "late" compared to what you expected, that's very likely why —
      it's not a bug, it's the defining behaviour of Moore output timing from section 3.3.`,
    },
    {
      kind: "fileRef",
      files: [
        { path: "modules/03-finite-state-machines/coursework/coursework_skeleton.vhd", note: "Skeleton to edit" },
        { path: "modules/03-finite-state-machines/coursework/coursework_tb.vhd", note: "Self-checking testbench (don't edit)" },
      ],
    },
    {
      kind: "code",
      file: "modules/03-finite-state-machines/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m03", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "reg", label: "state register process: resets to S_IDLE, otherwise advances to next_state" },
        { id: "next", label: "next-state process implements all 4 states x 2 input branches correctly" },
        { id: "output", label: "Moore output is a concurrent assignment, not inside a process" },
        { id: "testbench", label: "coursework_tb.vhd runs clean — all vectors report PASS" },
      ],
    },
    {
      kind: "solution",
      files: [
        "modules/03-finite-state-machines/solutions/coursework_solution.vhd",
      ],
      html: `<p>Reference solution on disk at: — try it yourself first.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH GOAL — OPTIONAL",
      html: `Add a <code>when others =></code> branch to the next-state case statement that forces a return to
      <code>S_IDLE</code> for any state value not explicitly handled — this is the "safe state machine" pattern
      from the theory tab. With only 4 declared states in a <code>type</code> enumeration there's no way to
      accidentally trigger it via simulation, but it's worth writing the habit into your fingers now, since it
      becomes genuinely protective once state encoding is chosen by the synthesis tool rather than guaranteed
      one-to-one with your enumeration.`,
    },
  ],

  quiz: [
    {
      q: "In the two-process FSM style this course uses, what is process 1 (the state register) responsible for?",
      options: [
        "Deciding what the next state should be based on inputs",
        "Only ever assigning `state` itself, on the clock edge, from `next_state` (or resetting it)",
        "Computing all of the FSM's outputs",
        "Both computing next_state and driving outputs",
      ],
      correct: 1,
    },
    {
      q: "A Moore machine's outputs are a function of:",
      options: [
        "The current state only",
        "The current inputs only",
        "Both the current state and the current inputs",
        "The previous state's outputs, delayed by two cycles",
      ],
      correct: 0,
    },
    {
      q: "Compared to an equivalent Moore machine, a Mealy machine's output typically:",
      options: [
        "Appears one clock cycle later",
        "Can appear in the same cycle as the input that triggers it, and often needs fewer states",
        "Is always slower and needs more states",
        "Cannot be implemented using a case statement",
      ],
      correct: 1,
    },
    {
      q: "Why does a combinational process need a default assignment (e.g. `output <= '0';`) before a case statement that doesn't cover every output on every branch?",
      options: [
        "Purely a style preference with no functional effect",
        "Without it, VHDL infers a latch to hold the signal's previous value on unhandled paths — usually not what's intended for control logic",
        "It's required syntax and the code won't compile otherwise",
        "It only matters for testbenches, never synthesizable RTL",
      ],
      correct: 1,
    },
    {
      q: "Why use an enumerated type (`type state_t is (S_A, S_B, ...)`) for FSM states instead of manually chosen std_logic_vector constants?",
      options: [
        "Enumerated types are required by the IEEE std_logic_1164 standard",
        "It's more readable, and lets Vivado choose the bit encoding (binary/one-hot/gray) at synthesis rather than committing to one by hand",
        "std_logic_vector constants can't be used inside a case statement",
        "There's no real difference — it's purely cosmetic",
      ],
      correct: 1,
    },
    {
      q: "(Stretch) What's the key trade-off between binary and one-hot state encoding?",
      options: [
        "One-hot is always strictly better and binary should never be used",
        "Binary uses fewer flip-flops (ceil(log2(N)) for N states) but often needs wider comparisons; one-hot uses one flip-flop per state (more registers) but each 'am I in state X?' check is a single bit — often faster on FPGAs, which have relatively abundant flip-flops",
        "Binary encoding is only legal for Moore machines; one-hot only for Mealy machines",
        "The two encodings always produce identical synthesized hardware, so the choice never matters",
      ],
      correct: 1,
    },
  ],
};

export default M03;
