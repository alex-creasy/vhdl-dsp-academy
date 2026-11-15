/* ============================================================
   Module 7 — Memory, ROM & FIFOs

   Written after the Stage 4 syllabus review, which found that M13 and
   M32 both quietly assume the reader can infer block RAM and build a
   FIFO, and nothing in the course had taught either.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M07: ModuleInput = {
  id: "m07",
  index: 7,
  group: "BUILDING BLOCKS",
  title: "Memory, ROM & FIFOs",
  tagline:
    "Where the data waits. Inferring block RAM, computing a table instead of typing it, and the one question every FIFO has to answer.",

  theory: [
    { kind: "heading", level: 2, text: "7.1 — Memory is a shape, not a keyword" },
    {
      kind: "prose",
      html: `<p>There is no <code>ram</code> keyword in VHDL. You write an array signal and a clocked process, and the
      synthesiser decides whether that becomes a block RAM, a distributed RAM built from LUTs, or a pile of ordinary
      flip-flops. It decides by <strong>pattern matching</strong> — recognising a shape it knows how to map — and it
      does not tell you when it fails to recognise one.</p>
      <p>That makes memory unlike everything else in this course so far. An adder that synthesises badly is a little
      slower. An array that misses block-RAM inference can cost a hundred times the area, and the simulation is
      <em>bit-for-bit identical either way</em>. There is no testbench you can write that catches it.</p>`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "The rule that matters",
      html: `<p>The read must happen <strong>inside</strong> the clocked process. Block RAM has no asynchronous read
      port — none, on any FPGA family. Move the read outside the process and you have asked for something the
      hardware cannot do, so the tool builds it out of logic instead and says nothing louder than a line in a
      report you probably didn't open.</p>`,
    },
    { kind: "heading", level: 2, text: "7.2 — The latency is the feature" },
    {
      kind: "prose",
      html: `<p>Because the read is registered, data arrives <strong>one clock after</strong> the address. Every
      beginner tries to optimise this away and it cannot be done: that register <em>is</em> the block RAM's output
      stage. It is not overhead around the memory, it is part of the memory.</p>
      <p>What this really costs you is a change in how you write everything downstream. An address computed this
      cycle produces data next cycle, so any logic that consumes it must be pipelined to match. Module 10 will take
      that up as a subject in its own right; here it arrives as a consequence of where the register sits, which is
      the more common way you meet it in practice.</p>`,
    },
    {
      kind: "code",
      name: "the shape that infers block RAM",
      lang: "vhdl",
      source: `process (clk)
begin
    if rising_edge(clk) then
        if we = '1' then
            ram(to_integer(unsigned(addr))) <= din;
        end if;
        dout <= ram(to_integer(unsigned(addr)));   -- INSIDE the process
    end if;
end process;`,
      caption:
        "Move that last line outside the process and it still simulates perfectly, still passes every testbench, and no longer fits in a block RAM.",
    },
    { kind: "heading", level: 2, text: "7.3 — Read-first, write-first, and collisions" },
    {
      kind: "prose",
      html: `<p>When a write and a read hit the same address on the same edge, what does the read return? The code
      above returns the <strong>old</strong> contents, because the read statement sees <code>ram</code> as it was
      when the process started. That is <em>read-first</em>. Swapping the order of the two statements gives you
      <em>write-first</em> instead, returning the value just written.</p>
      <p>Both are real block RAM modes and both are correct designs. What is not correct is not knowing which one
      you built. A FIFO that goes empty-then-immediately-written is exactly the collision case, and the two modes
      differ by one sample of stale data at precisely the moment it matters most.</p>`,
    },
    { kind: "heading", level: 2, text: "7.4 — Compute the table, don't type it" },
    {
      kind: "prose",
      html: `<p>Module 24's DDS needs a sine table. You could paste 64 numbers into an array. Instead, write a
      function that fills the array and let it run during <strong>elaboration</strong> — before simulation starts,
      before synthesis maps anything.</p>
      <p>This is a genuinely surprising capability the first time you meet it: <code>ieee.math_real</code>, with
      real <code>sin()</code> and <code>MATH_PI</code>, is available to compute constants even though none of it is
      synthesisable as running logic. VHDL draws a hard line between "evaluated once while building" and "evaluated
      every clock", and never announces which side of it you are on.</p>`,
    },
    {
      kind: "callout",
      tone: "note",
      label: "Scale by 2^(N-1) - 1",
      html: `<p>Two's complement reaches -128 but only +127 in eight bits. Scaling a sine by 128 clips every
      positive peak and leaves the negative ones alone, which builds a small DC offset into the table — and a DC
      offset in an oscillator is a spur you will spend an afternoon hunting.</p>`,
    },
    { kind: "heading", level: 2, text: "7.5 — The question every FIFO has to answer" },
    {
      kind: "prose",
      html: `<p>A FIFO is a memory with two pointers: one where the next item goes, one where the next item comes
      from. Writing advances one, reading advances the other, and both wrap around.</p>
      <p>Now the problem. When the FIFO is <strong>empty</strong>, the two pointers are equal. When it is
      <strong>full</strong>, the write pointer has wrapped all the way round and the two pointers are…
      equal. The pointers alone cannot tell the two apart, and they are the two conditions you least want to
      confuse: mistaking full for empty overwrites unread data, and mistaking empty for full deadlocks.</p>
      <p>There are two standard answers. Carry an explicit <strong>count</strong> of occupancy, which is what the
      coursework does because it is the easiest to reason about. Or make the pointers <strong>one bit wider</strong>
      than the address space and compare the extra bit: equal pointers with matching top bits means empty, equal
      pointers with differing top bits means full. The second is what you will see in production code, and it is
      cheaper — but only once you believe the first.</p>`,
    },
    {
      kind: "viz",
      viz: "fifoPointers",
      config: { depth: 8 },
      title: "Fill it, drain it, and watch the pointers meet twice",
      caption:
        "Press WRITE eight times: the write pointer travels all the way round and lands back on the read pointer. Now press READ eight times: they meet again, in the same place, meaning the opposite thing. The count in the middle is the only thing that distinguishes them. WRITE + READ on the same edge is the case the coursework's last check exists for \u2014 both pointers advance and the count does not move.",
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "Try this yourself",
      html: `<p>Once your count-based FIFO passes, rewrite it with the extra-pointer-bit trick and no count at all.
      The same testbench should pass unmodified. If it doesn't, the failing check will almost certainly be the
      simultaneous read-and-write one.</p>`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — A synchronous RAM" },
    {
      kind: "prose",
      html: `<p>Sixteen words of eight bits, written in the shape a synthesiser recognises. The testbench checks the
      two things that catch people out: the one-cycle read latency, and read-first behaviour on a collision.</p>`,
    },
    { kind: "code", file: "modules/07-memory-fifos/examples/ex1_sync_ram.vhd" },
    { kind: "code", file: "modules/07-memory-fifos/examples/ex1_sync_ram_tb.vhd" },
    { kind: "run", exercise: "ex1_sync_ram", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "Read the testbench's timing carefully",
      html: `<p>Notice that the stimulus presents an address, waits an edge, and only <em>then</em> checks the data —
      and that the first address produces no check at all. That gap is the read latency, made visible. A testbench
      written without it would fail against a perfectly correct memory.</p>
      <p>Checks 3 and 4 are the pair worth studying. Check 3 is the collision edge and expects the
      <strong>old</strong> value, 30; check 4 reads the same address one cycle later and gets the new one, 99. The
      write landed immediately — it just wasn't what the simultaneous read returned. Against a write-first RAM,
      check 3 would expect 99 instead, from an otherwise identical testbench. That difference is what "know which
      mode you built" costs you if you get it wrong.</p>`,
    },

    { kind: "heading", level: 2, text: "Example 2 — A sine table, computed at elaboration" },
    {
      kind: "prose",
      html: `<p>Sixty-four entries of one full period, generated by a function rather than typed. Change
      <code>ADDR_WIDTH</code> and every value regenerates; there is no list to keep in step.</p>`,
    },
    { kind: "code", file: "modules/07-memory-fifos/examples/ex2_sine_rom.vhd" },
    { kind: "run", exercise: "ex2_sine_rom", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "foundation",
      label: "Why only four values are checked",
      html: `<p>The testbench probes indices 0, 16, 32 and 48 — the quarter points, where sine is exactly 0, +1, 0
      and -1. Those four are the ones you can verify without a calculator, and between them they catch a wrong
      scale, a wrong phase, and a reversed address decode. Checking all 64 against a table would only be checking
      the table against itself.</p>`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — build the FIFO" },
    {
      kind: "prose",
      html: `<p>Eight entries, eight bits. The storage and the flags are given; the clocked process is yours.</p>`,
    },
    {
      kind: "heading",
      level: 3,
      text: "Spec",
    },
    {
      kind: "prose",
      html: `<p>Inside the <code>else</code> branch, on every clock:</p>
      <ol>
        <li>Decide <code>do_wr</code> and <code>do_rd</code>: a write only counts if the FIFO isn't full, a read
        only counts if it isn't empty. <strong>A write to a full FIFO must be dropped</strong>, not wrapped on top
        of unread data.</li>
        <li>On a write, store <code>din</code> at <code>wr_ptr</code> and advance the pointer. It wraps by itself —
        that is what an unsigned of exactly <code>DEPTH_LOG2</code> bits is for.</li>
        <li>On a read, load <code>dout_r</code> from <code>rd_ptr</code> and advance that pointer.</li>
        <li>Update the count: <strong>+1</strong> for a write without a read, <strong>-1</strong> for a read
        without a write, unchanged if both or neither.</li>
      </ol>`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "The bug this coursework exists to teach",
      html: `<p>Writing step 4 as two separate <code>if</code> statements — one that adds, one that subtracts —
      looks obviously equivalent and is not. On a cycle with a simultaneous read and write, both fire, the second
      signal assignment wins, and the count drifts by one. The FIFO then works perfectly for a long time and
      eventually reports full while half empty. The testbench has a check for exactly this, and it is the last
      one.</p>`,
    },
    {
      kind: "fileRef",
      label: "Files for this exercise",
      files: [
        {
          path: "modules/07-memory-fifos/coursework/coursework_skeleton.vhd",
          note: "Skeleton to edit",
        },
        {
          path: "modules/07-memory-fifos/coursework/coursework_tb.vhd",
          note: "Self-checking testbench — don't edit",
        },
      ],
    },
    {
      kind: "code",
      file: "modules/07-memory-fifos/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m07", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "ram_shape", label: "I can write the array-plus-clocked-process shape that infers block RAM, from memory" },
        { id: "ram_latency", label: "I understand why the read is one cycle late and why that can't be optimised away" },
        { id: "rom_elab", label: "I understand the difference between elaboration-time and run-time evaluation" },
        { id: "fifo_flags", label: "I can explain why equal pointers mean both full and empty, and two ways to break the tie" },
        { id: "fifo_works", label: "My FIFO passes all five checks, including the simultaneous read/write one" },
      ],
    },
    {
      kind: "solution",
      html: `<p>The count update as a single <code>if/elsif</code> is the whole trick — expressed that way, the
      version where both branches fire is not writable.</p>`,
      files: ["modules/07-memory-fifos/solutions/coursework_solution.vhd"],
    },
    {
      kind: "callout",
      tone: "note",
      label: "Where this goes next",
      html: `<p>A FIFO whose two ends run on <em>different clocks</em> is the standard answer to Module 22's
      clock-domain problem, and it needs Gray-coded pointers so that a pointer sampled mid-change is only ever
      wrong by one. And a line buffer — a FIFO exactly one image row long — is what makes 2D convolution possible
      without storing the whole frame.</p>`,
    },
  ],

  quiz: [
    {
      q: "Why must a block RAM's read happen inside the clocked process?",
      options: [
        "Indexing a signal outside a sequential region is a VHDL language rule violation, so the file will not compile at all until the read is moved inside the process",
        "Outside the process the synthesiser has no clock to attach the output register to, so it infers a dual-port RAM with a registered address instead of the single-port one asked for",
        "Block RAM has no asynchronous read port on any FPGA family, so an outside-the-process read asks for something the hardware cannot do, and the tool silently builds it from logic instead",
        "Keeping the read inside the process is what lets the simulator schedule it after the write, which is the only way read-first and write-first behaviour can be told apart",
      ],
      correct: 2,
      explain:
        "The simulation is bit-identical either way, which is what makes this dangerous: no testbench can catch it.",
    },
    {
      q: "A write and a read hit the same address on the same clock edge, in the read-first design shown. What does the read return?",
      options: [
        "The value just written, because the assignment to the array element takes effect immediately",
        "The old contents, because the read statement sees the array as it was when the process started",
        "'X', because two drivers reach the same array element within one delta cycle",
        "Whichever the simulator schedules first, so the result is not defined by the language",
      ],
      correct: 1,
      explain:
        "`ram` is a signal, so the write `ram(addr) <= din` is only scheduled and does not happen until the process suspends. The read `dout <= ram(addr)` in the same run of the process sees the array as it was before the edge, so it returns the old contents. Reading the new value immediately is how a variable behaves. Nothing here is non-deterministic: one process drives the whole array and signal update order is fixed by the language.",
    },
    {
      q: "Why can ieee.math_real's sin() appear in synthesisable code here?",
      options: [
        "Modern synthesisers recognise sin() and infer a CORDIC rotator for it, at a cost of roughly one LUT per bit of output",
        "It doesn't — it only computes a CONSTANT during elaboration, before any hardware is mapped, and the running design just indexes a table",
        "Vivado allows it as a vendor extension; the same code would be rejected by an open-source flow such as GHDL and Yosys",
        "math_real is synthesisable whenever its result ends up in a fixed-width signal, which the table's std_logic_vector entries are",
      ],
      correct: 1,
      explain:
        "A function call in a constant's initial value is evaluated during elaboration, before synthesis maps any hardware, so `sin()` runs only in the tool, once per table entry, and the result is a fixed ROM. The circuit that runs just indexes that table. Synthesisers do not turn `sin()` into a CORDIC, and math_real is no more synthesisable in a signal expression than anywhere else; only the elaboration-time use is accepted, and that works in GHDL and Yosys too.",
    },
    {
      q: "Why can't a FIFO's read and write pointers alone distinguish full from empty?",
      options: [
        "Both conditions have the pointers equal — empty because nothing has been written since the last read, full because the write pointer has wrapped all the way round",
        "They can, provided the two are reset to different values, so that equality is only ever reached in the full case and never in the empty one",
        "The pointers are unsigned and unsigned arithmetic wraps silently, so the comparison would need signed counters that the design does not carry",
        "They can for power-of-two depths, where the wrap is free, but not for other depths, where the comparison needs a modulo the fabric cannot do",
      ],
      correct: 0,
      explain:
        "With one pointer for write and one for read, both an empty FIFO and a full one have them equal: empty because the reader has caught up with the writer, full because the writer has gone a whole lap and caught up with the reader from behind. The pointers alone carry no information about which happened. The usual fixes are an extra count, a full or empty flag, or pointers one bit wider than the address, whose top bit records the lap.",
    },
    {
      q: "Why is a sine table scaled by 2^(N-1) - 1 rather than 2^(N-1)?",
      options: [
        "Two's complement is asymmetric — it reaches -128 but only +127 in eight bits — so scaling by 128 clips the positive peaks only, putting a DC offset into the table",
        "It leaves a bit of headroom so that the multiplier downstream of the table cannot overflow when two full-scale samples are summed at its input",
        "The odd scale factor halves the memory needed, because the top code is never reached, so the whole table can be stored one bit narrower",
        "It keeps every entry below 0x80, which makes the ROM contents readable as plain hex and easy to diff against a reference table by eye",
      ],
      correct: 0,
      explain:
        "Eight-bit two's complement runs from -128 to +127, so a sine scaled by 128 wants +128 at its positive peak, a code that does not exist, while its negative peak of -128 fits. The positive peaks clip (or wrap to -128 with `to_signed`), and the table is no longer symmetric, which puts a small DC offset and distortion into it. Scaling by 127 keeps both peaks representable; it is not about downstream headroom or storage, since every entry still needs all eight bits.",
    },
    {
      q: "What goes wrong if the occupancy count is updated with two separate if-statements, one adding and one subtracting?",
      options: [
        "The count goes metastable, since two updates arriving within the same clock period violate the setup time of the counter's own register",
        "On a simultaneous read and write both fire, the later assignment wins, and the count drifts by one — so the FIFO works for a long time and then reports full while half empty",
        "Nothing: two if-statements assigning the same signal are exactly equivalent to one if/elsif, and the synthesiser builds the same adder from either",
        "It fails to synthesise, because a signal driven from two separate if-statements inside one process is treated as having two drivers and rejected",
      ],
      correct: 1,
      explain:
        "This is the bug the last testbench check exists to find, and it is invisible until the FIFO has run long enough for the drift to matter.",
    },
  ],
};

export default M07;
