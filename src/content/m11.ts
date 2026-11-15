/* ============================================================
   Module 11 — FIR Filters

   Generated from the legacy app.js by tools/migrate_module.py,
   then verified against the original by tools/verify_migration.py.
   Safe to hand-edit from here on; re-running the converter would
   overwrite it.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M11: ModuleInput = {
  id: "m11",
  index: 11,
  group: "DSP CORE",
  title: "FIR Filters",
  tagline: "Where fixed-point (M5) and the MAC structure (M6) converge into an actual, usable DSP building block.",

  theory: [
    { kind: "heading", level: 2, text: "11.1 — What a FIR filter is" },
    { kind: "prose", html: `<p>A Finite Impulse Response filter computes each output sample as a weighted sum of the current and several
    past input samples:</p>` },
    {
      kind: "code",
      name: "fir_equation.txt",
      lang: "vhdl",
      source: `y[n] = h[0]*x[n] + h[1]*x[n-1] + h[2]*x[n-2] + ... + h[N-1]*x[n-N+1]`,
    },
    { kind: "prose", html: `<p>The <code>h[k]</code> values are the filter's <strong>coefficients</strong> (or "taps") — they entirely
    determine what the filter does (smoothing, edge-detection, etc.). "Finite" refers to the fact that a single
    impulse input only affects the output for exactly <code>N</code> samples, then stops entirely — contrast with
    IIR filters (Module 12), whose feedback means an impulse's effect can, in principle, ring on forever.</p>` },
    { kind: "heading", level: 2, text: "11.2 — Why FIR, and why it maps so directly to hardware" },
    { kind: "prose", html: `<p>FIR filters are unconditionally stable (no feedback path to go unstable), can be designed with exactly
    linear phase (useful whenever you don't want a filter to distort a signal's timing relationships), and — most
    relevantly for this course — their structure maps almost mechanically onto the MAC building block from Module 10:
    a tapped delay line feeding <code>N</code> multiplies, summed together. If you understand Module 10's MAC, you
    already understand the core of a FIR filter; this module is really about the plumbing around it.</p>` },
    { kind: "heading", level: 2, text: "11.3 — The tapped delay line" },
    { kind: "prose", html: `<p>Each tap needs access to a progressively older sample. The standard structure is a chain of registers, each
    one clocking in the previous register's value:</p>` },
    {
      kind: "code",
      name: "tapped_delay_line.vhd",
      lang: "vhdl",
      source: `process (clk)
begin
    if rising_edge(clk) then
        taps(0) <= signed(x_in);          -- newest sample
        for i in 1 to NUM_TAPS-1 loop
            taps(i) <= taps(i-1);          -- everything shifts one position older
        end loop;
    end if;
end process;`,
    },
    { kind: "prose", html: `<p>This is the same fundamental idea as Module 4's shift register coursework — a FIR filter's delay line
    genuinely is a shift register, just one you're about to tap for multiplication rather than reading out serially.</p>` },
    {
      kind: "viz",
      viz: "firDelayLine",
      config: { coeffs: [1, 2, 1] },
      title: "ANIMATED — THE TAPPED DELAY LINE, RUNNING",
      caption: "Samples shift right one register per clock, each tap gets multiplied by its coefficient, and everything sums into y[n]. Watch what a single impulse produces on the way out — it's the coefficients themselves, which is exactly the verification trick section 11.6 describes.",
    },
    { kind: "heading", level: 2, text: "11.4 — Generate, formally" },
    { kind: "prose", html: `<p>You've seen <code>for...generate</code> mentioned in passing since Module 3's solution notes — this module
    is where it earns its keep. It lets you instantiate a <em>variable number</em> of identical structures (here,
    one multiplier per tap) based on a generic, rather than hand-writing a fixed number of copies:</p>` },
    {
      kind: "code",
      name: "generate_syntax.vhd",
      lang: "vhdl",
      source: `gen_mults: for i in 0 to NUM_TAPS-1 generate
    products(i) <= taps(i) * H(i);
end generate gen_mults;`,
    },
    { kind: "prose", html: `<p>Change <code>NUM_TAPS</code> from 3 to 51, and this same code correctly instantiates 51 multipliers — no
    hand-editing required. This is what makes a "generic FIR" genuinely reusable, rather than reusable in name only.</p>` },
    { kind: "heading", level: 2, text: "11.5 — Bit growth for a full filter" },
    { kind: "prose", html: `<p>Each tap's product needs <code>DATA_WIDTH + COEFF_WIDTH</code> bits (Module 9's multiplication rule).
    Summing <code>NUM_TAPS</code> of them needs a little more headroom again — the exact minimum is
    <code>ceil(log2(NUM_TAPS))</code> extra bits, though this module's examples use a simpler, deliberately generous
    rule (one extra bit per tap) to keep the width arithmetic easy to follow without needing the
    <code>ieee.math_real</code> package's logarithm functions. Comfortably safe for any tap count, at the cost of a
    few unused bits — a completely reasonable trade for a teaching example, and one you'd tighten in a
    resource-constrained production design.</p>` },
    { kind: "heading", level: 2, text: "11.6 — A useful verification trick: the impulse response" },
    { kind: "prose", html: `<p>Feed a FIR filter a single sample of height <code>A</code> (with every other sample zero), and the output
    sequence you get back is <em>literally</em> <code>A</code> times the coefficients themselves, in order — a
    direct consequence of the convolution equation in 7.1 (every term except one drops to zero at each step). This
    is genuinely useful, not just a curiosity: it's an easy way to hand-verify a FIR's correctness without computing
    a full convolution sum, and it's exactly how this module's example and coursework testbenches check themselves.</p>` },
    {
      kind: "callout",
      tone: "foundation",
      label: "FOUNDATIONS: THIS EQUATION IS CONVOLUTION",
      html: `If "convolution" is a term you remember from a signals-and-systems course but haven't touched since, this is
      it, made concrete: the FIR equation in 7.1 <em>is</em> the discrete convolution of the input sequence
      <code>x[n]</code> with the coefficient sequence <code>h[k]</code>, usually written <code>y = x * h</code>.
      The intuition worth keeping is "slide the (reversed) coefficient sequence across the input, multiply
      overlapping values, sum" — which is exactly what the tapped delay line in 7.3 does mechanically, one new
      overlap position per clock cycle. Every FIR filter you build in this course is a convolution engine; the
      hardware plumbing is just what it takes to compute that sum continuously, one sample at a time, instead of
      all at once offline.`,
    },
    {
      kind: "viz",
      viz: "firResponse",
      config: {},
      title: "INTERACTIVE — COEFFICIENTS SHAPE THE FREQUENCY RESPONSE",
      caption: "Drag the coefficient sliders. The left plot is the impulse response (literally the coefficients); the right is what the filter actually does across frequency. Try making them symmetric vs asymmetric, or all-positive (smoothing/lowpass) vs alternating signs (edge-detecting/highpass).",
    },
    { kind: "heading", level: 2, text: "11.7 — What this course's examples don't cover (yet)" },
    { kind: "prose", html: `<p>A fully combinational adder-tree summing many wide products has a long critical path — real high-tap-count
    FIR designs pipeline this too (registering between the multiply and sum stages, or building the sum as a
    genuine pipelined tree rather than one combinational process), applying exactly Module 10's pipelining lesson to
    the structure you're building here. Out of scope for this module's coursework, but it's precisely the kind of
    thing the syllabus's capstone module is aimed at.</p>` },
    {
      kind: "callout",
      tone: "stretch",
      label: "GOING FURTHER — WHERE THE COEFFICIENTS ACTUALLY COME FROM",
      html: `<p style="margin-bottom:10px;">This module treats <code>h[k]</code> as given — but designing a real filter
      means choosing those coefficients to hit a target frequency response (e.g. "pass 0–1kHz, attenuate above
      4kHz"). Two ideas worth knowing exist even without deriving them here:</p>
      <p style="margin-bottom:10px;"><strong>Linear phase.</strong> A FIR filter with <strong>symmetric</strong>
      coefficients (h[0]=h[N-1], h[1]=h[N-2], and so on — like this module's own [1,2,3,2,1] kernel) has exactly
      linear phase: every frequency component gets delayed by the same amount of time, so the filter reshapes a
      signal's frequency content without distorting its timing relationships. IIR filters (Module 12) generally
      cannot achieve this exactly, which is one of the concrete reasons FIR remains the default choice whenever
      phase distortion matters (audio, communications, instrumentation).</p>
      <p style="margin-bottom:0;"><strong>Design methods.</strong> Real coefficient sets are rarely hand-picked —
      they come from windowed-sinc design (multiplying an ideal, infinite sinc response by a finite window
      function) or optimal equiripple design (the Parks-McClellan / Remez exchange algorithm), both implemented in
      MATLAB's <code>fdatool</code>/<code>designfilt</code> and Vivado's own FIR Compiler IP. This course focuses on
      the RTL structure that executes a coefficient set correctly, not the numerical design of the coefficients
      themselves — worth knowing that boundary exists if you go looking for filter design tools later.</p>`,
    },
    { kind: "heading", level: 2, text: "11.9 \u2014 How much headroom does a filter actually need?" },
    {
      kind: "prose",
      html: `<p>The accumulator has to hold the largest output the filter can produce, and there are two different
      answers to what that is. Choosing between them is a system decision rather than an arithmetic one.</p>
      <p>The <strong>worst case</strong> is the sum of the absolute coefficients \u2014 the L1 norm. It happens
      when every tap lines up with a full-scale input of the matching sign, which for <code>[1, 2, 1]</code> is a
      gain of 4. Budget for that and nothing can ever overflow.</p>
      <p>The <strong>RMS gain</strong> is <code>sqrt(&Sigma;h&sup2;)</code> \u2014 the L2 norm, and what a
      noise-like signal actually sees. For <code>[1, 2, 1]</code> that is 2.449.</p>`,
    },
    {
      kind: "callout",
      tone: "foundation",
      label: "The gap is bits you either spend or save",
      html: `<table style="width:100%;border-collapse:collapse;font-size:13.5px">
        <tr style="color:var(--text-dim);text-align:left">
          <th style="padding:4px 8px">Filter</th><th style="padding:4px 8px">peak (L1)</th>
          <th style="padding:4px 8px">RMS (L2)</th><th style="padding:4px 8px">gap</th></tr>
        <tr><td style="padding:4px 8px"><code>[1, 2, 1]</code></td><td>4.00</td><td>2.45</td><td>4.26 dB</td></tr>
        <tr><td style="padding:4px 8px"><code>[1, 2, 3, 2, 1]</code></td><td>9.00</td><td>4.36</td><td>6.30 dB</td></tr>
        <tr><td style="padding:4px 8px">Module 19's 9-tap lowpass</td><td>1.09</td><td>0.63</td><td>4.75 dB</td></tr>
        <tr><td style="padding:4px 8px">Module 21's Barker-7</td><td>7.00</td><td>2.65</td><td>8.45 dB</td></tr>
      </table>
      <p style="margin-top:10px">Design to L1 and you are guaranteed safe while throwing away four to eight dB
      for any signal that is not adversarial. Design to L2 and you use the range, at the price of a rare clip
      when the input conspires.</p>
      <p style="margin-bottom:0">Neither is right in general. What is <em>wrong</em> is not knowing which you
      chose \u2014 and most designs are budgeted by picking a comfortable-looking width and hoping.</p>`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — Fixed 3-tap FIR, hand-instantiated" },
    { kind: "prose", html: `<p>h = [1, 2, 1], a classic triangular smoothing kernel, written out directly (no generate yet) so the
    structure is easy to follow before it's generalized in Example 2.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/11-fir-filters/examples/ex1_fir3_fixed.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex1_fir3_fixed.vhd (core)",
      lang: "vhdl",
      source: `p0 <= x0 * H0;
p1 <= x1 * H1;
p2 <= x2 * H2;

y_s <= resize(p0, 12) + resize(p1, 12) + resize(p2, 12);
y_out <= std_logic_vector(y_s);`,
    },
    { kind: "heading", level: 2, text: "Example 2 — The same filter, built generically" },
    { kind: "prose", html: `<p>Identical h = [1, 2, 1] behaviour, but tap count, data width, and coefficient width are all generics, and
    the multipliers are instantiated with <code>generate</code> rather than written out by hand.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/11-fir-filters/examples/ex2_fir_generic.vhd", note: "DUT" },
        { path: "modules/11-fir-filters/examples/ex2_fir_generic_tb.vhd", note: "Testbench" },
      ],
    },
    {
      kind: "code",
      name: "ex2_fir_generic.vhd (core)",
      lang: "vhdl",
      source: `gen_mults: for i in 0 to NUM_TAPS-1 generate
    products(i) <= taps(i) * H(i);
end generate gen_mults;

sum_proc: process (products)
    variable acc : signed(SUM_WIDTH-1 downto 0);
begin
    acc := (others => '0');
    for i in 0 to NUM_TAPS-1 loop
        acc := acc + resize(products(i), SUM_WIDTH);
    end loop;
    y_s <= acc;
end process sum_proc;`,
    },
    { kind: "run", exercise: "ex2_fir_generic", label: "Simulate this example" },
    {
      kind: "analysis",
      exercise: "ex2_fir_generic",
      clock: "clk",
      input: "x_in",
      output: "y_out",
      model: { fn: "fir", coefficients: [1, 2, 1] },
      title: "Your filter vs the convolution it implements",
      caption:
        "The testbench checks ten hand-picked values. This runs the SAME stimulus the " +
        "simulation used through an ideal floating-point convolution and compares every " +
        "sample \u2014 which is the question a design review asks: not \u201cdid the vectors " +
        "match\u201d but \u201chow far does the implementation sit from the arithmetic it " +
        "approximates\u201d. For this integer FIR the answer should be exactly zero; the " +
        "moment coefficients become fractional, it won't be, and the size of the gap is " +
        "the thing worth understanding.",
    },
    {
      kind: "callout",
      tone: "note",
      label: "HOW THE TESTBENCH VERIFIES THIS",
      html: `It feeds a single impulse and confirms the output sequence reads out exactly <code>1, 2, 1, 0, 0</code> —
      the coefficients themselves — then a second, taller impulse confirms the same thing scales linearly. Section
      7.6 above is the theory behind why this works as a verification method.`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH — TRY THIS YOURSELF",
      html: `Change Example 2's <code>H</code> constant to a 5-tap kernel of your own choosing (kept symmetric, e.g.
      [1,3,5,3,1]) and re-run its testbench unmodified — the impulse-response check (7.6) should still confirm
      correctness against whatever new coefficients you picked, no testbench edits required. This is exactly the
      "generic FIR, reusable in practice, not just in name" property that Section 11.4 promised.`,
    },
    { kind: "heading", text: "Beyond ten vectors: a generated sweep", level: 2 },
    { kind: "prose", html: "<p>The testbench above checks ten hand-picked values, which is the right way to start \u2014 you can verify them yourself, and when one fails you know why. It is not enough to <em>characterise</em> the filter. Ten samples cannot show you where the response rolls off, or what happens near Nyquist.</p><p>This runs a 512-sample chirp through the same design: a sine whose frequency sweeps from 1 cycle to 200 across the run. One trace, the whole band.</p>" },
    {
      kind: "stimulus",
      exercise: "stim_m11",
      file: "modules/11-fir-filters/generated/fir_stim_tb.vhd",
      entity: "fir_stim_tb",
      dut: "fir_generic",
      generics: [["NUM_TAPS", 3], ["DATA_WIDTH", 8], ["COEFF_WIDTH", 3]],
      inputWidth: 8,
      outputWidth: 14,
      shape: "chirp",
      samples: 512,
      amplitude: 0.9,
      cycles: 1,
      endCycles: 200,
      seed: 1,
      title: "Drive it with whatever you like",
      caption:
        "Change the signal and press GENERATE + RUN. It writes a real testbench to modules/11-fir-filters/generated/, compiles it, and compares the whole run against the ideal convolution below. The chirp is the one that shows the filter's shape: h = [1, 2, 1] has a null at Nyquist, so the response should fade as the sweep climbs. Try prbs for a flat-ish spectrum, or impulse to recover the coefficients directly.",
    },
    {
      kind: "callout",
      tone: "note",
      label: "About the verdict line",
      html:
        "<p>This run reports <em>\u201cFinished, but no PASS/FAIL markers found\u201d</em>, and that is correct rather than a fault. A generated sweep contains no assertions \u2014 it has nothing to compare against, because the whole point is that the ideal answer lives in the analysis below rather than in the testbench. Correctness is still being checked; it is just checked by the panel underneath instead of by <code>report</code> statements.</p>",
    },
    {
      kind: "analysis",
      exercise: "stim_m11",
      input: "x_in",
      output: "y_out",
      model: { fn: "fir", coefficients: [1, 2, 1] },
      title: "512 samples instead of ten",
      caption:
        "h = [1, 2, 1] sums to 4 at DC and to zero at Nyquist \u2014 a crude low-pass. Watch the measured trace collapse toward the end of the sweep as the input approaches half the sample rate: that fade IS the frequency response, drawn by the filter itself rather than asserted in a comment. The error should stay at zero throughout, because this arithmetic is exact; what changes across the run is the SIGNAL, not the accuracy. The testbench is generated \u2014 see tools/gen_stimulus.ts.",
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — 5-tap FIR Filter, h = [1, 2, 3, 2, 1]" },
    { kind: "prose", html: `<p><strong>Target time: ~30 minutes.</strong> The exact same structural pattern as Example 2, reapplied to a
    different (5-tap) kernel — the entity and type declarations are given; you fill in the tapped delay line, the
    generate block, and the summing process.</p>` },
    {
      kind: "callout",
      tone: "warn",
      label: "NAMING NOTE",
      html: `This coursework's entity is <code>fir5_triangular</code> — deliberately different from Example 2's
      <code>fir_generic</code>. Two entities sharing a name would collide if both ended up compiled into the same
      library at once.`,
    },
    { kind: "heading", level: 2, text: "Spec" },
    { kind: "prose", html: `<ol>
      <li>Fill in the <code>H</code> constant with the kernel <code>[1, 2, 3, 2, 1]</code>.</li>
      <li>Implement the tapped delay line (identical pattern to Example 2).</li>
      <li>Implement the per-tap multiplies via <code>generate</code> (identical pattern to Example 2).</li>
      <li>Implement the summing process (identical pattern to Example 2).</li>
    </ol>

<p>All the width arithmetic (<code>PROD_WIDTH</code>, <code>SUM_WIDTH</code>, the port width formula) is
    already given and correctly generalizes to 5 taps — you shouldn't need to touch it.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/11-fir-filters/coursework/coursework_skeleton.vhd", note: "Skeleton to edit" },
        { path: "modules/11-fir-filters/coursework/coursework_tb.vhd", note: "Self-checking testbench (don't edit)" },
      ],
    },
    {
      kind: "code",
      file: "modules/11-fir-filters/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m11", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "coeffs", label: "H constant correctly holds [1, 2, 3, 2, 1]" },
        { id: "delayline", label: "tapped delay line shifts correctly on every clock edge" },
        { id: "generate", label: "generate block instantiates all 5 multiplies" },
        { id: "sum", label: "summing process correctly totals all 5 products" },
      ],
    },
    {
      kind: "solution",
      files: [
        "modules/11-fir-filters/solutions/coursework_solution.vhd",
      ],
      html: `<p>Reference solution on disk at: — try it yourself first.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH GOAL — OPTIONAL",
      html: `Notice that [1, 2, 3, 2, 1] is symmetric: h[0]=h[4] and h[1]=h[3]. That means <code>taps(0)+taps(4)</code> and
      <code>taps(1)+taps(3)</code> can each be added <em>first</em>, then multiplied by the shared coefficient just
      once — 3 multiplies instead of 5, for an identical result. Try rewriting your generate block this way (you'll
      need one plain adder ahead of two of the multipliers, and a lone pass-through for the centre tap) and confirm
      the existing testbench still passes unmodified. This "add-before-multiply" restructuring is exactly what a
      DSP48 slice's built-in pre-adder (Module 10) is designed to do in hardware, and it's the core idea Module 32's
      resource-shared filter builds on directly.`,
    },
  ],

  quiz: [
    {
      q: "In the FIR equation y[n] = h[0]x[n] + h[1]x[n-1] + ... + h[N-1]x[n-N+1], what do the h[k] values represent?",
      options: [
        "The number of clock cycles each tap's multiply is allowed to take",
        "Indices into the input stream, counting backwards from the newest sample",
        "The width in bits of each delay register in the shift chain",
        "The filter's coefficients (taps) — they are what determines the filter's behaviour",
      ],
      correct: 3,
      explain:
        "The h[k] are the coefficients, also called taps: the weight each delayed input sample gets in the sum. They set the filter's behaviour, whether low-pass, high-pass or band-pass, and the same hardware with different h becomes a different filter. The index k names which delayed sample a coefficient multiplies, but h[k] itself is the weight, not an index, a width or a cycle count.",
    },
    {
      q: "Why is it called a Finite Impulse Response filter specifically?",
      options: [
        "It can only process a finite number of samples in total before the delay line has to be flushed and the filter restarted",
        "Its coefficients are required to be finite values, so a tap can never be set to an infinity the way a floating-point filter's could",
        "The name is historical and carries no technical meaning today; both filter families settle to zero after a finite number of samples",
        "A single impulse affects the output for exactly N samples and then stops — unlike an IIR filter, whose feedback can ring on indefinitely",
      ],
      correct: 3,
      explain:
        "Feed an N-tap FIR filter a single impulse and the output is h[0], h[1], ... h[N-1] and then exactly zero, because the impulse has left the delay line and there is no feedback to bring it back. An IIR filter feeds its output back in, so one impulse can go on producing output indefinitely, in principle forever. The name is a precise technical description, and a FIR filter runs on a continuous stream with no flushing.",
    },
    {
      q: "What does `for i in 0 to NUM_TAPS-1 generate ... end generate;` actually do?",
      options: [
        "Instantiates a variable number of identical hardware structures at elaboration, driven by a generic — one multiplier per tap, however many taps there are",
        "Works only in testbenches: a generate statement is not synthesisable, so RTL has to spell out each tap's multiplier separately",
        "Runs a loop once at simulation time, exactly the way a for loop inside a process does, and has no effect on the hardware that gets built",
        "Produces random test vectors across the range of the loop variable, which is why it is normally seen wrapped around a stimulus process",
      ],
      correct: 0,
      explain:
        "A for-generate is unrolled during elaboration: it creates NUM_TAPS copies of whatever is inside it, so with 8 taps you get 8 multipliers, and with a different generic a different number. It is a structural statement that synthesis fully supports, which is its main purpose. A for loop inside a process is a different construct that describes behaviour within one process.",
    },
    {
      q: "Why does feeding a FIR filter a single impulse (one nonzero sample, rest zero) make for a useful testbench technique?",
      options: [
        "The output sequence IS the filter's coefficients, scaled by the impulse height — so correctness can be checked without convolving anything by hand",
        "It is the only stimulus for which the filter's output is defined analytically; every other input has to be compared against a floating-point model",
        "It works for IIR filters, whose response decays, but tells you little about a FIR filter, whose response ends abruptly after N samples",
        "It exercises the clock and reset paths under the simplest possible stimulus, which is what makes it the standard first test for any clocked design",
      ],
      correct: 0,
      explain:
        "Convolving a single impulse of height A with h gives A·h[0], A·h[1], ... A·h[N-1], then zeros, so the output simply replays the coefficient list and checking it is a direct comparison, with no arithmetic by hand. It is equally useful for IIR filters, but it is especially clean for a FIR filter, where the response ends after N samples. Other inputs can be checked too, against a golden model; the impulse is simply the easiest.",
    },
    {
      q: "This module's examples widen the summing stage by a generous 'one extra bit per tap' rather than the tighter ceil(log2(NUM_TAPS)) bound. Why?",
      options: [
        "The IEEE numeric_std standard requires one guard bit per operand in any summation, so the wider form is the only conformant way to write it",
        "The wider accumulator has a shorter carry chain, so the filter closes timing at a higher clock frequency than the tightly-sized version would",
        "It is simpler to reason about without ieee.math_real's logarithms, at the cost of a few unused bits — a fair trade for a teaching example",
        "The tighter bound cannot be computed in VHDL, because log2 is not available at elaboration time and a generic cannot depend on a function call",
      ],
      correct: 2,
      explain:
        "Adding N values of the same width needs only ceil(log2 N) extra bits, but working that out in a generic needs math_real's log2 or a hand-written function, which distracts from the filter itself. One extra bit per tap is clearly enough and needs no explanation; the cost is a few unused high bits, which synthesis may well prune. log2 is available at elaboration time, on constants, so the tighter bound is perfectly possible; it is simply left out here for clarity.",
    },
    {
      q: "(Stretch) A FIR filter's coefficients are symmetric (h[0]=h[N-1], h[1]=h[N-2], etc). What optimization does this enable?",
      options: [
        "Run the filter at half the clock rate, since each multiplier now handles two taps and the arithmetic per sample is correspondingly reduced",
        "Add the two input samples that share a coefficient BEFORE multiplying, which halves the number of multipliers needed for the same result",
        "Skip the summing stage entirely, since a symmetric response means the second half of the taps reproduces the first half's contribution",
        "Halve the delay line, because a symmetric filter only needs to store the newer half of the samples and can mirror the rest on demand",
      ],
      correct: 1,
      explain:
        "With h[k] = h[N-1-k], the two samples that meet the same coefficient can be added first: h[k]·(x[n-k] + x[n-N+1+k]) costs one multiplier where there were two, so an N-tap filter needs about N/2. It is exactly the DSP48 pre-adder's purpose. The delay line still needs every sample, since both halves contribute different data, and the clock rate does not change.",
    },
    {
      q: "What's the difference between a filter's L1 and L2 norm, and why does it matter?",
      options: [
        "L1 (sum of |h|) is the worst-case gain, when every tap lines up with a full-scale input; L2 (sqrt of sum h^2) is what a noise-like signal sees",
        "L1 applies to FIR filters, whose impulse response is finite and can be summed; L2 is the equivalent for IIR filters, whose sum does not converge",
        "L2 is the filter's gain at DC and L1 its gain at Nyquist, so the pair bounds the response at the two ends of the band without a full sweep",
        "They are two names for the same quantity, and which one is quoted depends on whether the filter is described in the time or frequency domain",
      ],
      correct: 0,
      explain:
        "The L1 norm, sum of |h[k]|, is the gain when every input sample is at full scale with the same sign as its tap; it is the worst case, and sizing for it guarantees no overflow. The L2 norm, the square root of the sum of h[k]², is the RMS gain for white noise, so it describes what typical noise-like signals see. Both apply to any filter with an impulse response, and they are different numbers: L1 is always at least L2.",
    },
  ],
};

export default M11;
