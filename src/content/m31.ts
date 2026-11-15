/* ============================================================
   Module 31 — Source-Synchronous & High-Speed I/O

   Deliberately scoped to the LOGIC around a fast link rather than the
   primitives inside it. OSERDES, ISERDES and ODDR are device-specific,
   need vendor libraries to simulate, and pin a design to one part. What
   they are wired to is ordinary RTL, and it is where the bugs are.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M31: ModuleInput = {
  id: "m31",
  index: 31,
  group: "EMBEDDED INTERFACES",
  title: "Source-Synchronous & High-Speed I/O",
  tagline:
    "Bits arrive with no punctuation. Finding where one word ends and the next begins is the whole problem.",

  theory: [
    { kind: "heading", level: 2, text: "31.1 — Why fast links stop looking like M26–M30" },
    {
      kind: "prose",
      html: `<p>UART, SPI and I2C all share a comfort: the clock and the data travel together, slowly enough that the
      receiver can sample in the middle of a bit and be confident. At a few hundred megabits that stops working. A
      bit is a nanosecond wide, the trace delay between clock and data is a meaningful fraction of that, and there is
      no "middle" you can rely on without measuring.</p>
      <p>The answers come in layers: <strong>source-synchronous</strong> clocking, where the transmitter forwards a
      clock alongside the data so both suffer the same trace delay; hard <strong>SERDES</strong> blocks that shift
      at rates the fabric cannot reach; and, above both, framing and alignment logic. This module is about that top
      layer — because it is the part that is portable, the part you write yourself, and the part that goes wrong.</p>`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "What this module deliberately does not cover",
      html: `<p><code>OSERDES</code>, <code>ISERDES</code>, <code>ODDR</code> and <code>IDELAY</code> are
      <em>device primitives</em>. They need vendor simulation libraries, they differ between families, and they tie
      a design to one part. Everything in this course so far has been portable VHDL that runs on any simulator, and
      that is worth keeping.</p>
      <p>This is the same honest limit as synthesis and timing analysis: real, important, and not something a
      simulator-only course can teach without pretending. When you reach a real high-speed interface you will
      instantiate those primitives from the vendor's template — and the logic around them is what you will actually
      have to get right.</p>`,
    },
    { kind: "heading", level: 2, text: "31.2 — Bit order is a protocol, not a preference" },
    {
      kind: "prose",
      html: `<p>A serialiser has to send one bit at a time, so someone has to decide which end goes first. There is
      no correct answer — UART and Ethernet send LSB first, most SPI devices send MSB first, and 8b/10b has its own
      convention.</p>
      <p>What matters is that both ends agree. Get it wrong and the link locks perfectly, delivers a steady stream
      of bytes, and every one of them is bit-reversed. That reads as data corruption and is actually a convention
      mismatch, which is a very different thing to debug.</p>`,
    },
    { kind: "heading", level: 2, text: "31.3 — The receiver's real problem: no punctuation" },
    {
      kind: "prose",
      html: `<p>Here is the thing that surprises people. A serial link delivers
      <code>…1011001110…</code> and <strong>nothing in it says where one byte ends and the next begins.</strong>
      There is no gap, no start bit, no framing at all once you are past the low-speed protocols.</p>
      <p>Guess the boundary wrong by a single bit and every byte you produce is a blend of two real ones. The data
      looks plausible. It is entirely wrong. And no word-level parity or checksum will explain why, because the
      words being checked are not the words that were sent.</p>`,
    },
    {
      kind: "viz",
      viz: "commaAlign",
      config: {},
      title: "INTERACTIVE — THE SAME BITS, CUT IN THE WRONG PLACES",
      caption: "Drag the receiver's guess. The bits on the wire never change; only where the receiver decides a byte starts. At every offset but zero it produces a steady stream of plausible bytes, each one the tail of a real byte glued to the head of the next — no errors, no dropped data, nothing to alarm anyone. That is what a link with no alignment looks like, and why the receiver hunts for a pattern that cannot occur in data.",
    },
    {
      kind: "callout",
      tone: "foundation",
      label: "The comma",
      html: `<p>The standard answer is a <strong>comma</strong>: a bit pattern the transmitter sends that cannot
      occur anywhere else in the encoded stream — including <em>across</em> a word boundary, which is the hard
      part and the reason line codes like 8b/10b exist at all. The receiver shifts bits in continuously and
      watches for it.</p>
      <p>Alignment is a state you <em>enter</em>, not a thing you re-check every word. Once the boundary is known
      it stays known until something breaks the link, at which point you re-hunt.</p>`,
    },
    { kind: "heading", level: 2, text: "31.4 — Why a variable, again" },
    {
      kind: "prose",
      html: `<p>The comma test has to see the shift register <em>including</em> the bit arriving on this edge. Read
      the register signal instead and you are testing the previous seven bits plus one stale one, so the match fires
      one bit late and the receiver locks to the wrong boundary — permanently, steadily, and producing perfectly
      consistent wrong bytes.</p>
      <p>That is the third time in this course a signal-versus-variable choice has decided whether a design is
      right: Module 7's FIFO count, Module 8's running total, and now this. The pattern is always the same —
      whenever a decision made <em>this cycle</em> depends on a value computed <em>this cycle</em>, a signal is one
      delta too slow.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "Try this yourself",
      html: `<p>Once your aligner works, add a loss-of-lock path: if no comma has been seen for, say, 64 words,
      drop <code>aligned</code> and start hunting again. Real receivers need it, because a cable being unplugged
      and replugged mid-stream is not a rare event. Then ask yourself what happens if a comma pattern appears in
      the data by chance — and what a line code does about that.</p>`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — An 8:1 serialiser" },
    {
      kind: "prose",
      html: `<p>Takes a byte, emits it one bit per clock, least-significant first, with a start-of-word strobe. It
      refuses a new word while it is still shifting — a load mid-word would corrupt the word in flight without the
      receiver noticing anything unusual, since it would still count eight bits.</p>`,
    },
    { kind: "code", file: "modules/31-high-speed-io/examples/ex1_serialiser.vhd" },
    { kind: "code", file: "modules/31-high-speed-io/examples/ex1_serialiser_tb.vhd" },
    { kind: "run", exercise: "ex1_serialiser", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "0x53 is 0101_0011",
      html: `<p>So LSB-first it goes out as <code>1, 1, 0, 0, 1, 0, 1, 0</code> — worth reading off the binary
      yourself before running it, because the reversed version looks just as reasonable on a waveform and you want
      to know which one you are expecting.</p>`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — find the word boundary" },
    {
      kind: "prose",
      html: `<p>Your receiver joins a stream already in progress. It gets bits, one per clock, and no help. Somewhere
      in there is a comma — <code>0xBC</code>, which is K28.5's value in 8b/10b — and after it, data.</p>`,
    },
    { kind: "heading", level: 3, text: "Spec" },
    {
      kind: "prose",
      html: `<p>The shift register is given, and so is the variable holding it including this cycle's bit. Fill in
      the rest:</p>
      <ol>
        <li>Default <code>valid</code> low. It is a one-cycle strobe, not a level you leave high.</li>
        <li>While <strong>not</strong> locked: compare the register against the comma. On a match, lock and reset
        the bit counter. <strong>Do not emit the comma as data</strong> — it is punctuation.</li>
        <li>Once locked: count bits, and every eighth one latch the register into <code>d_out</code> and pulse
        <code>valid</code>.</li>
      </ol>
      <p>The stream is 5 garbage bits, then <code>0xBC</code>, then <code>0x53</code>, then <code>0xC1</code>. Two
      words should come out.</p>`,
    },
    {
      kind: "callout",
      tone: "note",
      label: "The garbage is chosen, not random",
      html: `<p>No eight-bit window before the real comma matches <code>0xBC</code>. A false lock would be a far
      more confusing failure than no lock — and fixing it would mean redesigning the stream, not the receiver. That
      is exactly the problem a line code solves properly, by making the comma unrepresentable in data.</p>`,
    },
    {
      kind: "fileRef",
      label: "Files for this exercise",
      files: [
        {
          path: "modules/31-high-speed-io/coursework/coursework_skeleton.vhd",
          note: "Skeleton to edit",
        },
        {
          path: "modules/31-high-speed-io/coursework/coursework_tb.vhd",
          note: "Self-checking testbench — don't edit",
        },
      ],
    },
    {
      kind: "code",
      file: "modules/31-high-speed-io/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m31", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "why_align", label: "I can explain why a serial stream has no inherent word boundary" },
        { id: "bitorder", label: "I understand that bit order is an agreement, and what a mismatch looks like" },
        { id: "comma", label: "I can say why a comma must be impossible in data, including across word boundaries" },
        { id: "variable", label: "I can explain why the comma test needs a variable rather than the register signal" },
        { id: "works", label: "My aligner passes all four checks, including not locking early" },
      ],
    },
    {
      kind: "solution",
      html: `<p>Note what is <em>absent</em>: the comma is never emitted as data, and <code>valid</code> is defaulted
      low at the top of the branch rather than cleared in an else. Both are the kind of thing that works by accident
      until the one cycle where it doesn't.</p>`,
      files: ["modules/31-high-speed-io/solutions/coursework_solution.vhd"],
    },
    {
      kind: "callout",
      tone: "note",
      label: "Where this goes next",
      html: `<p>Put Module 7's FIFO after the aligner and you have an elastic buffer, which is how a receiver
      copes with its recovered clock being a few parts per million away from its own. That combination — align,
      then absorb the rate difference — is the shape of essentially every high-speed receiver.</p>`,
    },
  ],

  quiz: [
    {
      q: "Why does a high-speed serial receiver need comma detection at all?",
      options: [
        "To detect transmission errors, since a comma that arrives corrupted tells the receiver the link has degraded before any data is lost",
        "To decide the bit order, the comma being asymmetric so that a receiver can tell whether it is being sent LSB-first or MSB-first",
        "To recover the clock from the data, the comma being the one pattern guaranteed to contain a transition the PLL can lock its phase to",
        "The bit stream carries nothing marking where one word ends and the next begins — guess wrong by one bit and every byte is a blend of two real ones",
      ],
      correct: 3,
      explain:
        "A serial link delivers a continuous stream of bits, and nothing in the bits themselves says where each word starts. If the receiver's guess is one bit off, every word it assembles is made of the end of one real word and the start of the next. A comma is a special pattern the receiver can search for to find the true word boundary. Clock recovery and error detection are separate problems.",
    },
    {
      q: "What must be true of a comma pattern?",
      options: [
        "It must occur at least once in every byte, so that a receiver which loses alignment can recover it within a single word time",
        "It must be impossible in encoded data, including across a word boundary — a large part of why line codes like 8b/10b exist at all",
        "It must be all ones, giving the maximum transition density and therefore the strongest signal for the clock recovery loop to lock to",
        "It must be identical on every link in a system, so that a receiver moved from one link to another does not need reconfiguring",
      ],
      correct: 1,
      explain:
        "The receiver aligns by searching the bit stream for the comma, so the comma must never appear anywhere else, either inside an encoded word or across the boundary between two words; otherwise the receiver would align to a false position. 8b/10b's coding ensures exactly this for its K28.5 comma, which is a large part of why it is used. A comma is sent occasionally, not in every byte, and an all-ones pattern carries no transitions at all.",
    },
    {
      q: "The transmitter sends LSB-first and the receiver assumes MSB-first. What do you see?",
      options: [
        "A perfectly stable link delivering a steady stream of bit-reversed bytes — which reads as corruption but is a convention mismatch",
        "A checksum failure on every frame, the payload arriving intact but the trailing check bytes computed over the reversed order",
        "A link that never achieves alignment, since the comma pattern reversed is not a legal codeword and the detector never matches",
        "Intermittent errors whose rate rises with cable length, because the reversal shifts where in the eye the receiver samples each bit",
      ],
      correct: 0,
      explain:
        "Reversing the bit order changes each byte's value but nothing about the link's timing or framing, so it runs stably and delivers a steady stream of bytes, all bit-reversed. That looks like data corruption, but it is completely consistent and reproducible, which is the clue that it is a convention mismatch. It does not depend on cable length, and data arriving reliably wrong is not the same as a link failing to align.",
    },
    {
      q: "Why must the comma comparison use a variable holding this cycle's shift register?",
      options: [
        "Reading the register signal tests the previous seven bits plus one stale one, so the match fires late and the receiver locks to the wrong boundary — consistently",
        "Because a signal cannot be compared against a constant inside a clocked process without an intermediate variable to hold the comparison's operand",
        "For simulation speed: comparing a variable resolves within the process where comparing a signal schedules a transaction on every clock edge",
        "It does not matter which is used: both hold the same eight bits by the time the comparison is evaluated, so either form detects the comma",
      ],
      correct: 0,
      explain:
        "Same shape as M07's FIFO count and M08's running total: a decision made this cycle that depends on a value computed this cycle.",
    },
    {
      q: "Why does this module avoid OSERDES, ISERDES and ODDR?",
      options: [
        "They are covered in Module 30 alongside the output stage, so repeating them here would duplicate material the reader has already seen",
        "They can only be instantiated from Verilog, the vendor's VHDL component declarations having been withdrawn in recent tool versions",
        "They are device primitives needing vendor libraries and a specific family, which would end the course's portability — the same honest limit as synthesis",
        "They have been superseded on current parts, where the same function is reached through the transceiver wizard rather than by instantiating a primitive",
      ],
      correct: 2,
      explain:
        "OSERDES, ISERDES and ODDR are Xilinx device primitives: they need the vendor's simulation libraries and exist only for particular device families, so code using them no longer runs on other simulators or other parts. The course keeps its examples portable, so it models serialisation in plain VHDL and stops where vendor primitives would be needed, the same limit it accepts for synthesis. The primitives are not obsolete and can be used from VHDL.",
    },
    {
      q: "Why does the serialiser refuse a load while it is still shifting?",
      options: [
        "To save power: accepting a load mid-word would mean clocking the input register on every cycle rather than only at a word boundary",
        "A mid-word load would corrupt the word in flight without the receiver noticing anything unusual — it still counts eight bits and still produces a byte",
        "The shift register is read-only while a word is in progress, so a load attempted then would be dropped by the register rather than by the control logic",
        "To keep the start-of-word strobe aligned to the clock, since a load part-way through would move the strobe off the boundary the receiver expects",
      ],
      correct: 1,
      explain:
        "If a new word were loaded while the previous one was still shifting out, the bits already sent would belong to the old word and the rest to the new one. The receiver would still count eight bits and assemble a byte, so the corruption would be invisible: a plausible but wrong value. Refusing the load until the word is complete guarantees that each word goes out whole. It is about data integrity, not power.",
    },
  ],
};

export default M31;
