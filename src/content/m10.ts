/* ============================================================
   Module 10 — MAC Units & Pipelining

   Generated from the legacy app.js by tools/migrate_module.py,
   then verified against the original by tools/verify_migration.py.
   Safe to hand-edit from here on; re-running the converter would
   overwrite it.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M10: ModuleInput = {
  id: "m10",
  index: 10,
  group: "DSP CORE",
  title: "MAC Units & Pipelining",
  tagline: "The single building block behind every FIR tap, correlator, and matrix multiply — plus the throughput/latency trade-off that shapes how fast any of it can actually run.",

  theory: [
    { kind: "heading", level: 2, text: "10.1 — What a MAC is, and why it's everywhere" },
    { kind: "prose", html: `<p>A <strong>multiply-accumulate</strong> unit does exactly what it says: <code>acc &lt;= acc + (a * b)</code>,
    a running sum of products. It sounds almost too simple to name — but it's the literal foundation of FIR filters
    (this module leads directly into Module 11), correlators, matrix multiplication, and most of digital signal
    processing generally. It matters enough to FPGA design specifically that AMD/Xilinx devices — including your
    Zynq UltraScale+ — dedicate hard silicon blocks (<strong>DSP48 slices</strong>) purely to fast multiply-accumulate,
    rather than making you build one from general logic fabric every time.</p>` },
    { kind: "heading", level: 2, text: "10.2 — A basic MAC, and generics" },
    { kind: "prose", html: `<p>This module introduces <code>generic</code> — a way to parameterize an entity's port widths (and other
    values) at instantiation time, rather than hardcoding them:</p>` },
    {
      kind: "code",
      name: "generic_syntax.vhd",
      lang: "vhdl",
      source: `entity mac_unit is
    generic (
        DATA_WIDTH : integer := 8;   -- default value, can be overridden
        ACC_WIDTH  : integer := 24
    );
    port (
        a, b : in  std_logic_vector(DATA_WIDTH-1 downto 0);  -- ports can reference generics
        acc  : out std_logic_vector(ACC_WIDTH-1 downto 0)
    );
end entity mac_unit;`,
    },
    { kind: "prose", html: `<p>This is the realistic way to write reusable DSP building blocks — a real design might need an 8-bit MAC in
    one place and a 16-bit MAC elsewhere; generics let one entity serve both without duplicating code.</p>

<p>Accumulator width deserves its own comment: rather than saturating every single cycle (like Module 9's
    adder), the standard MAC approach is to just make the accumulator <strong>generously wide</strong> — wide enough
    that overflow essentially can't happen for however many terms you realistically expect to sum. This is exactly
    why real DSP48 accumulators are commonly 48 bits: massive headroom, overflow handling becomes a non-issue by
    design rather than something to actively manage every cycle.</p>` },
    { kind: "heading", level: 2, text: "10.3 — Why pipeline at all: the timing motivation" },
    { kind: "prose", html: `<p>A combinational chain — multiply, then add, all within one clock cycle — has a propagation delay: the time
    it takes a change at the inputs to settle at the output. The clock period must be at least that long, or the
    circuit won't work reliably (this is exactly what Vivado's timing reports are checking). A longer combinational
    chain forces a longer clock period, i.e. a lower maximum clock frequency. <strong>Pipelining</strong> breaks a
    long combinational chain into shorter stages, each separated by a register — each stage now only needs to settle
    within a (shorter) single clock period, which lets you clock the whole design faster.</p>` },
    {
      kind: "callout",
      tone: "foundation",
      label: "FOUNDATIONS: WHERE \"PROPAGATION DELAY\" ACTUALLY COMES FROM",
      html: `Every gate — an AND, a multiplier, an adder's carry chain — is built from transistors that take a small but
      nonzero amount of time to switch state once their inputs change. Chain enough gates together (a multiplier
      feeding an adder feeding another adder, say) and those small delays add up along the longest path the signal
      travels, called the <strong>critical path</strong>. A clock edge can only safely capture a new result once
      every gate on that path has finished switching — ask for a faster clock than the critical path allows, and a
      register can latch a value that hasn't finished settling yet, exactly the kind of failure Vivado's static
      timing analysis is checking for before you ever touch real hardware. Pipelining doesn't make the transistors
      switch faster; it just shortens how many of them sit on the path between one register and the next.`,
    },
    { kind: "heading", level: 2, text: "10.4 — The trade-off: throughput vs latency" },
    { kind: "prose", html: `<p>Pipelining is not free. Splitting multiply-then-add into two registered stages means a given input's result
    doesn't appear until 2 clock edges later, not 1 — <strong>latency</strong> (time from input to that specific
    result) goes up. What you gain is <strong>throughput</strong>: once the pipeline is full, a NEW result still
    emerges every single clock cycle, regardless of how many stages deep the pipeline is. Latency and throughput are
    genuinely different things, and this is the concrete case where that distinction stops being abstract:</p>` },
    {
      kind: "viz",
      viz: "pipeline",
      config: {},
      title: "ANIMATED — LATENCY vs THROUGHPUT, SIDE BY SIDE",
      caption: "Both rows are fed the same inputs A, B, C… every cycle. Watch how the pipelined version's results appear 2 cycles later than the unpipelined one (that's latency) — but once running, both still produce one new result per cycle (that's throughput, unchanged).",
    },
    {
      kind: "callout",
      tone: "note",
      label: "CONCRETE EXAMPLE",
      html: `A 2-stage pipelined MAC: input presented at cycle N produces its result at cycle N+2 (latency = 2 cycles).
      But if you feed it a NEW input every single cycle, you still get one NEW result every single cycle once the
      pipeline fills — the throughput is 1 result/cycle, identical to the unpipelined version's throughput, just
      shifted later in time. This module's Example 2 testbench makes this literally observable.`,
    },
    { kind: "heading", level: 2, text: "10.5 — Control signals must travel WITH the data" },
    { kind: "prose", html: `<p>Once you split a MAC into stages, a subtlety appears: if <code>enable</code> should gate whether a given
    product gets accumulated, you can't just check the CURRENT value of <code>enable</code> at the accumulate
    stage — by the time a product reaches that stage, the enable that mattered was whatever it was back when THAT
    product entered the pipeline, cycles ago. The fix is to pipeline the control signal alongside the data,
    registering it at every stage the data itself passes through:</p>` },
    {
      kind: "code",
      name: "control_pipelining.vhd",
      lang: "vhdl",
      source: `-- stage 1
product_reg   <= product_comb;
enable_stage1 <= enable;   -- travels WITH product_comb, not independently

-- stage 2 (later cycle) — checks the PIPELINED copy, not the raw input
if enable_stage1 = '1' then
    acc_i <= acc_i + resize(product_reg, ACC_WIDTH);
end if;`,
    },
    { kind: "prose", html: `<p>This exact idea — a control signal delayed in lockstep with the data it describes — reappears, formalized,
    as this module's coursework (<code>valid_in</code>/<code>valid_out</code>), and again later as AXI4-Stream's
    <code>tvalid</code> in Module 23. It's one of the most reused patterns in real streaming hardware design.</p>` },
    {
      kind: "callout",
      tone: "stretch",
      label: "GOING FURTHER — WHAT A REAL DSP48 SLICE ADDS",
      html: `<p style="margin-bottom:10px;">This module's MAC is deliberately generic RTL — Vivado's synthesis will map it
      onto DSP48 slices automatically when the widths and structure look right, but a real DSP48E2 (on your Zynq
      UltraScale+) is considerably richer than "multiplier + adder":</p>
      <p style="margin-bottom:10px;"><strong>A built-in pre-adder.</strong> Many DSP48 use cases (FIR filters with
      symmetric coefficients being the classic one — see Module 11 and its Module 32 follow-up) add two samples
      together <em>before</em> multiplying by a shared coefficient. The DSP48 has a dedicated adder ahead of the
      multiplier silicon specifically for this, at effectively no extra resource cost over a plain multiply.</p>
      <p style="margin-bottom:10px;"><strong>Internal pipeline registers.</strong> The slice itself has several
      optional register stages built in (input, multiply, and output stages) — inferring them correctly, rather than
      adding your own external registers that duplicate them, is what lets a design actually hit the DSP48's rated
      maximum clock frequency instead of silently falling back to slower general fabric plus a separate register.</p>
      <p style="margin-bottom:0;"><strong>Cascade paths.</strong> Adjacent DSP48 slices can chain their accumulators
      directly, slice-to-slice, without routing back through general fabric — the mechanism behind how a long FIR
      filter's summing chain (Module 11) stays fast even with dozens of taps. Vivado's synthesis report (or the
      Schematic view, post-synthesis) will tell you whether your design actually inferred DSP48 primitives or fell
      back to LUT-based logic — worth checking once you're past the "does it simulate correctly" stage.</p>`,
    },
    { kind: "heading", level: 2, text: "10.9 \u2014 Where you round, and what it costs" },
    {
      kind: "prose",
      html: `<p>A MAC chain gives you a choice nobody makes deliberately: round each product back to the data
      width as you go, or accumulate everything at full width and round once at the end.</p>
      <p>The second is free and the first is not, and the difference is larger than it sounds. Each rounding adds
      an independent error of the same size, and independent errors add in <em>power</em> \u2014 so
      <code>N</code> roundings is <code>N</code> times the noise power, which is
      <code>10&middot;log10(N)</code> dB of dynamic range gone.</p>`,
    },
    {
      kind: "viz",
      viz: "noiseBudget",
      config: {},
      title: "INTERACTIVE \u2014 THE DYNAMIC RANGE BUDGET",
      caption:
        "Toggle 'round every product' and watch the usable range fall. At 32 taps it is 15 dB \u2014 two and a " +
        "half bits, given away for nothing, because the wide accumulator that would have avoided it was already " +
        "inside the DSP block.",
    },
    {
      kind: "callout",
      tone: "warn",
      label: "The cheapest dB in DSP",
      html: `<p>32 taps costs <strong>15.1 dB</strong> if you round every product. 128 taps costs
      <strong>21.1 dB</strong>, which is three and a half bits. And the fix is not an optimisation, it is simply
      declining to do something: keep the accumulator wide, round at the end.</p>
      <p style="margin-bottom:0">A DSP48 has a 48-bit accumulator precisely so this is free. Rounding early is
      paying for a feature and then choosing not to use it.</p>`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — A basic, unpipelined MAC" },
    { kind: "prose", html: `<p>Multiply and accumulate both happen within one clock cycle. Generic-parameterized data and accumulator
    widths; full precision kept in the accumulator (no rounding of intermediate products — accumulate exact, round
    once at the end if you ever need to).</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/10-mac-pipelining/examples/ex1_mac_unit.vhd", note: "On disk at" },
      ],
    },
    { kind: "code", file: "modules/10-mac-pipelining/examples/ex1_mac_unit.vhd", lang: "vhdl" },
    { kind: "heading", level: 2, text: "Example 2 — The same MAC, pipelined into 2 stages" },
    { kind: "prose", html: `<p>Identical interface and eventual result — multiply and accumulate now happen in separate registered stages.
    See the code's comments for the known simplification around how <code>clear</code> interacts with a value
    already "in flight."</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/10-mac-pipelining/examples/ex2_mac_unit_pipelined.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex2_mac_unit_pipelined.vhd (structure)",
      lang: "vhdl",
      source: `stage1: process (clk)
begin
    if rising_edge(clk) then
        product_reg   <= product_comb;
        enable_stage1 <= enable;   -- control signal travels with the data
    end if;
end process stage1;

stage2: process (clk)
begin
    if rising_edge(clk) then
        if clear = '1' then
            acc_i <= (others => '0');
        elsif enable_stage1 = '1' then
            acc_i <= acc_i + resize(product_reg, ACC_WIDTH);
        end if;
    end if;
end process stage2;`,
    },
    { kind: "run", exercise: "ex2_mac_pipelined", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "WHAT THE TESTBENCH ACTUALLY PROVES",
      html: `This example's testbench doesn't just check the final total — it checks that <code>acc</code> is still 0
      immediately after the first real input is presented (the result hasn't arrived yet), and only reflects that
      input 2 clock edges later. That's the throughput/latency distinction from the theory, made into something you
      can watch pass or fail.`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH — TRY THIS YOURSELF",
      html: `Extend Example 2 into a 3-stage pipeline (split multiply, then a partial add, then a final accumulate) and
      re-derive the latency by hand before you simulate — if 2 stages meant results arrive 2 cycles after their
      input, how many cycles should 3 stages take? Update the testbench's expected timing to match your prediction,
      then confirm the simulation agrees. Throughput, notably, should be completely unchanged at 1 result/cycle no
      matter how many stages you add — that invariant is the whole point of pipelining.`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — Pipelined MAC with a valid_in / valid_out Handshake" },
    { kind: "prose", html: `<p><strong>Target time: ~30 minutes.</strong> Extends Example 2's control-signal-pipelining idea one step
    further: instead of just gating accumulation with a pipelined <code>enable</code>, expose a proper
    <code>valid_out</code> — a registered signal telling downstream logic exactly when <code>acc</code> reflects a
    fresh accumulation.</p>` },
    { kind: "heading", level: 2, text: "Spec" },
    { kind: "prose", html: `<p>Stage 1 is given, complete, and identical in shape to Example 2. Fill in Stage 2:</p>

<ul>
      <li>On <code>clear = '1'</code>: reset both the accumulator AND <code>valid_out</code> to their zero states.</li>
      <li>Otherwise, if <code>valid_stage1 = '1'</code>: accumulate the pipelined product, same as Example 2's <code>enable_stage1</code>.</li>
      <li><code>valid_out</code> should <strong>always</strong> be updated to mirror <code>valid_stage1</code>'s
      value — regardless of whether it's '1' or '0' — every single cycle. This unconditional propagation is exactly
      what makes it a correctly pipelined, 2-cycle-delayed copy of <code>valid_in</code>, rather than something that
      only sometimes updates.</li>
    </ul>` },
    {
      kind: "callout",
      tone: "note",
      label: "WHY THIS MATTERS BEYOND THIS EXERCISE",
      html: `A valid signal pipelined in lockstep with its data is precisely the convention AXI4-Stream's
      <code>tvalid</code> uses (Module 23). Getting comfortable with it here, on a design small enough to trace by
      hand, pays off directly later.`,
    },
    {
      kind: "fileRef",
      files: [
        { path: "modules/10-mac-pipelining/coursework/coursework_skeleton.vhd", note: "Skeleton to edit" },
        { path: "modules/10-mac-pipelining/coursework/coursework_tb.vhd", note: "Self-checking testbench (don't edit)" },
      ],
    },
    {
      kind: "code",
      file: "modules/10-mac-pipelining/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m10", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "clear", label: "clear resets both acc and valid_out" },
        { id: "accumulate", label: "accumulation correctly gated by valid_stage1" },
        { id: "propagate", label: "valid_out unconditionally mirrors valid_stage1 every cycle" },
        { id: "testbench", label: "coursework_tb.vhd runs clean — all vectors report PASS" },
      ],
    },
    {
      kind: "solution",
      files: [
        "modules/10-mac-pipelining/solutions/coursework_solution.vhd",
      ],
      html: `<p>Reference solution on disk at: — try it yourself first.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH GOAL — OPTIONAL",
      html: `Add a <code>saturate</code> generic (boolean, default false) that, when true, clamps the accumulator to its
      max/min representable value instead of silently wrapping on overflow — the same saturating-vs-wrapping
      distinction from Module 9's adder, now applied to a pipelined accumulator with a control signal already
      travelling alongside the data. Worth noticing that this generic changes the DUT's behaviour without changing
      its port list at all — exactly the kind of parameterization real reusable IP relies on.`,
    },
  ],

  quiz: [
    {
      q: "What does pipelining actually trade off against what?",
      options: [
        "It changes only how quickly the simulator gets through a run; the synthesised hardware behaves identically either way",
        "It reduces latency and resource usage at the same time, which is why deep pipelines are the default in almost every DSP design",
        "It reduces throughput in exchange for lower power, since each register stage holds its value longer and the logic between stages toggles less",
        "It typically increases latency — results take more cycles to appear — in exchange for a higher clock frequency and unchanged or better throughput",
      ],
      correct: 3,
      explain:
        "Inserting registers shortens the longest combinational path, so the clock can run faster; the cost is that each result takes more cycles to come out, plus the registers themselves. Throughput stays at one result per cycle, and since cycles are shorter, results per second usually goes up. Pipelining does not reduce latency or resources, and the synthesised hardware is genuinely different, not just faster to simulate.",
    },
    {
      q: "Once a pipeline is full, what is its throughput compared to an equivalent unpipelined design?",
      options: [
        "Throughput and latency are the same quantity in a pipelined design, so both change by the pipeline depth",
        "It can be the same — one new result per cycle — even though any individual result now takes longer to appear",
        "Always slower, because each stage adds a register delay that the unpipelined path does not have to pay",
        "Pipelining doubles throughput regardless of depth, since two results are in flight at any moment",
      ],
      correct: 1,
      explain:
        "Once the pipeline is full, a new result leaves on every cycle, just as with the unpipelined design, so throughput in results per cycle is unchanged; only latency, the delay for one particular result, has grown by the number of stages. Latency and throughput are different quantities, and only latency is stretched by depth. In practice pipelining also allows a faster clock, so throughput per second rises.",
    },
    {
      q: "Why does a control signal like `enable` need to be pipelined alongside the data, rather than just checked directly at the final stage?",
      options: [
        "The concern only applies to testbenches, where the stimulus process can change enable mid-cycle; synthesised logic settles before the edge",
        "By the time a value reaches a later stage, the enable that should apply to it is whatever it was when that value ENTERED the pipeline, not this cycle's",
        "It doesn't: enable is a level, not an event, so sampling its current value at the final stage gives the same answer as carrying it along",
        "VHDL requires every control input to be registered before use in a clocked process, so the delay line is a language rule rather than a design choice",
      ],
      correct: 1,
      explain:
        "Each value is in a different stage on every cycle, so the enable that applies to a value is the one that came in with it, several cycles ago. Checking `enable` directly at the last stage uses this cycle's enable on a value that entered under an older one, so values are dropped or accepted wrongly whenever enable changes. Carrying enable through a matching delay line keeps each one paired with its data; this is a design fact, not a language rule.",
    },
    {
      q: "In `entity mac_unit is generic (DATA_WIDTH : integer := 8; ...)`, what does `:= 8` mean?",
      options: [
        "It constrains DATA_WIDTH to multiples of 8, so 16 and 24 are legal but 12 is not",
        "It is a syntax error: a generic declares a type only, and values arrive in the port map",
        "8 is the default, used unless a different value is supplied where the entity is instantiated",
        "DATA_WIDTH is fixed at 8 and an instance cannot override it without editing the entity",
      ],
      correct: 2,
      explain:
        "`:= 8` gives the generic a default value: an instance that does not mention DATA_WIDTH in its generic map gets 8, and one that writes `generic map (DATA_WIDTH => 16)` gets 16. It places no restriction on which values are legal and does not lock the value. A generic's value comes from the generic map, not the port map, and declaring one with a default is ordinary syntax.",
    },
    {
      q: "Why is a MAC's accumulator typically made very wide (e.g. real DSP48 accumulators are commonly 48 bits) rather than saturated every cycle like Module 9's adder?",
      options: [
        "A generously wide accumulator means overflow essentially cannot happen for realistic tap counts, so there is nothing to manage on every cycle",
        "Saturating an accumulator is disallowed by numeric_std, because the clamp would have to happen before the carry out of the top bit is known",
        "Wide accumulators are slower, but the extra bits are needed to hold the sign extension that saturation logic would otherwise have to compute",
        "There is no technical reason: 48 bits is a historical convention inherited from early DSP chips and carried forward for compatibility",
      ],
      correct: 0,
      explain:
        "An accumulator that adds N products, each up to 2^P, needs about P + log2(N) bits to never overflow, and a 48-bit accumulator after a 43-bit DSP48 product leaves five guard bits: room for 32 worst-case products in a row, and far more for real signals, which rarely sit at full scale. With that headroom there is nothing to check each cycle; you saturate or round once, at the output. numeric_std does not forbid saturation, and the 48 bits are a sizing choice, not a mere habit.",
    },
    {
      q: "(Stretch) What does a DSP48 slice's built-in pre-adder let you do, at effectively no extra resource cost over a plain multiply?",
      options: [
        "Perform floating-point rather than fixed-point arithmetic, by adding the exponents before the mantissas are multiplied",
        "Pipeline the surrounding logic automatically, so a design meets timing without any hand-written register stages",
        "Add two samples together before multiplying by a shared coefficient — the mechanism symmetric-coefficient FIR filters exploit",
        "Replace the accumulator entirely, by folding the running sum into the multiplier's own partial-product tree",
      ],
      correct: 2,
      explain:
        "The DSP48's pre-adder computes (A + D) before the multiplier, so two samples that share a coefficient can be summed first and multiplied once. A symmetric FIR filter, where h[k] = h[N-1-k], uses this to halve its multipliers, and the add costs no fabric because the adder is already inside the slice. It has nothing to do with floating point, and it does not add pipeline stages to your own logic.",
    },
    {
      q: "You round each product back to the data width instead of accumulating at full width. What does a 32-tap filter lose?",
      options: [
        "Nothing measurable: each rounding error is under half an LSB, and errors of opposite sign cancel across the taps rather than adding up",
        "It depends entirely on the coefficient values: a filter whose taps are powers of two loses nothing, and others lose an unpredictable amount",
        "About 15 dB. Thirty-two roundings instead of one means 32x the noise power, and 10*log10(32) is 15.1 dB — two and a half bits given away",
        "Exactly one bit, regardless of tap count, because the rounding discards one bit of information per product no matter how many there are",
      ],
      correct: 2,
      explain:
        "And the fix isn't an optimisation, it's declining to do something. A DSP48 has a 48-bit accumulator precisely so this is free.",
    },
  ],
};

export default M10;
