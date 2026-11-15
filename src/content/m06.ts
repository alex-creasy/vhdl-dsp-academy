/* ============================================================
   Module 6 — Testbenches & Verification Fundamentals

   Generated from the legacy app.js by tools/migrate_module.py,
   then verified against the original by tools/verify_migration.py.
   Safe to hand-edit from here on; re-running the converter would
   overwrite it.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M06: ModuleInput = {
  id: "m06",
  index: 6,
  group: "FOUNDATIONS",
  title: "Testbenches & Verification Fundamentals",
  tagline: "Formalizing the testbench patterns you've already been using — plus two techniques that scale far better than hand-picked vectors.",

  theory: [
    {
      kind: "callout",
      tone: "foundation",
      label: "WONDERING WHY TESTING GETS ITS OWN MODULE? START HERE",
      html: `In software, testing often feels optional — ship it, see what breaks, patch it. Hardware doesn't offer that
      luxury: once a design is fabricated (or, for you, once it's genuinely relied upon), fixing a bug can mean a
      full re-spin costing real time and money, or in an FPGA's case at minimum a full re-synthesis and
      re-deployment cycle. <strong>Verification</strong> — proving a design does what it's supposed to, before it's
      trusted — is treated as a discipline in its own right in real hardware teams, often with as many engineers
      dedicated to verification as to design itself. Every testbench you've written since Module 3 has already been
      doing real verification work; this module is where that instinct gets named, examined, and deliberately
      strengthened rather than left as something you picked up by imitation.`,
    },
    { kind: "heading", level: 2, text: "6.1 — What you've already been doing, named properly" },
    { kind: "prose", html: `<p>Every testbench across Modules 3–5 followed the same shape: drive stimulus, wait, compare against an expected
    value, report PASS/FAIL, tally a running total, print a final summary. That shape has a name —
    <strong>self-checking testbench</strong> — and it's worth naming explicitly now that it's second nature, because
    this module is about deliberately levelling it up rather than introducing something unrelated.</p>` },
    {
      kind: "viz",
      viz: "testbenchFlow",
      config: {},
      title: "WHO DRIVES WHAT",
      caption: "The single most common early confusion: the testbench is the top level of a simulation, not the design. It generates the clock and every input; the DUT just reacts. This is why xsim elaborates the testbench, not your entity.",
    },
    { kind: "heading", level: 2, text: "6.2 — Exhaustive testing: when you can just check everything" },
    { kind: "prose", html: `<p>Every testbench so far picked a handful of hand-chosen vectors — reasonable, since e.g. a 4-bit adder has
    512 possible input combinations. But plenty of real components have a genuinely small input space. A 2-bit
    comparator has only 4×4 = 16 combinations total — small enough to test <strong>all of them</strong>, with a loop,
    rather than hoping your hand-picked cases caught every bug:</p>` },
    {
      kind: "code",
      name: "exhaustive_pattern.vhd",
      lang: "vhdl",
      source: `for ai in 0 to 3 loop
    for bi in 0 to 3 loop
        a <= std_logic_vector(to_unsigned(ai, 2));
        b <= std_logic_vector(to_unsigned(bi, 2));
        wait for 2 ns;
        -- compare DUT outputs against expected, for THIS exact combination
    end loop;
end loop;`,
    },
    { kind: "prose", html: `<p>This is strictly stronger than directed testing for small spaces — there's no possibility of an untested
    corner case, because there are no untested cases at all.</p>` },
    {
      kind: "callout",
      tone: "warn",
      label: "WHY THIS DOESN'T SCALE FOREVER",
      html: `The input space grows exponentially with bit width. A 32-bit adder has two 32-bit inputs — over 18 quintillion
      combinations, hopelessly beyond exhaustive simulation. Exhaustive testing is a tool for small, well-bounded
      components (comparators, small encoders, individual pipeline stages), not entire systems. For larger designs,
      directed testing (Module 3–3's approach) combined with careful corner-case selection remains the practical
      default — and at the professional end, dedicated frameworks like <strong>OSVVM</strong> and
      <strong>UVVM</strong> add constrained-random stimulus and functional coverage tracking on top of what you're
      learning here. Out of scope for this course, but worth knowing the names for when you're ready to go further.`,
    },
    { kind: "heading", level: 2, text: "6.3 — Golden models: functions as an independent reference" },
    { kind: "prose", html: `<p>So far, "expected" values have either been hardcoded (Module 3's adder test vectors) or computed inline with
    simple if/else logic. A <strong>golden model</strong> takes this further: an independently-written reference
    implementation — often just a VHDL <code>function</code> — that computes the correct answer, kept deliberately
    separate from both the DUT's logic and the loop that drives stimulus:</p>` },
    {
      kind: "code",
      name: "golden_model_pattern.vhd",
      lang: "vhdl",
      source: `function expected_gt(x, y : integer) return std_logic is
begin
    if x > y then return '1'; else return '0'; end if;
end function;

-- later, inside the stimulus process:
if gt = expected_gt(ai, bi) then
    -- PASS
end if;`,
    },
    { kind: "prose", html: `<p>This matters more as designs get more complex — once "the expected value" takes more than a line to compute,
    burying that logic inline in the stimulus loop makes the testbench hard to read and easy to get subtly wrong.
    A named function makes the "what should happen" logic testable and readable on its own.</p>` },
    { kind: "heading", level: 2, text: "6.4 — Functions vs procedures" },
    { kind: "prose", html: `<p>You've been using <code>procedure</code> since Module 3's <code>check(...)</code> helper — a block that can
    drive signals, call <code>report</code>, and generally cause side effects, but doesn't return a value. A
    <code>function</code> is the complementary tool: it <strong>must</strong> return a value, and by convention
    should be a pure calculation with no side effects — exactly what you want for a golden model. Neither is "more
    correct" than the other; they're suited to different jobs, and real testbenches use both.</p>` },
    { kind: "heading", level: 2, text: "6.5 — Assertion severities, properly" },
    { kind: "prose", html: `<p>Every testbench so far has used <code>severity error</code> for failures and <code>severity note</code> for
    the final summary — worth being explicit about what these actually do. VHDL defines four severity levels:
    <code>note</code>, <code>warning</code>, <code>error</code>, and <code>failure</code>. In Vivado's <code>xsim</code>,
    only <code>failure</code> halts the simulation by default — <code>error</code> prints prominently (and is what
    you've been using to flag a failed check) but simulation continues, which is exactly what you want: one failing
    vector shouldn't stop you from seeing whether the other 511 pass too.</p>` },
    { kind: "heading", level: 2, text: "6.6 — Worth knowing exists: file-based test vectors" },
    { kind: "prose", html: `<p>For genuinely large test sets, VHDL can read stimulus from a plain text file at simulation time, using
    <code>std.textio</code> (and, for reading <code>std_logic</code> values directly, the Vivado-supported extension
    <code>ieee.std_logic_textio</code>) — useful once your "test vectors" are really a recorded dataset (e.g. real
    audio samples for a filter) rather than something you'd want to hand-write into VHDL source. Not used in this
    course's examples, since it adds real syntactic complexity for limited benefit at this stage, but worth knowing
    the capability exists for when a DSP module later needs to feed a filter a long, realistic input signal.</p>` },
    {
      kind: "callout",
      tone: "stretch",
      label: "GOING FURTHER — ASSERT, COVERAGE, AND FORMAL METHODS",
      html: `<p style="margin-bottom:10px;"><strong>The <code>assert</code> statement, properly.</strong> Every testbench
      in this course writes its own if/else and calls <code>report ... severity error;</code> by hand — clear and
      explicit, good for learning, but VHDL actually has a dedicated <code>assert</code> statement that folds the
      condition and the report together:</p>`,
    },
    {
      kind: "code",
      name: "assert_syntax.vhd",
      lang: "vhdl",
      source: `assert (y_out = expected)
    report "Mismatch: got " & to_string(y_out)
    severity error;`,
    },
    { kind: "prose", html: `<p style="margin-bottom:10px;">Functionally near-identical to what this course's testbenches do manually — the
      condition is checked, and the report only fires if it's <strong>false</strong>. Once you're comfortable with
      the manual pattern (which forces you to think explicitly about pass/fail counting), switching to
      <code>assert</code> for terser checks is a natural next step.</p>

<p style="margin-bottom:10px;"><strong>Functional coverage.</strong> Exhaustive testing (4.2) guarantees every
      case was checked because there are few enough to enumerate. For larger designs, teams instead track
      <strong>coverage</strong> — did the test suite, across everything it ran, actually exercise the interesting
      corner cases (all four FSM states visited? overflow condition hit? both branches of every if taken?) — as a
      formal, measurable target, rather than trusting intuition that "enough" was tested. OSVVM and UVVM (mentioned
      above) both provide coverage-tracking constructs for exactly this.</p>

<p style="margin-bottom:0;"><strong>Formal verification.</strong> Beyond simulation entirely: tools exist
      (Property Specification Language / PSL, SystemVerilog Assertions and equivalents, and dedicated formal model
      checkers) that mathematically prove a property holds for <em>all</em> possible inputs and states — not "we
      simulated a lot of cases," but "this is provably true, full stop." Genuinely valuable for safety-critical
      designs and subtle protocol properties (like Module 23's AXI-Stream handshake rules), and a natural next step
      once simulation-based verification feels comfortable.</p>

    </div>` },
    { kind: "heading", level: 2, text: "6.7 — Delta cycles, and the 1 ns you keep writing" },
    {
      kind: "prose",
      html: `<p>Every testbench in this course does the same thing after a clock edge:</p>`,
    },
    {
      kind: "code",
      name: "the idiom you have been using since Module 3",
      lang: "vhdl",
      source: `wait until rising_edge(clk);
wait for 1 ns;                -- why?
if to_integer(signed(y_out)) = expected(i) then`,
    },
    {
      kind: "prose",
      html: `<p>That second wait is not superstition and it is not about real hardware timing. It exists because of
      how a VHDL simulator actually works, which is the one piece of the language most people use for years without
      ever being told.</p>
      <p><strong>A signal assignment does not assign.</strong> It <em>schedules</em>. When a process executes
      <code>y &lt;= x;</code>, nothing about <code>y</code> changes at that moment — a future value is queued. The
      process keeps running, and every subsequent read of <code>y</code> in that same execution still sees the
      <em>old</em> value.</p>`,
    },
    {
      kind: "callout",
      tone: "foundation",
      label: "The two-phase loop",
      html: `<p>At a given simulation time the simulator repeats two phases until nothing more changes:</p>
      <ol>
        <li><strong>Execute</strong> every process that has been woken, letting them schedule new signal values.
        No signal changes during this phase.</li>
        <li><strong>Update</strong> all scheduled signals at once, and wake any process sensitive to one that
        actually changed.</li>
      </ol>
      <p>One pass through both phases is a <strong>delta cycle</strong>. Simulation time does not advance. Only
      when a pass produces no further changes does the clock move on to the next real timestamp.</p>`,
    },
    {
      kind: "prose",
      html: `<p>So when <code>wait until rising_edge(clk)</code> returns, you are standing at the start of that
      edge's <em>first</em> delta. The DUT's clocked processes have been woken but their assignments have not landed
      yet. Read <code>y_out</code> now and you get the value from <em>before</em> the edge.</p>
      <p><code>wait for 1 ns</code> steps past all of it. Any small delay would do — the point is to arrive after
      the dust has settled rather than during. This is also exactly why the analysis machinery in the DSP modules
      samples the output slightly after each edge and the input <em>on</em> it: a flip-flop captures what is
      present at the edge and presents its result just after, and those are two different instants.</p>`,
    },
    {
      kind: "callout",
      tone: "note",
      label: "Why swapping two signals just works",
      html: `<p>Inside a clocked process, <code>a &lt;= b; b &lt;= a;</code> swaps them. Both right-hand sides are
      read during the execute phase, before either update lands, so each gets the other's old value. In a language
      where assignment were immediate this would need a temporary. Written with <em>variables</em> instead it would
      need one too — which is the whole signal-versus-variable distinction, stated in terms of the scheduler
      rather than as a rule to memorise.</p>`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "wait for 0 ns is not a no-op",
      html: `<p>It advances exactly one delta cycle: it lets pending updates land without moving simulation time.
      Occasionally that is precisely what you want. More often, seeing it in code is a sign someone was fighting
      the scheduler rather than understanding it — and a combinational loop that keeps scheduling itself will spin
      through deltas forever at one timestamp, which the simulator reports as an iteration-limit error rather than
      a hang.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "Try this yourself",
      html: `<p>In any example's testbench, delete the <code>wait for 1 ns</code> and re-run. Every check that reads
      a registered output will now compare against the previous cycle's value, and a correct design will report
      failures that look exactly like an off-by-one in the DUT. That is worth seeing once, because it is the same
      shape as a real bug you will eventually chase.</p>`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "Where this bit this very course",
      html: `<p>Every testbench here ends with a tally — <code>ALL TESTS PASSED (3/3)</code>. Those counters were
      originally <em>signals</em>, and where a testbench ran three checks back to back with no <code>wait</code>
      between them, all three increments scheduled in the same process execution. All three read the same
      pre-update count, all three wrote the same value, and only the last one survived. Seventeen testbenches
      cheerfully announced <code>1/1</code>.</p>
      <p>The verdict was never wrong — <code>fail_count = 0</code> is still false if anything failed, so nothing
      passed that should not have. It was only the <em>reporting</em>, which is exactly why nobody noticed for
      months. The counters are now variables, and <code>tools/verify_exercises.py</code> checks for it, but the
      general lesson is the one from Module 4: a signal assigned twice in one process execution keeps the second
      value, not the sum.</p>`,
    },
    {
      kind: "viz",
      viz: "checkTooEarly",
      config: {},
      title: "ANIMATED — CHECKING BEFORE THE DESIGN HAS RUN",
      caption: "The design is a single inverter and it is correct. Step through the log with the wait switched off: four of six checks fail, and two pass only because consecutive answers happen to match. Switch the wait on and every check reads the answer to its own input.",
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — Exhaustive testing with nested loops" },
    { kind: "prose", html: `<p>A small 2-bit comparator (<code>eq</code>/<code>gt</code>/<code>lt</code> outputs), tested across
    <strong>all 16</strong> input combinations rather than a hand-picked subset.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/06-testbenches-verification/examples/comparator2.vhd", note: "DUT" },
        { path: "modules/06-testbenches-verification/examples/ex1_comparator2_exhaustive_tb.vhd", note: "Testbench" },
      ],
    },
    { kind: "code", file: "modules/06-testbenches-verification/examples/comparator2.vhd", lang: "vhdl" },
    { kind: "run", exercise: "ex1_comparator_exhaustive", label: "Simulate this example" },
    { kind: "heading", level: 2, text: "Example 2 — Same test, refactored with golden-model functions" },
    { kind: "prose", html: `<p>Identical coverage, same DUT — but the expected-value logic is now three named functions instead of inline
    if/else, directly demonstrating the golden-model pattern from the theory above.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/06-testbenches-verification/examples/ex2_comparator2_function_tb.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex2_comparator2_function_tb.vhd (excerpt)",
      lang: "vhdl",
      source: `function expected_gt(x, y : integer) return std_logic is
begin
    if x > y then return '1'; else return '0'; end if;
end function;

-- ... expected_eq and expected_lt defined the same way ...

-- inside the stimulus loop:
if eq = expected_eq(ai, bi) and gt = expected_gt(ai, bi) and lt = expected_lt(ai, bi) then
    -- PASS
end if;`,
    },
    { kind: "run", exercise: "ex2_comparator_function", label: "Simulate this example" },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — Write an Exhaustive, Golden-Model Testbench" },
    { kind: "prose", html: `<p><strong>Target time: ~30 minutes.</strong> The roles are reversed from every previous module: the DUT is
    already given, complete and correct. Your job is to write the <em>testbench</em>, combining both of this
    module's techniques.</p>` },
    { kind: "heading", level: 2, text: "Spec" },
    { kind: "prose", html: `<p>The DUT, <code>priority_encoder4</code>, is a 4-to-2 priority encoder: given a 4-bit input <code>d</code>,
    it outputs a 2-bit <code>code</code> (the index of the highest-priority set bit, where bit 3 has the highest
    priority) and a <code>valid</code> flag (high if any bit of <code>d</code> is set). It's fully implemented —
    read it, don't edit it.</p>

<p>Write <code>coursework_tb_skeleton.vhd</code> so it:</p>

<ol>
      <li>Loops over all 16 possible values of <code>d</code> (0 to 15) — exhaustive, not hand-picked.</li>
      <li>Computes the expected <code>(code, valid)</code> pair via a golden-model <code>function</code>, written
      independently from the DUT's own if/else chain (don't just copy its logic verbatim — write it your own way,
      e.g. a different branch order, to keep it a genuine independent check).</li>
      <li>Compares, reports PASS/FAIL per vector, and prints a final summary — same pattern as every previous
      module's testbenches.</li>
    </ol>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/06-testbenches-verification/coursework/priority_encoder4.vhd", note: "Given, complete DUT" },
        { path: "modules/06-testbenches-verification/coursework/coursework_tb_skeleton.vhd", note: "Skeleton to edit (this is the testbench you're writing)" },
      ],
    },
    {
      kind: "code",
      file: "modules/06-testbenches-verification/coursework/coursework_tb_skeleton.vhd",
      name: "coursework_tb_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m06", label: "Simulate your testbench against the given DUT" },
    {
      kind: "checklist",
      items: [
        { id: "function", label: "golden-model function written independently of the DUT's own logic" },
        { id: "loop", label: "loop covers all 16 combinations of d, not a hand-picked subset" },
        { id: "report", label: "PASS/FAIL reported per vector, with a final pass/fail summary" },
        { id: "allpass", label: "all 16 vectors report PASS against the given DUT" },
      ],
    },
    {
      kind: "solution",
      files: [
        "modules/06-testbenches-verification/solutions/coursework_tb_solution.vhd",
      ],
      html: `<p>Reference solution on disk at: — try writing your own first.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH GOAL — OPTIONAL",
      html: `Rewrite your checking logic using VHDL's <code>assert</code> statement (section 4's "going further" callout)
      instead of your own if/else + report. Functionally identical, but worth doing once so the two styles feel
      equally natural — real codebases use both, and being able to read either fluently matters more than which
      one you personally default to.`,
    },
  ],

  quiz: [
    {
      q: "What's the main advantage of exhaustive testing (looping over every input combination) versus a handful of hand-picked vectors?",
      options: [
        "It removes the need for a golden model, since the DUT becomes its own reference",
        "It applies only to clocked designs, where the reachable state space is bounded",
        "Every input combination is checked, not only the ones the author thought of",
        "It runs faster, because one loop avoids the setup a directed test repeats",
      ],
      correct: 2,
      explain:
        "A loop over every input combination checks cases the author would never have thought to pick, which is where bugs hide: the carry into the top bit, the all-ones input, the corner nobody considered. It still needs a golden model to say what each answer should be; the DUT cannot check itself. Speed is not the point, since an exhaustive run is usually far longer than a few directed vectors.",
    },
    {
      q: "In a VHDL testbench, what is a 'golden model'?",
      options: [
        "A reference clock the testbench distributes to every instantiated component",
        "The DUT's own netlist after synthesis, compared back against its RTL behaviour",
        "A vendor IP core instantiated beside the DUT to cross-check its outputs",
        "An independently written reference implementation used to compute expected results",
      ],
      correct: 3,
      explain:
        "A golden model is a second, independent description of what the design should do, usually written in plain behavioural VHDL (integers, no hardware detail), and the testbench compares the DUT's outputs against it. It has to be independent: comparing the DUT with its own synthesised netlist only shows that synthesis preserved the behaviour, bugs included, not that the behaviour was right.",
    },
    {
      q: "Based on how they've been used across this course, what's the practical difference between a `function` and a `procedure`?",
      options: [
        "They are interchangeable, and which keyword you use is purely a matter of house style",
        "Functions are a testbench-only construct, and synthesis tools reject them in RTL",
        "A procedure may be called inside a process; a function may only be called concurrently",
        "A function returns a value and avoids side effects; a procedure may drive signals",
      ],
      correct: 3,
      explain:
        "A function computes and returns one value from its arguments, has no side effects, and is used inside an expression. A procedure is called as a statement and can have out and inout parameters, so it can drive signals and wait, which is why testbench helpers that apply a stimulus and wait are procedures. Both can be called inside processes, and pure functions are synthesisable and common in RTL, for example to compute widths.",
    },
    {
      q: "Why does exhaustive testing become impractical for many real designs?",
      options: [
        "An exhaustive run cannot use a golden model, so every expected value is hand-written",
        "The input space grows exponentially with width: one 32-bit operand is 4 billion cases",
        "Simulators discard results once a single run exceeds a few million events",
        "VHDL loop bounds must be static, which caps how many iterations a testbench can run",
      ],
      correct: 1,
      explain:
        "Each extra input bit doubles the number of combinations, so a single 32-bit operand already has 2^32, about 4.3 billion, cases, and two 32-bit operands have 2^64, far more than any simulator can run. The language does not limit this; loop bounds can be as large as you like and golden models work fine. The cost is time, which is why large designs fall back on random and coverage-driven testing.",
    },
    {
      q: "Which VHDL assertion severity level actually halts an xsim simulation by default?",
      options: [
        "note",
        "error",
        "warning",
        "failure",
      ],
      correct: 3,
      explain:
        "By default xsim stops the simulation on an assertion of severity failure; note, warning and error print a message and let the run continue. error is the tempting answer because it sounds fatal, but a testbench that reports a mismatch with severity error keeps running and can still end looking like a clean finish. Use failure (or std.env.stop or finish) where the run really must stop.",
    },
    {
      q: "(Stretch) What is 'functional coverage' as used in verification methodologies like OSVVM/UVVM?",
      options: [
        "The proportion of a design's logic that was successfully placed and routed",
        "The proportion of the source text the simulator executed during the run",
        "Another name for exhaustive testing, used when the input space is small enough",
        "A measurable record of which interesting scenarios were actually exercised",
      ],
      correct: 3,
      explain:
        "Functional coverage records which scenarios you care about actually happened during the run, such as a full FIFO, a back-to-back write and read, or each opcode, usually as bins that fill up as the test proceeds. It answers whether the test exercised the cases that matter. Code coverage, the fraction of source lines executed, is a different and weaker measure: a line can run without the interesting combination ever occurring.",
    },
  ],
};

export default M06;
