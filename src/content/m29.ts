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
    starting a transaction simultaneously), <strong>clock stretching</strong> (Section 29.5), <strong>repeated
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
      html: `Deliberately reintroduce the <code>not sda</code> bug from Section 29.4 into a copy of Example 2, then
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
      the real mechanism Section 29.6 names but doesn't implement — genuinely useful for the common real pattern of
      writing a register address, then immediately reading its value, all within one uninterrupted bus transaction.`,
    },
  ],

  quiz: [
    {
      q: "What does 'open-drain' mean, and why does I2C require it?",
      options: [
        "A device can pull a wire LOW or release it, a pull-up bringing it HIGH — never drive HIGH itself, which is what lets many devices share two wires",
        "Every device may drive the wire both high and low, and the term describes the buffer's construction rather than any constraint on how it is used",
        "The bus is left without pull-up resistors, so a released wire floats and the receiver decides by comparing the two lines against each other",
        "It applies to SCL only, the clock being the one line more than one device may hold, while SDA is driven push-pull by whichever end is sending",
      ],
      correct: 0,
      explain:
        "An open-drain output can only pull the wire low or let go of it; a pull-up resistor brings a released wire high. Because no device ever drives high, two devices driving at once cannot fight: if any one pulls low the line is low, otherwise it is high (a wired-AND). That is what lets any number of devices share SDA and SCL, and it applies to both lines, since slaves hold SCL low to stretch the clock.",
    },
    {
      q: "How does I2C signal a START condition?",
      options: [
        "Both SDA and SCL go high at the same moment, the simultaneous release being what tells every device on the bus that a transfer is starting",
        "SCL rises while SDA is being held low, which is a combination that cannot occur once a byte is under way and so marks the beginning",
        "SDA falls while SCL is still HIGH — a transition forbidden everywhere else in a transfer, which makes it an unambiguous framing marker",
        "A dedicated start bit is sent first, in the manner of UART, after which the address and data bytes follow on the falling clock edges",
      ],
      correct: 2,
      explain:
        "In normal data transfer SDA only changes while SCL is low and must be stable while SCL is high. A START is the one deliberate exception: SDA falls while SCL is high, a transition that cannot occur in the middle of a transfer, so every device recognises it unambiguously. STOP is the mirror image, SDA rising while SCL is high. There is no separate start bit, as in UART.",
    },
    {
      q: "After the 8 address+R/W bits, what happens during the ACK bit specifically?",
      options: [
        "The acknowledgement travels on its own wire rather than on SDA, which is why an I2C bus is described as two wires plus an acknowledge",
        "The sender releases SDA entirely, driving 'Z', and the receiver pulls it low for ACK or leaves it alone for NACK — direction reverses for this one bit",
        "The sender goes on driving SDA as it did for the data bits, and the receiver signals its acknowledgement by stretching the clock line low",
        "The clock stops entirely at that point and does not resume until software on the master side has read and cleared the status register",
      ],
      correct: 1,
      explain:
        "For the ninth clock after the eight address and R/W bits, the master releases SDA (drives 'Z' in VHDL) and the addressed slave pulls it low to acknowledge. If no device answers, nothing pulls the line low and the pull-up makes it high, which is NACK. So for this one bit the direction of SDA reverses, on the same wire; there is no separate acknowledge line, and clock stretching is a different mechanism.",
    },
    {
      q: "Why is `if sda = '0' then ack<='1' else ack<='0';` correct, while `ack <= not sda;` is a bug?",
      options: [
        "The explicit comparison simulates faster, because a conditional assignment schedules one transaction where the operator schedules two",
        "sda may be 'Z' during a NACK, and VHDL's `not 'Z'` is 'X' rather than '0' — only the explicit comparison treats a released line as a NACK",
        "There is no real difference between them: both map to the same inverter, and the explicit form is a matter of house style",
        "The `not` operator is not defined over std_logic at all, so the second form fails to compile once the signal is a resolved type",
      ],
      correct: 1,
      explain:
        "When nothing pulls SDA low, a simulation without a pull-up model leaves it at 'Z', and std_logic's `not 'Z'` is 'X', so `ack <= not sda` sets ack to 'X' on a NACK instead of 0. The explicit test `sda = '0'` is false for 'Z' (and for 'H' from a pull-up), so a released line correctly gives NACK. `not` is defined for std_logic and both compile; they just differ for values other than '0' and '1'.",
    },
    {
      q: "Why do this module's examples have the master generate SCL unconditionally, rather than making SCL open-drain too?",
      options: [
        "SCL is never open-drain in real I2C either: only the data line is shared, the clock always being driven push-pull by the single master",
        "It makes no difference to how the examples behave, so the simpler form was chosen and the distinction is purely one of electrical detail",
        "It deliberately sidesteps clock stretching and multi-master arbitration, which need an SCL a slave can also hold low, to keep START/STOP/ACK the focus",
        "An open-drain clock cannot be described in VHDL, because a signal driven to 'Z' by one process cannot also be a clock in another",
      ],
      correct: 2,
      explain:
        "In real I2C SCL is also open-drain, so a slave can hold it low to stretch the clock while it gets ready, and several masters can arbitrate for the bus. Modelling that needs more logic and harder testbenches, so the examples have the master drive SCL directly and leave out stretching and arbitration, keeping START, STOP and ACK the focus. An open-drain clock is easy to describe in VHDL; this is a scoping decision.",
    },
    {
      q: "(Stretch) What would happen if a DESELECTED slave's shift register still updated on every SCL edge in a naive I2C slave implementation, ignoring addressing entirely?",
      options: [
        "It is a concern for the master rather than the slaves, since the master is the one that has to reconcile what several devices put on the line",
        "Nothing would go wrong, because I2C has no per-device addressing: every transfer is broadcast and each slave decides what to act on",
        "The bus would notice the conflict and isolate the misbehaving device, which is what the arbitration mechanism in the specification exists to do",
        "It would shift in bits meant for a different device, since every slave shares the same SDA and SCL wires — the bug M28's chip-select discussion warned about",
      ],
      correct: 3,
      explain:
        "Every I2C slave sees the same SDA and SCL, and a transfer is meant only for the slave whose address matches. A slave that shifted on every SCL edge regardless of the address would collect the bytes sent to other devices, and could act on them or answer when it should be silent. It is the same bug as an SPI slave ignoring chip select. Arbitration resolves competing masters, not misbehaving slaves.",
    },
  ],
};

export default M29;
