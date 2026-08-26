/* ============================================================
   Module 29 — I2C Communication

   Generated from the legacy app.js by tools/migrate_module.py,
   then verified against the original by tools/verify_migration.py.
   Safe to hand-edit from here on; re-running the converter would
   overwrite it.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M29: ModuleInput = {
  id: "m29",
  index: 29,
  group: "EMBEDDED INTERFACES",
  title: "I2C Communication",
  tagline: "Two wires, several devices, and a physical trick — open-drain — that makes sharing them safe.",

  theory: [
    { kind: "heading", level: 2, text: "29.1 — What I2C is, and the physical trick that makes it work" },
    { kind: "prose", html: `<p><strong>I2C</strong> (Inter-Integrated Circuit) uses just two wires — <strong>SDA</strong> (data) and
    <strong>SCL</strong> (clock) — shared by potentially many devices at once. That sharing is only safe because of
    one physical idea neither UART nor SPI needed: every device's connection is <strong>open-drain</strong> — a
    device can only actively pull a wire <strong>LOW</strong>, or release it and let an external pull-up resistor
    bring it back HIGH. No device on the bus is ever allowed to actively drive a HIGH. That single rule is what lets
    an arbitrary number of devices share the same two wires without ever risking two of them fighting over driving
    opposite levels at once.</p>` },
    { kind: "heading", level: 2, text: "29.2 — START and STOP: framing via unusual transitions, not dedicated bits" },
    { kind: "prose", html: `<p>Everywhere else in an I2C transfer, SDA is only allowed to change while SCL is LOW — changing it while SCL is
    high would look exactly like a data bit changing mid-sample. I2C deliberately uses that exact "forbidden"
    transition as its framing signal:</p>` },
    {
      kind: "code",
      name: "i2c_conditions.txt",
      lang: "vhdl",
      source: `START : SDA falls while SCL is HIGH   (idle -> bus now active)
STOP  : SDA rises while SCL is HIGH   (bus active -> idle again)`,
    },
    { kind: "prose", html: `<p>This is the same idea as UART's start/stop bits (Module 26) — an unambiguous framing marker — just
    implemented as two specific SDA transitions instead of two dedicated bit slots.</p>` },
    {
      kind: "viz",
      viz: "i2cStartStop",
      config: {},
      title: "INTERACTIVE — STEP THROUGH A FULL TRANSACTION",
      caption: "Step through START, 8 address+R/W bits, the ACK bit, and STOP. Watch specifically where SDA is allowed to move relative to SCL — every transition happens while SCL is low, except the two deliberate exceptions that frame the whole transaction.",
    },
    { kind: "heading", level: 2, text: "29.3 — The byte format: 7-bit address + R/W, then ACK" },
    { kind: "prose", html: `<p>After START, the first byte is conventionally a 7-bit slave <strong>address</strong> plus one
    <strong>R/W bit</strong> (read or write), shifted MSB-first — same bit order as SPI (Module 28), the opposite of
    UART. After those 8 bits, the <strong>receiver</strong> (not the sender) takes over the wire for exactly one bit
    time: it pulls SDA low for <strong>ACK</strong> (acknowledged — "I'm here, I got that"), or leaves it alone
    (which the pull-up brings high) for <strong>NACK</strong> (not acknowledged — nobody answered, or the receiver
    can't continue).</p>` },
    {
      kind: "callout",
      tone: "foundation",
      label: "FOUNDATIONS: WHY ACK IS THE SECOND GENUINELY NEW IDEA HERE",
      html: `Neither UART nor SPI has anything like this: a bit in the middle of the byte stream whose <em>direction
      reverses</em> — the sender releases the wire and the receiver takes over, just for that one bit, then
      direction reverses back for the next byte. This is only possible at all because of open-drain: the sender
      simply stops actively driving (releases to 'Z'), and whatever the receiver does (or doesn't do) to the wire is
      what gets sampled. There's no dedicated "direction" signal anywhere — release-and-listen on a shared,
      open-drain wire is the entire mechanism.`,
    },
    { kind: "heading", level: 2, text: "29.4 — Generating the byte and reading the ACK" },
    {
      kind: "code",
      name: "i2c_byte_shift.vhd (core)",
      lang: "vhdl",
      source: `-- 8 data bits, MSB-first, shifted while SCL is low, held while SCL is high
shift_reg <= shift_reg(6 downto 0) & '0';

-- then: release SDA entirely for one bit-time and just watch the wire
sda <= shift_reg(7) when drive_en = '1' else 'Z';
...
if sda = '0' then
    ack_received <= '1';   -- ACK: something pulled the line low
else
    ack_received <= '0';   -- NACK: nothing did
end if;`,
    },
    { kind: "prose", html: `<p>Note the explicit <code>if sda = '0' ... else ...</code> rather than <code>not sda</code> — <code>sda</code>
    may be <code>'Z'</code> during a NACK (nothing pulling it anywhere), and VHDL's <code>not 'Z'</code> evaluates
    to <code>'X'</code> (unknown), not <code>'0'</code>. A genuine bug this module's own example code originally
    had, caught by tracing the NACK case by hand — worth remembering as a general open-drain gotcha: always compare
    explicitly against <code>'0'</code>/<code>'1'</code> rather than negating a signal that might be <code>'Z'</code>.</p>` },
    { kind: "heading", level: 2, text: "29.5 — This module's simplification: single master, no clock stretching" },
    { kind: "prose", html: `<p>This module's examples have the master generate SCL itself, unconditionally. Real I2C allows any device —
    including a slave — to hold SCL low a little longer ("clock stretching," pausing the bus while it's not ready),
    and allows more than one master to arbitrate for the bus. Both require SCL to <em>also</em> be open-drain
    (so a slave can hold it low even while the "master" tries to release it), which this module's examples
    deliberately don't implement, to keep the core START/STOP/ACK mechanism the sole focus.</p>` },
    {
      kind: "callout",
      tone: "stretch",
      label: "GOING FURTHER — WHY BOTH WIRES ARE OPEN-DRAIN IN A REAL I2C SYSTEM",
      html: `If SCL were push-pull (only the master ever drives it), a slave could never signal "wait, I'm not ready yet."
      Making SCL open-drain too means ANY device can hold it low, and the master must not treat "SCL didn't rise
      when I released it" as a fault — it's the bus telling it to wait. This module's fixed-timing examples
      sidestep that entirely (nobody but the currently-active component ever touches SCL), which is a completely
      reasonable simplification for learning the core mechanism, but is a genuine limitation worth naming
      explicitly rather than leaving implicit.`,
    },
    { kind: "heading", level: 2, text: "29.6 — What this module doesn't cover" },
    { kind: "prose", html: `<p>Real I2C controllers add <strong>multi-master arbitration</strong> (detecting and resolving two masters
    starting a transaction simultaneously), <strong>clock stretching</strong> (Section 19.5), <strong>repeated
    START</strong> (a second START without an intervening STOP, common when switching from a write to a read within
    one logical transaction), and <strong>10-bit addressing</strong> (an extension beyond the standard 7-bit
    address space). This module's examples cover the START/STOP/ACK fundamentals every one of those builds on.</p>` },
    {
      kind: "callout",
      tone: "stretch",
      label: "GOING FURTHER — WHERE I2C SHOWS UP IN PRACTICE",
      html: `I2C's two-wire, multi-device-sharing design makes it the default choice for connecting several low-speed
      sensors and small peripherals (temperature/humidity sensors, EEPROMs, real-time clocks, many display
      controllers) to one microcontroller or FPGA with minimal pin count — trading some speed (typically far
      slower than SPI) for that pin economy and native multi-device support.`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — START/STOP Condition Generator" },
    { kind: "prose", html: `<p>Generates the two special bus conditions on demand: SDA falling while SCL is still high (START), and SDA
    rising while SCL is still high (STOP).</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/29-i2c-communication/examples/ex1_i2c_start_stop_gen.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex1_i2c_start_stop_gen.vhd (core)",
      lang: "vhdl",
      source: `when S_START1 =>
    sda_reg  <= '0';   -- SDA falls; SCL still '1' -- this IS the START condition
    ...
when S_STOP2 =>
    sda_reg <= '1';    -- SDA rises; SCL still '1' -- this IS the STOP condition`,
    },
    { kind: "run", exercise: "ex1_i2c_start_stop_gen", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "HOW THE TESTBENCH VERIFIES THIS",
      html: `A cycle-accurate model of this exact FSM confirms the START condition (sda='0' while scl='1') is visible
      exactly 1 clock edge after <code>gen_start</code>, and that the STOP condition (sda='1' while scl='1') is
      visible exactly 3 clock edges after <code>gen_stop</code> — checked at precisely those edges.`,
    },
    { kind: "heading", level: 2, text: "Example 2 — Byte Shift + ACK" },
    { kind: "prose", html: `<p>Shifts one byte out MSB-first, synchronized to a self-generated SCL, then releases SDA for one bit-time and
    reads back whatever it finds — ACK or NACK.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/29-i2c-communication/examples/ex2_i2c_byte_shift.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex2_i2c_byte_shift.vhd (core)",
      lang: "vhdl",
      source: `if bit_index = 0 then
    drive_en <= '0';           -- release sda for the ack bit
    state    <= S_ACK_LOW;
...
if sda = '0' then
    ack_reg <= '1';             -- ACK
else
    ack_reg <= '0';             -- NACK`,
    },
    { kind: "run", exercise: "ex2_i2c_byte_shift", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "HOW THE TESTBENCH VERIFIES THIS",
      html: `Two scenarios: with the testbench pulling <code>sda</code> low during the ack window,
      <code>ack_received</code> correctly reads '1' (ACK); with nothing driving it (left floating at 'Z'),
      it correctly reads '0' (NACK) — confirming the explicit <code>if sda='0'</code> comparison from Section
      19.4 handles both cases correctly, unlike the <code>not sda</code> version that doesn't.`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH — TRY THIS YOURSELF",
      html: `Deliberately reintroduce the <code>not sda</code> bug from Section 19.4 into a copy of Example 2, then
      re-run the NACK scenario. You should see <code>ack_received</code> come back as <code>'X'</code> rather than
      a clean '0' — a concrete demonstration of exactly why explicit comparison against '0'/'1' matters whenever a
      signal might be <code>'Z'</code>.`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — Sequence a Full I2C Transaction" },
    { kind: "prose", html: `<p><strong>Target time: ~25 minutes.</strong> Example 1 and Example 2 are already instantiated for you — your
    job is the genuinely new piece: a small FSM that sequences START, a byte-plus-ACK, and STOP into one real
    transaction, waiting on each sub-component's own handshake along the way.</p>` },
    { kind: "heading", level: 2, text: "Spec" },
    { kind: "prose", html: `<p>Fill in the four TODO states in the given process:</p>

<ol>
      <li><code>S_IDLE</code>: on <code>begin_tx='1'</code>, pulse <code>gen_start_p</code>, reset
      <code>delay_count</code> to 0, move to <code>S_STARTING</code>.</li>
      <li><code>S_STARTING</code>: count <code>delay_count</code> up each cycle; once it reaches
      <code>START_DELAY-1</code>, pulse <code>send_byte_p</code>, move to <code>S_SENDING</code>.</li>
      <li><code>S_SENDING</code>: wait for <code>ex2_done='1'</code> (a real handshake); when it arrives, latch
      <code>ex2_ack</code> into <code>ack_reg</code>, pulse <code>gen_stop_p</code>, move to
      <code>S_STOPPING</code>.</li>
      <li><code>S_STOPPING</code>: wait for <code>ex1_busy='0'</code>; when it drops, pulse <code>done_p</code>,
      move to <code>S_DONE</code>.</li>
    </ol>` },
    {
      kind: "callout",
      tone: "note",
      label: "WHAT SHOULD HAPPEN",
      html: `One <code>begin_tx</code> pulse produces a complete, correctly-ordered transaction: START condition, 8 bits
      of <code>tx_byte</code> shifted out MSB-first, the ACK bit sampled and latched, then STOP — with
      <code>tx_done</code> pulsing only once everything has genuinely finished.`,
    },
    {
      kind: "fileRef",
      label: "Also needed: both example files (compile all four together)",
      files: [
        { path: "modules/29-i2c-communication/coursework/coursework_skeleton.vhd", note: "Skeleton to edit" },
        { path: "modules/29-i2c-communication/coursework/coursework_tb.vhd", note: "Self-checking testbench (don't edit)" },
      ],
    },
    {
      kind: "code",
      file: "modules/29-i2c-communication/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m29", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "idle", label: "S_IDLE pulses gen_start_p on begin_tx" },
        { id: "starting", label: "S_STARTING counts to START_DELAY-1 then pulses send_byte_p" },
        { id: "sending", label: "S_SENDING waits for ex2_done, latches ack, pulses gen_stop_p" },
        { id: "stopping", label: "S_STOPPING waits for ex1_busy='0' before pulsing done_p" },
      ],
    },
    {
      kind: "solution",
      files: [
        "modules/29-i2c-communication/solutions/coursework_solution.vhd",
      ],
      html: `<p>Reference solution on disk at: — try it yourself first.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH GOAL — OPTIONAL",
      html: `Extend the sequencer with a <code>S_REPEATED_START</code> path: after one transaction's ACK, instead of
      always going to <code>S_STOPPING</code>, conditionally pulse <code>gen_start_p</code> again directly (a
      "repeated START," skipping the STOP entirely) when an added <code>repeated_start</code> input is high. This is
      the real mechanism Section 19.6 names but doesn't implement — genuinely useful for the common real pattern of
      writing a register address, then immediately reading its value, all within one uninterrupted bus transaction.`,
    },
  ],

  quiz: [
    {
      q: "What does 'open-drain' mean, and why does I2C require it?",
      options: [
        "Every device can drive both HIGH and LOW freely — open-drain is just a marketing term with no real constraint",
        "A device can only actively pull a wire LOW or release it (a pull-up brings it HIGH) — never drive HIGH itself. This is what lets multiple devices share the same two wires without contention",
        "It means the bus has no pull-up resistors at all",
        "It only applies to the SCL line, never SDA",
      ],
      correct: 1,
    },
    {
      q: "How does I2C signal a START condition?",
      options: [
        "A dedicated start bit, like UART's",
        "SDA falls while SCL is still HIGH — a transition that's forbidden everywhere else in a transfer, making it an unambiguous framing marker",
        "SCL rises while SDA is low",
        "Both SDA and SCL go high simultaneously",
      ],
      correct: 1,
    },
    {
      q: "After the 8 address+R/W bits, what happens during the ACK bit specifically?",
      options: [
        "The sender continues driving SDA as normal",
        "The sender releases SDA entirely (drives 'Z'), and the receiver pulls it low for ACK or leaves it alone (NACK) — direction genuinely reverses for just this one bit",
        "The clock stops entirely until software intervenes",
        "ACK is a separate wire, not part of SDA at all",
      ],
      correct: 1,
    },
    {
      q: "Why is `if sda = '0' then ack<='1' else ack<='0';` correct, while `ack <= not sda;` is a bug?",
      options: [
        "There's no real difference — both are equally correct",
        "sda may be 'Z' during a NACK (nothing driving it), and VHDL's `not 'Z'` evaluates to 'X' (unknown), not '0' — only the explicit comparison correctly treats 'Z' as NACK",
        "`not` cannot be used on std_logic signals at all",
        "The explicit form is slower to simulate, not more correct",
      ],
      correct: 1,
    },
    {
      q: "Why do this module's examples have the master generate SCL unconditionally, rather than making SCL open-drain too?",
      options: [
        "SCL is never open-drain in real I2C either",
        "It deliberately sidesteps clock stretching and multi-master arbitration (which require an open-drain SCL a slave can also hold low) to keep the core START/STOP/ACK mechanism the sole focus",
        "Open-drain SCL is impossible to implement in VHDL",
        "It has no effect on functionality either way",
      ],
      correct: 1,
    },
    {
      q: "(Stretch) What would happen if a DESELECTED slave's shift register still updated on every SCL edge in a naive I2C slave implementation, ignoring addressing entirely?",
      options: [
        "Nothing — I2C has no concept of addressing multiple slaves",
        "It would incorrectly shift in bits meant for a completely different device, since multiple slaves' SDA/SCL lines are the same shared wires — exactly the same class of bug Module 28's SPI chip-select discussion warned about",
        "The bus would automatically detect and disconnect the misbehaving slave",
        "This is only a concern for the master, never for slaves",
      ],
      correct: 1,
    },
  ],
};

export default M29;
