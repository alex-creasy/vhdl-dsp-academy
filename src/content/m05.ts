/* ============================================================
   Module 5 — Finite State Machines (Moore & Mealy)

   Generated from the legacy app.js by tools/migrate_module.py,
   then verified against the original by tools/verify_migration.py.
   Safe to hand-edit from here on; re-running the converter would
   overwrite it.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M05: ModuleInput = {
  id: "m05",
  index: 5,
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
    { kind: "heading", level: 2, text: "5.1 — What an FSM actually is in VHDL" },
    { kind: "prose", html: `<p>A finite state machine is nothing exotic: it's a register (Module 4's clocked process) holding "which state
    are we in," plus combinational logic that decides the next state and the outputs. Everything you need is already
    in your toolkit — this module is really about a specific, very common <em>way of organising</em> the processes
    you already know how to write.</p>` },
    { kind: "heading", level: 2, text: "5.2 — Two-process style" },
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
    { kind: "heading", level: 2, text: "5.3 — Moore: output is a function of state only" },
    { kind: "prose", html: `<p>In a <strong>Moore</strong> machine, outputs depend <em>only</em> on the current state — never directly on
    inputs. This means outputs can be written as a simple concurrent assignment outside any process, exactly like
    Module 3's dataflow style:</p>` },
    {
      kind: "code",
      name: "moore_output.vhd",
      lang: "vhdl",
      source: `some_output <= '1' when state = S_MATCH else '0';`,
    },
    { kind: "prose", html: `<p>Because the output is purely registered state, it's glitch-free and stable for the entire clock period — but
    it also means the output can only ever change the cycle <em>after</em> the state that produces it is reached.</p>` },
    { kind: "heading", level: 2, text: "5.4 — Mealy: output is a function of state AND input" },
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
    { kind: "heading", level: 2, text: "5.5 — Common trap: forgetting a default assignment" },
    { kind: "prose", html: `<p>Look again at the <code>some_output &lt;= '0';</code> line right at the top of the Mealy process above,
    before the <code>case</code>. If a signal isn't assigned on every possible path through a combinational process,
    VHDL infers a <strong>latch</strong> to hold its previous value on the paths where it wasn't touched — almost
    always not what you intended for control logic like this. The fix is the same instinct as Module 3's sensitivity
    list warning: give every output a default value at the top of the process, then let the case/if statements
    override it only where needed.</p>` },
    { kind: "heading", level: 2, text: "5.6 — VHDL-2008 enumerated types for state" },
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
      (section 5.6) rather than hardcoding an encoding by hand is usually the right call precisely because this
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
    would gate each transition behind a timer, which you now have everything you need to add yourself using Module 4's counter). The point here is purely the two-process structure and the concurrent Moore outputs.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/05-finite-state-machines/examples/ex1_traffic_light_moore.vhd", note: "On disk at" },
      ],
    },
    { kind: "code", file: "modules/05-finite-state-machines/examples/ex1_traffic_light_moore.vhd", lang: "vhdl" },
    { kind: "heading", level: 2, text: "Example 2 — Mealy overlapping \"101\" detector" },
    { kind: "prose", html: `<p>Watches a serial bit stream and asserts <code>detected</code> the same cycle it sees a bit complete the
    pattern "101" — including overlapping matches (e.g. the stream "10101" matches twice: bits 1-3 and bits 3-5).</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/05-finite-state-machines/examples/ex2_mealy_101_detector.vhd", note: "On disk at" },
      ],
    },
    { kind: "code", file: "modules/05-finite-state-machines/examples/ex2_mealy_101_detector.vhd", lang: "vhdl" },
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
    {
      kind: "callout",
      tone: "note",
      label: "USING GHDL? THE STATE IS NOT IN THIS WAVEFORM",
      html: `With GHDL, the in-app waveform comes from a VCD file, and VCD has no enumerated types. So
      <code>state</code> and <code>next_state</code>, the signals this module is about, are simply missing
      from it: you will see <code>clk</code>, <code>reset</code>, <code>bit_in</code> and <code>detected</code>,
      and nothing else. GHDL also writes a <code>.ghw</code> file next to the VCD, which holds every VHDL type;
      open it in GTKWave to watch the state change. Vivado's own waveform viewer shows the state directly.
      A quick alternative: temporarily add a <code>std_logic_vector</code> debug signal driven from the state
      (for example with a <code>case</code>) and it will appear in the VCD.`,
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
      it's not a bug, it's the defining behaviour of Moore output timing from section 5.3.`,
    },
    {
      kind: "fileRef",
      files: [
        { path: "modules/05-finite-state-machines/coursework/coursework_skeleton.vhd", note: "Skeleton to edit" },
        { path: "modules/05-finite-state-machines/coursework/coursework_tb.vhd", note: "Self-checking testbench (don't edit)" },
      ],
    },
    {
      kind: "code",
      file: "modules/05-finite-state-machines/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m05", label: "Simulate your coursework attempt" },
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
        "modules/05-finite-state-machines/solutions/coursework_solution.vhd",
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
        "Computing every output the machine drives, from the state it is currently in",
        "Assigning `state` and nothing else, on the clock edge, from `next_state` or reset",
        "Both choosing the next state and driving the outputs, in one clocked block",
        "Working out which state should come next, from the current state and inputs",
      ],
      correct: 1,
      explain:
        "The register process is the only place `state` is assigned: on each rising edge it copies `next_state` in, or loads the reset state. Choosing the next state and driving the outputs both live in the combinational process, which keeps the register a plain bank of flip-flops and the logic easy to read on its own.",
    },
    {
      q: "A Moore machine's outputs are a function of:",
      options: [
        "The previous state, delayed by two clock cycles",
        "The current state only",
        "The current inputs only",
        "The current state and the current inputs together",
      ],
      correct: 1,
      explain:
        "In a Moore machine the outputs are decoded from the state register alone, so they change only just after a clock edge and cannot follow a glitch on an input. If an input appears in an output's expression, the machine is Mealy.",
    },
    {
      q: "Compared to an equivalent Moore machine, a Mealy machine's output typically:",
      options: [
        "Is slower and needs more states, since inputs must be decoded twice",
        "Arrives in the same cycle as the input that causes it, often with fewer states",
        "Cannot be written with a case statement, requiring if/elsif chains instead",
        "Arrives one clock cycle later, because the output is registered state",
      ],
      correct: 1,
      explain:
        "A Mealy output reads the inputs directly, so it can respond in the same cycle the input arrives, and one state can give different outputs for different inputs, which often saves states. The price is a combinational path from input to output: it can glitch, and it lengthens the timing path.",
    },
    {
      q: "Why does a combinational process need a default assignment (e.g. `output <= '0';`) before a case statement that doesn't cover every output on every branch?",
      options: [
        "Without it a latch is inferred, holding the old value on the unhandled paths",
        "It matters only in testbenches, where unassigned signals default to 'U'",
        "It is a style preference, and synthesis produces the same logic either way",
        "The code will not compile, because every branch must assign every signal",
      ],
      correct: 0,
      explain:
        "In a combinational process, a path that leaves a signal unassigned means \"keep the old value\", and only storage can do that, so synthesis infers a latch. The code compiles and simulates without complaint; in simulation you simply see the signal hold its value. A default at the top of the process gives every path a value.",
    },
    {
      q: "Why use an enumerated type (`type state_t is (S_A, S_B, ...)`) for FSM states instead of manually chosen std_logic_vector constants?",
      options: [
        "It reads better, and lets synthesis pick binary, one-hot or gray encoding",
        "There is no real difference; the choice is cosmetic and affects only style",
        "IEEE std_logic_1164 requires enumerated types for any state machine",
        "A std_logic_vector constant cannot legally appear in a case statement branch",
      ],
      correct: 0,
      explain:
        "An enumerated type names the states and leaves their bit patterns to the synthesis tool, which can then choose binary, one-hot or Gray (Vivado's FSM_ENCODING attribute overrides its choice). Hand-picked std_logic_vector constants are perfectly legal, even in case branches, but they fix the encoding and the waveform shows bit patterns instead of names.",
    },
    {
      q: "(Stretch) What's the key trade-off between binary and one-hot state encoding?",
      options: [
        "Binary uses fewer flip-flops but wider decoding; one-hot spends flops to save it",
        "Both encodings synthesise to identical hardware, so the choice never matters",
        "One-hot is strictly better on every metric, so binary is effectively obsolete",
        "Binary encoding is valid only for Moore machines, one-hot only for Mealy ones",
      ],
      correct: 0,
      explain:
        "Binary needs ceil(log2 N) flip-flops, but every \"am I in state k?\" test decodes several bits. One-hot spends N flip-flops, one per state, so that test is a single bit. FPGAs have flip-flops to spare, which is why tools often pick one-hot for small and medium state machines.",
    },
  ],
};

export default M05;
