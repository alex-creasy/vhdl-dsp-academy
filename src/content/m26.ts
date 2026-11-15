/* ============================================================
   Module 26 — UART Communication

   Generated from the legacy app.js by tools/migrate_module.py,
   then verified against the original by tools/verify_migration.py.
   Safe to hand-edit from here on; re-running the converter would
   overwrite it.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M26: ModuleInput = {
  id: "m26",
  index: 26,
  group: "EMBEDDED INTERFACES",
  title: "UART Communication",
  tagline: "The simplest real embedded interface there is — and the first time this course's hardware has to talk to something that doesn't share its clock.",

  theory: [
    { kind: "heading", level: 2, text: "26.1 — What UART is, and why it needs no shared clock" },
    { kind: "prose", html: `<p>A <strong>UART</strong> (Universal Asynchronous Receiver/Transmitter) sends bytes one bit at a time over a
    single wire, with no separate clock line at all — "asynchronous" is the operative word. Both ends simply agree,
    in advance, on a <strong>baud rate</strong> (bits per second) and a <strong>frame shape</strong>, then each side
    free-runs its own local timing from that agreement alone. This is exactly how a USB-to-serial adapter, a GPS
    module, or a debug console talks to an FPGA — no shared PLL, no negotiation, just two wires (TX and RX) and a
    prior agreement on timing.</p>` },
    { kind: "heading", level: 2, text: "26.2 — The frame" },
    { kind: "prose", html: `<p>The line idles <strong>high</strong>. One UART frame, in order:</p>` },
    {
      kind: "code",
      name: "uart_frame.txt",
      lang: "vhdl",
      source: `idle(1) -> START(0) -> bit0 -> bit1 -> ... -> bit7 -> STOP(1) -> idle(1)...`,
    },
    { kind: "prose", html: `<p>A <strong>start bit</strong> (the line dropping to 0) tells the receiver "a byte begins now." Then 8 data
    bits, <strong>LSB first</strong> — the opposite convention from SPI (Module 28), worth remembering precisely
    because it trips people up when working with both interfaces in the same project. Finally a <strong>stop
    bit</strong> (the line returning to 1) — really just a guaranteed idle period confirming the frame ended cleanly.
    That's the entire protocol: one start bit, eight data bits, one stop bit, repeat.</p>` },
    {
      kind: "viz",
      viz: "uartFrame",
      config: { byte: 0x53 },
      title: "INTERACTIVE — BUILD A FRAME, BIT BY BIT",
      caption: "Set a byte value, then press PLAY or STEP. Watch the frame assemble on the TX line (start bit, then LSB-first data, then stop bit), and watch the receiver's decoded byte reassemble in step, one confirmed bit at a time.",
    },
    { kind: "heading", level: 2, text: "26.3 — Generating a bit period: the baud tick" },
    { kind: "prose", html: `<p>Both TX and RX need to know how many system clock cycles make up one bit period. In a real design this is a
    generic computed as <code>CLKS_PER_BIT = CLK_FREQ_HZ / BAUD_RATE</code> (e.g. 100 MHz / 115200 baud ≈ 868). This
    module's examples use a small <code>CLKS_PER_BIT</code> generic directly (4, by default) — the same "small
    numbers, same structure" approach Module 13's CIC decimator used for its decimation factor, so a full frame only
    takes a few dozen clock edges to simulate and trace by hand.</p>` },
    { kind: "heading", level: 2, text: "26.4 — Transmitting: a shift-out FSM" },
    { kind: "prose", html: `<p>The transmitter is a small FSM (IDLE → START_BIT → DATA_BITS → STOP_BIT) plus a bit-period counter — you've
    built exactly this shape of state machine before, in Module 5. Each state holds the line at the right level for
    exactly <code>CLKS_PER_BIT</code> cycles, then advances. The 8 data bits are just Module 4's shift register
    concept again, read out one bit per counter rollover instead of all at once.</p>` },
    {
      kind: "callout",
      tone: "foundation",
      label: "FOUNDATIONS: WHY LSB FIRST, AND WHY \"ASYNCHRONOUS\" DOESN'T MEAN \"UNTIMED\"",
      html: `UART sends the least-significant bit first purely by historical convention (it traces back to how early
      hardware shift registers were wired) — there's no deeper reason, but it's a fact you have to know, not derive.
      And "asynchronous" doesn't mean timing doesn't matter — it means there's no shared clock <em>wire</em>. Timing
      matters enormously: both ends must agree on the baud rate closely enough (typically within a percent or two)
      that neither side's frame overruns before the other's counter finishes. The lack of a shared clock is exactly
      why the receiver — not the transmitter — carries almost all of this module's real complexity.`,
    },
    { kind: "heading", level: 2, text: "26.5 — Receiving: finding the start bit, then sampling at the middle" },
    { kind: "prose", html: `<p>The receiver has no clock in common with whatever is sending it data, so it can't simply sample on every
    edge — it has to find the start bit itself (a falling edge while idle), then sample every following bit at its
    <strong>midpoint</strong>: as far from both surrounding edges as possible, the most timing-tolerant instant in
    the whole bit period. Concretely: wait half a bit period from the falling edge (confirming, at that midpoint,
    that it's really a start bit and not a glitch), then every subsequent midpoint is exactly one full bit period
    later — a plain counter keeps every following sample centred without ever needing to look at the line to
    resynchronise again.</p>` },
    {
      kind: "code",
      name: "rx_midpoint_idea.vhd",
      lang: "vhdl",
      source: `-- after the start bit's midpoint is confirmed, every later bit's
-- midpoint is just "one more full bit period from here" — no
-- re-synchronisation needed until the next frame starts
if clk_count = CLKS_PER_BIT - 1 then
    clk_count <= 0;
    shift_reg(bit_index) <= rx;   -- sampled exactly at this bit's midpoint
    ...`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "GOING FURTHER — WHY MIDPOINT SAMPLING TOLERATES CLOCK MISMATCH",
      html: `Two independent clocks are never in <em>perfect</em> agreement — a receiver's idea of "one bit period" will
      always drift slightly from the transmitter's. Sampling at the midpoint is what makes standard UART tolerate
      this in practice: as long as the two clocks agree closely enough that the accumulated drift across 10 bit
      periods (start + 8 data + stop) stays well under half a bit period, every sample still lands on the correct
      side of the bit. This is also exactly why UART frames are kept short (one byte at a time, framed individually)
      rather than sending, say, a 64-byte block with only one start bit — drift has far less distance to accumulate
      before the next resynchronising start bit comes along.`,
    },
    { kind: "heading", level: 2, text: "26.6 — What this module doesn't cover" },
    { kind: "prose", html: `<p>Real UART peripherals commonly add a <strong>parity bit</strong> (a simple error-detection bit inserted
    before the stop bit), <strong>hardware flow control</strong> (RTS/CTS lines, letting a receiver signal "pause" —
    conceptually similar to Module 23's TREADY backpressure, just on dedicated wires instead of inside the same
    protocol), and a small <strong>FIFO</strong> on each side so software doesn't have to service every single byte
    the instant it arrives. This module's examples cover the framing and sampling fundamentals underneath all of
    that — worth knowing the boundary exists before assuming a plain UART core does more than it does.</p>` },
    {
      kind: "callout",
      tone: "stretch",
      label: "GOING FURTHER — WHERE UART SHOWS UP IN PRACTICE",
      html: `Nearly every microcontroller and FPGA dev board exposes at least one UART, usually wired to a USB-to-serial
      chip for a debug console — it's very likely the first interface you'll bring up on real hardware, precisely
      because it needs no protocol negotiation, no addressing, nothing beyond an agreed baud rate. GPS receivers,
      Bluetooth/Wi-Fi modules, and countless sensors default to a UART interface for exactly this reason: it's the
      lowest common denominator two arbitrary devices can almost always talk over.`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — UART Transmitter" },
    { kind: "prose", html: `<p>Shifts one byte out onto <code>tx</code> as a complete frame: start bit, 8 data bits LSB-first, stop bit.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/26-uart-communication/examples/ex1_uart_tx.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex1_uart_tx.vhd (core)",
      lang: "vhdl",
      source: `when DATA_BITS =>
    tx_reg <= shift_reg(bit_index);           -- LSB (bit 0) first
    if clk_count = CLKS_PER_BIT - 1 then
        clk_count <= 0;
        if bit_index = 7 then
            state <= STOP_BIT;
        else
            bit_index <= bit_index + 1;
        end if;
    else
        clk_count <= clk_count + 1;
    end if;`,
    },
    { kind: "run", exercise: "ex1_uart_tx", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "HOW THE TESTBENCH VERIFIES THIS",
      html: `It sends the byte 0x53 and samples the <code>tx</code> line on every one of the 40 clock edges the frame
      takes (CLKS_PER_BIT=4 × 10 bit-times), comparing against a sequence worked out by hand in advance — 4 cycles
      low (start), each data bit for 4 cycles LSB-first, then 4 cycles high (stop).`,
    },
    { kind: "heading", level: 2, text: "Example 2 — UART Receiver" },
    { kind: "prose", html: `<p>Recovers a byte from <code>rx</code>: finds the start bit, samples every following bit at its midpoint, and
    pulses <code>rx_valid</code> for one cycle once a full byte has landed.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/26-uart-communication/examples/ex2_uart_rx.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex2_uart_rx.vhd (core)",
      lang: "vhdl",
      source: `when START_BIT =>
    if clk_count = HALF_BIT - 1 then
        if rx = '0' then                       -- confirmed at the midpoint: real start bit
            clk_count <= 0; bit_index <= 0; state <= DATA_BITS;
        else
            state <= IDLE;                       -- was just a glitch — abandon
        end if;
    else
        clk_count <= clk_count + 1;
    end if;`,
    },
    { kind: "run", exercise: "ex2_uart_rx", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "HOW THE TESTBENCH VERIFIES THIS",
      html: `It bit-bangs the exact same 40-cycle waveform Example 1's transmitter is independently verified to produce for
      0x53, straight onto <code>rx</code>, then confirms <code>rx_valid</code> pulses with <code>rx_data</code>
      exactly 0x53 — proving the receiver correctly reconstructs a transmitter's output without the two ever being
      connected in this particular test.`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH — TRY THIS YOURSELF",
      html: `Edit Example 2's testbench to flip one bit deep inside the frame (e.g. change one of the data-bit groups) and
      re-run it. You should still see a clean <code>rx_valid</code> pulse — just with the wrong byte recovered —
      because this receiver design has no error detection at all (no parity, Section 26.6). Confirming that a
      corrupted frame is accepted just as readily as a correct one is a good, concrete way to see exactly what a
      parity bit would buy you.`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — UART Loopback" },
    { kind: "prose", html: `<p><strong>Target time: ~25 minutes.</strong> Wire Example 1 directly into Example 2 — the transmitter's
    <code>tx</code> output IS the receiver's <code>rx</code> input, a genuine single-wire serial loopback. This is
    exactly how you'd bench-test a real UART core before it ever touches actual hardware.</p>` },
    { kind: "heading", level: 2, text: "Spec" },
    { kind: "prose", html: `<ol>
      <li>Declare one internal signal, <code>serial_line</code> (std_logic).</li>
      <li>Instantiate <code>uart_tx</code>, with its <code>tx</code> output driving <code>serial_line</code>.</li>
      <li>Instantiate <code>uart_rx</code>, with its <code>rx</code> input driven FROM the same
      <code>serial_line</code>.</li>
    </ol>` },
    {
      kind: "callout",
      tone: "note",
      label: "WHAT SHOULD HAPPEN",
      html: `Whatever byte you send in via <code>tx_start</code>/<code>tx_data</code> should come back out via
      <code>rx_valid</code>/<code>rx_data</code>, completely unchanged — every bit the transmitter puts on the wire
      is exactly what the receiver's FSM was designed to decode.`,
    },
    {
      kind: "fileRef",
      label: "Also needed: both example files (compile all four together)",
      files: [
        { path: "modules/26-uart-communication/coursework/coursework_skeleton.vhd", note: "Skeleton to edit" },
        { path: "modules/26-uart-communication/coursework/coursework_tb.vhd", note: "Self-checking testbench (don't edit)" },
      ],
    },
    {
      kind: "code",
      file: "modules/26-uart-communication/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m26", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "signal", label: "serial_line signal declared" },
        { id: "tx", label: "uart_tx instantiated, tx wired to serial_line" },
        { id: "rx", label: "uart_rx instantiated, rx wired to serial_line" },
        { id: "testbench", label: "coursework_tb.vhd reports rx_data=0xA5 recovered correctly" },
      ],
    },
    {
      kind: "solution",
      files: [
        "modules/26-uart-communication/solutions/coursework_solution.vhd",
      ],
      html: `<p>Reference solution on disk at: — try it yourself first.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH GOAL — OPTIONAL",
      html: `Add a <code>parity</code> generic to your loopback's testbench thinking, without touching the RTL: after
      confirming loopback works, sketch (on paper, or as a genuine third VHDL file if you want to build it) an
      <code>even_parity(byte)</code> function, and imagine inserting its result as a 9th shifted bit before the stop
      bit in <code>uart_tx</code>, with <code>uart_rx</code> recomputing parity over its received 8 bits and
      comparing. This is the real mechanism Section 26.6 mentions but doesn't implement — genuinely worth building
      once loopback is solid, as your own follow-on exercise beyond this course's scope.`,
    },
  ],

  quiz: [
    {
      q: "Why is UART called 'asynchronous'?",
      options: [
        "Because delivery is not guaranteed: a frame that arrives corrupted is simply dropped, and the protocol has no mechanism to retransmit it",
        "Because the receiver may take the data bits in whatever order they arrive, reassembling the byte once the whole frame has been captured",
        "Because it moves one bit at a time down a single wire, so there is never more than one signal transition happening at any moment",
        "There is no shared clock wire between the two ends — both sides agree a baud rate in advance and free-run their own timing from it",
      ],
      correct: 3,
      explain:
        "A UART line carries data only, with no clock wire. Each end runs its own clock, and both are set in advance to the same baud rate; the receiver resynchronises at each start bit and times the rest of the frame from its own clock. Asynchronous here means no shared clock; it says nothing about delivery guarantees or bit order, and a UART does carry one bit at a time, but that is what serial means.",
    },
    {
      q: "What is the correct UART frame shape used in this module?",
      options: [
        "8 data bits LSB-first, then a start bit, then a stop bit",
        "Start bit (line low), 8 data bits LSB-first, stop bit (line high)",
        "Stop bit, then the data bits MSB-first, then the start bit",
        "A shared clock pulse, then the 8 data bits sent MSB-first",
      ],
      correct: 1,
      explain:
        "The idle line is high. A frame starts with a start bit that pulls the line low, then sends 8 data bits least significant bit first, then a stop bit that returns the line high, ready for the next frame. The start bit's falling edge is what the receiver detects to find the frame; putting it anywhere but first would leave nothing to mark the frame's beginning.",
    },
    {
      q: "Why does the receiver sample each data bit at its MIDPOINT rather than right at the start of the bit period?",
      options: [
        "It makes no difference where in the bit the sample is taken, and the midpoint is a convention inherited from the original hardware UARTs",
        "It matters only at the transmitter, which must hold each bit for a whole period; the receiver may sample wherever it likes within that window",
        "The midpoint is the most timing-tolerant instant, furthest from both surrounding edges, which is what lets two free-running clocks drift a little across a frame",
        "Sampling at the start would read the bit before the transmitter had finished driving it, so the receiver would always be one bit period behind",
      ],
      correct: 2,
      explain:
        "The transmitter and receiver clocks differ slightly, so the receiver's sampling points drift relative to the bits across a frame. Sampling in the middle of each bit leaves half a bit of margin in each direction before the sample slides onto an edge, which is the most mismatch the link can tolerate, about 5% of clock mismatch in total over a 10-bit frame. Sampling at the start of each bit would leave almost no margin, so a tiny drift would read the previous bit.",
    },
    {
      q: "When the receiver detects a falling edge while idle and waits half a bit period, what is it actually checking at that point?",
      options: [
        "The parity of the byte that follows, which can be predicted from the width of the start bit when the transmitter uses even parity",
        "Whether the transmitter's clock frequency matches its own closely enough, by measuring how long the falling edge takes to settle at the new level",
        "Nothing: the half-bit wait exists only to align the sampling instants, and the receiver proceeds regardless of what the line is doing",
        "Whether the line is still low at the presumed start bit's midpoint — confirming a real start bit rather than a glitch, before committing to a whole frame",
      ],
      correct: 3,
      explain:
        "After a falling edge the receiver waits half a bit and checks that the line is still low. A real start bit lasts a full bit period, so it will be low; a short noise spike will have gone, and the receiver returns to idle instead of capturing a frame of rubbish. The half-bit wait also places every following sample in the middle of its bit, but that is not all it does. Parity and clock rate are not checked here.",
    },
    {
      q: "This module's examples use a small CLKS_PER_BIT generic (default 4) rather than a real value like 868 (100MHz/115200 baud). Why?",
      options: [
        "A large divisor would make the counter wide enough to fall out of the LUT-based comparator, so the small value keeps the example synthesisable",
        "UART cannot support baud rates whose divisor exceeds a few hundred, because the accumulated drift across a frame grows with the divisor",
        "The VHDL standard requires a generic used as a counter limit to be small enough that the counter fits in a single integer subtype",
        "It keeps a whole frame to a few dozen clock edges — easy to simulate and trace by hand — using exactly the FSM structure a real baud divisor would",
      ],
      correct: 3,
      explain:
        "With CLKS_PER_BIT = 4, a whole ten-bit frame is about 40 clock edges, short enough to simulate quickly and follow edge by edge in the waveform. The FSM and counters are identical to those for 868, which is why the generic is there: change it at instantiation and the same code runs at a real baud rate. A wide counter is easily synthesisable, and UARTs routinely use divisors in the thousands.",
    },
    {
      q: "(Stretch) This module's uart_rx has no parity checking. If one data bit is corrupted in transit, what happens?",
      options: [
        "The receiver stops asserting rx_valid altogether until it is reset, since the framing error leaves the state machine waiting for a stop bit",
        "The stop bit check catches it: a corrupted data bit shifts the frame's alignment, so the line is low where the stop bit was expected to be high",
        "rx_valid still pulses normally with the wrong byte in rx_data — nothing here tells a corrupted frame from a correct one without an added parity bit",
        "The receiver detects and corrects the error, because the start and stop bits together provide enough redundancy to locate a single flipped bit",
      ],
      correct: 2,
      explain:
        "Without parity, a flipped data bit simply reads as the other value: the framing is still correct, the start and stop bits are still in place, so the receiver assembles the wrong byte and pulses rx_valid as usual. Nothing in the frame can detect the error. A parity bit would catch any single-bit error, but neither start nor stop bit carries information about the data, so neither can detect or correct it.",
    },
  ],
};

export default M26;
