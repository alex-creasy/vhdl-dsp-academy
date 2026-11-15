/* ============================================================
   Module 28 — SPI Communication

   Generated from the legacy app.js by tools/migrate_module.py,
   then verified against the original by tools/verify_migration.py.
   Safe to hand-edit from here on; re-running the converter would
   overwrite it.
   ============================================================ */

import type { ModuleInput } from "../schema.ts";

const M28: ModuleInput = {
  id: "m28",
  index: 28,
  group: "EMBEDDED INTERFACES",
  title: "SPI Communication",
  tagline: "Full-duplex, no framing overhead, and a genuinely new idea UART never needed: agreeing on exactly when the clock ticks.",

  theory: [
    { kind: "heading", level: 2, text: "28.1 — What SPI is, and how it differs from UART" },
    { kind: "prose", html: `<p><strong>SPI</strong> (Serial Peripheral Interface) is a synchronous serial protocol — unlike UART (Module 26), there IS a shared clock wire. Four signals: <strong>SCLK</strong> (the shared clock, driven by the
    master), <strong>MOSI</strong> (Master Out, Slave In), <strong>MISO</strong> (Master In, Slave Out), and
    <strong>CS_N/SS_N</strong> (Chip Select, active low — the master asserts this to say "this transaction is for
    you specifically"). Because there's a shared clock, SPI needs no start/stop bits and no baud-rate agreement at
    all — the clock itself tells both sides exactly when to shift.</p>` },
    { kind: "heading", level: 2, text: "28.2 — Full duplex: both directions, every clock" },
    { kind: "prose", html: `<p>The genuinely new idea versus UART: SPI is <strong>full-duplex</strong> — on every single clock edge, a bit
    shifts OUT on MOSI at the exact same time a bit shifts IN from MISO. There's no "your turn, my turn"; both
    directions move together, every clock, for as long as CS_N stays asserted. Structurally, a master and a slave
    are just two shift registers with their inputs and outputs cross-wired through MOSI and MISO — shift one bit out
    of each, into the other, on every clock.</p>` },
    { kind: "heading", level: 2, text: "28.3 — CPOL/CPHA: the four \"modes\"" },
    { kind: "prose", html: `<p>Two independent bits configure exactly when data changes and when it's sampled:
    <strong>CPOL</strong> (Clock Polarity) sets whether SCLK idles low (0) or high (1);
    <strong>CPHA</strong> (Clock Phase) sets whether data is sampled on the clock's first edge after CS_N asserts
    (0) or its second (1). Four combinations, four "modes" — Mode 0 (CPOL=0, CPHA=0), the one this module's examples
    implement, is by far the most common default.</p>` },
    {
      kind: "viz",
      viz: "spiModes",
      config: {},
      title: "INTERACTIVE — TOGGLE CPOL/CPHA, WATCH THE SAMPLING EDGE MOVE",
      caption: "Flip CPOL and CPHA independently and watch where SCLK idles and exactly which edge MOSI is sampled on. This module's examples are locked to Mode 0 (both off) — the other three modes exist because different peripherals were designed around different conventions, and there's no way to guess which one a given chip expects without reading its datasheet.",
    },
    {
      kind: "callout",
      tone: "foundation",
      label: "FOUNDATIONS: WHY MODE MATTERS AT ALL",
      html: `Sample on the wrong edge and every bit you read back is either stale (the previous bit) or premature (the
      next one hasn't settled yet) — SPI has no framing bits to catch this the way a UART's stop bit at least hints
      something went wrong. Getting CPOL/CPHA wrong for a real peripheral typically doesn't look like an obvious
      error at all — it looks like plausible-but-wrong data, which is exactly why every SPI peripheral's datasheet
      states its required mode explicitly, and why checking it first is worth the 30 seconds it takes.`,
    },
    { kind: "heading", level: 2, text: "28.4 — MSB first (the opposite of UART)" },
    { kind: "prose", html: `<p>SPI shifts <strong>MSB first</strong> — the opposite convention from UART's LSB-first framing (Module 26).
    Worth committing to memory precisely, since mixing the two up produces a byte that's bit-reversed rather than
    simply wrong, a bug that's surprisingly easy to misdiagnose as something else entirely.</p>` },
    {
      kind: "code",
      name: "shift_msb_first.vhd",
      lang: "vhdl",
      source: `-- both master and slave: shift LEFT, discarding the old top bit
-- (already sent), inserting the newly sampled bit at the bottom
shift_reg <= shift_reg(6 downto 0) & sampled_bit;`,
    },
    { kind: "heading", level: 2, text: "28.5 — Chip select: framing a transaction, not a bit" },
    { kind: "prose", html: `<p>Where UART frames every single byte with its own start/stop bits, SPI's CS_N frames an entire
    <strong>transaction</strong> — one byte, or a whole multi-byte burst, all under one CS_N assertion. This is also
    how SPI supports multiple peripherals on one shared SCLK/MOSI/MISO bus: give each peripheral its own CS_N line,
    and only the one currently selected pays any attention to the clock at all.</p>` },
    {
      kind: "callout",
      tone: "stretch",
      label: "GOING FURTHER — WHY A DESELECTED SLAVE MUST IGNORE THE CLOCK",
      html: `This module's <code>spi_slave_loopback</code> example makes this explicit: its process is sensitive to both
      <code>sclk</code> AND <code>cs_n</code>, and only actually shifts on a clock edge when <code>cs_n='0'</code>.
      On a real shared bus, several slaves' SCLK and MOSI lines are all tied together — if a deselected slave shifted
      on every clock edge regardless of its own CS_N, it would corrupt its own register with data meant for a
      completely different peripheral. Respecting chip select isn't optional politeness; it's what makes a shared
      bus with multiple slaves possible at all.`,
    },
    { kind: "heading", level: 2, text: "28.6 — What this module doesn't cover" },
    { kind: "prose", html: `<p>Real SPI controllers commonly support all four CPOL/CPHA modes at runtime (a generic or register field, not a
    fixed choice), <strong>multiple chip selects</strong> from one controller (addressing several peripherals off
    one shared bus), and variants like <strong>Dual/Quad SPI</strong> (using 2 or 4 data lines simultaneously for
    higher throughput, common on flash memory chips). This module's examples fix Mode 0 and a single slave — enough
    to build the full-duplex shift-register mechanism correctly, which is the same mechanism every variant builds
    on.</p>` },
    {
      kind: "callout",
      tone: "stretch",
      label: "GOING FURTHER — WHERE SPI SHOWS UP IN PRACTICE",
      html: `SPI's simplicity (just shift registers and a shared clock, no baud-rate negotiation) makes it the default
      choice for high-speed, short-distance, chip-to-chip links: ADCs, DACs, SD cards, flash memory, and countless
      sensor ICs all default to SPI specifically because it needs almost no logic to implement and can run
      considerably faster than a typical UART.`,
    },
    {
      kind: "callout",
      tone: "warn",
      label: "Check a protocol at its sampling edge, not every clock",
      html: `<p>MOSI changes on the <strong>falling</strong> edge of <code>sclk</code> and is sampled by the slave
      on the <strong>rising</strong> edge. That is what CPHA=0 means, and it is the entire contract between the
      two devices.</p>
      <p>This module's own testbench originally compared <code>mosi</code> against a table with one entry per
      system clock, and reported six failures against a design that was correct. On the last clock of each bit
      window the line has already advanced to the next bit \u2014 exactly as it should \u2014 and the table
      called that wrong.</p>
      <p>Two things about how it failed are worth more than the fix. The failures were at every window boundary
      <em>except</em> two, because bits 3 and 4 of <code>0x5A</code> are both <code>'1'</code> and an early change
      is invisible where consecutive bits agree. And a per-clock table silently depends on
      <code>HALF_PERIOD</code>, so it would have to be rewritten for a different clock divider \u2014 while a
      check at the sampling edge is the same check at any speed.</p>
      <p style="margin-bottom:0">The general rule: test the <em>contract</em>, not the implementation. A
      testbench that pins down when a signal happens to change is asserting things the protocol never promised,
      and it will call correct designs broken.</p>`,
    },
  ],

  examples: [
    { kind: "heading", level: 2, text: "Example 1 — SPI Master (Mode 0)" },
    { kind: "prose", html: `<p>Generates SCLK, shifts <code>tx_data</code> out on MOSI MSB-first, and simultaneously shifts whatever arrives
    on MISO into <code>rx_data</code> — full duplex, in the same 8 clocks.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/28-spi-communication/examples/ex1_spi_master.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex1_spi_master.vhd (core)",
      lang: "vhdl",
      source: `when HIGH_HALF =>
    sclk_reg <= '1';
    if phase_count = 0 then
        -- sample miso right as we enter the high half — CPHA=0's
        -- "sample on the leading edge" rule
        shift_reg <= shift_reg(6 downto 0) & miso;
    end if;
    if phase_count = HALF_PERIOD - 1 then
        ...
        mosi_reg <= shift_reg(7);  -- present next bit for the coming low half`,
    },
    { kind: "run", exercise: "ex1_spi_master", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "HOW THE TESTBENCH VERIFIES THIS",
      html: `A cycle-accurate model of this exact FSM confirms the full 32-cycle transfer in advance: it checks
      <code>mosi</code> reproduces 0x5A MSB-first across all 32 cycles, <code>cs_n</code> stays low the entire
      transfer, and <code>rx_data</code> lands exactly 0xC3 (a fixed pattern presented on <code>miso</code>) the
      instant the transfer completes.`,
    },
    { kind: "heading", level: 2, text: "Example 2 — SPI Slave (loopback shift register)" },
    { kind: "prose", html: `<p>Clocked entirely by an external <code>sclk</code> — a real slave has no clock of its own. Preloads a byte to
    shift out on <code>miso</code> while shifting whatever arrives on <code>mosi</code> into the very same register.</p>` },
    {
      kind: "fileRef",
      files: [
        { path: "modules/28-spi-communication/examples/ex2_spi_slave_loopback.vhd", note: "On disk at" },
      ],
    },
    {
      kind: "code",
      name: "ex2_spi_slave_loopback.vhd (core)",
      lang: "vhdl",
      source: `process (sclk, cs_n)
begin
    if cs_n = '1' then
        shift_reg <= preload_data;              -- reload while deselected
    elsif rising_edge(sclk) then
        shift_reg <= shift_reg(6 downto 0) & mosi;  -- sample + shift together
    end if;
end process;
miso <= shift_reg(7);`,
    },
    { kind: "run", exercise: "ex2_spi_slave_loopback", label: "Simulate this example" },
    {
      kind: "callout",
      tone: "note",
      label: "HOW THE TESTBENCH VERIFIES THIS",
      html: `It hand-drives 8 clock edges directly (this entity has no clock port of its own to free-run), confirming
      <code>miso</code> reveals the preloaded byte's bits MSB-first as they're shifted, and that after all 8 clocks
      the register has been entirely displaced by the incoming byte — <code>received_data</code> ends up exactly
      equal to whatever came in on <code>mosi</code>.`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH — TRY THIS YOURSELF",
      html: `Add a second <code>spi_slave_loopback</code> instance to Example 2's testbench with its own, separate
      <code>cs_n</code> signal held permanently high (deselected) throughout the whole test, sharing the same
      <code>sclk</code>/<code>mosi</code> wires as the real one. Confirm its <code>received_data</code> never
      changes from its own <code>preload_data</code> — direct, hands-on proof of Section 28.5's claim that a
      deselected slave on a shared bus genuinely ignores the clock.`,
    },
  ],

  coursework: [
    { kind: "heading", level: 2, text: "Coursework — Connect an SPI Master to an SPI Slave" },
    { kind: "prose", html: `<p><strong>Target time: ~25 minutes.</strong> Wire Example 1 directly to Example 2. Because SPI is genuinely
    full-duplex, this single connected transfer moves data both ways at once.</p>` },
    { kind: "heading", level: 2, text: "Spec" },
    { kind: "prose", html: `<ol>
      <li>Declare four internal signals: <code>sclk_w</code>, <code>mosi_w</code>, <code>miso_w</code>,
      <code>cs_w</code> (all std_logic).</li>
      <li>Instantiate <code>spi_master</code>, with its <code>sclk</code>/<code>mosi</code>/<code>cs_n</code> outputs
      driving your three matching internal signals, and its <code>miso</code> input driven FROM
      <code>miso_w</code>.</li>
      <li>Instantiate <code>spi_slave_loopback</code>, with its <code>cs_n</code>/<code>sclk</code>/<code>mosi</code>
      inputs driven FROM the SAME three signals, and its <code>miso</code> output driving
      <code>miso_w</code> (the "flows backward" connection).</li>
    </ol>` },
    {
      kind: "callout",
      tone: "note",
      label: "WHAT SHOULD HAPPEN",
      html: `In the same 8 clocks: the master's <code>tx_data</code> ends up in the slave's <code>received_data</code>,
      AND the slave's <code>preload_data</code> ends up in the master's <code>rx_data</code> — both bytes crossing
      at once, exactly what "full duplex" means in practice.`,
    },
    {
      kind: "fileRef",
      label: "Also needed: both example files (compile all four together)",
      files: [
        { path: "modules/28-spi-communication/coursework/coursework_skeleton.vhd", note: "Skeleton to edit" },
        { path: "modules/28-spi-communication/coursework/coursework_tb.vhd", note: "Self-checking testbench (don't edit)" },
      ],
    },
    {
      kind: "code",
      file: "modules/28-spi-communication/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd",
      caption:
        "This is the file to edit, and you can edit it right here — press EDIT, fill in the TODOs, then SAVE and run. It writes to the real file on disk, so Vivado sees the same change. REVERT restores the original if you want to start over.",
    },
    { kind: "run", exercise: "coursework_m28", label: "Simulate your coursework attempt" },
    {
      kind: "checklist",
      items: [
        { id: "signals", label: "sclk_w, mosi_w, miso_w, cs_w declared" },
        { id: "master", label: "spi_master instantiated and wired correctly" },
        { id: "slave", label: "spi_slave_loopback instantiated, miso wired \"backward\"" },
        { id: "testbench", label: "coursework_tb.vhd reports both bytes swapped correctly" },
      ],
    },
    {
      kind: "solution",
      files: [
        "modules/28-spi-communication/solutions/coursework_solution.vhd",
      ],
      html: `<p>Reference solution on disk at: — try it yourself first.</p>`,
    },
    {
      kind: "callout",
      tone: "stretch",
      label: "STRETCH GOAL — OPTIONAL",
      html: `Add a <code>NUM_BYTES</code> generic to a copy of the master, sending several bytes back-to-back under one
      continuous <code>cs_n</code> assertion (only releasing chip select after the LAST byte) instead of one byte
      per transaction. This is exactly how a real multi-byte SPI burst (e.g. reading several flash memory bytes in
      one transaction) works, and it only needs an outer byte-counter wrapped around this module's existing
      per-bit shifting logic.`,
    },
  ],

  quiz: [
    {
      q: "What is the key structural difference between SPI and UART?",
      options: [
        "SPI has a shared clock line, so it needs no agreed baud rate and no start/stop framing, where UART is clockless and framed",
        "SPI is the asynchronous one, agreeing a rate in advance, while UART carries an explicit clock alongside its data line",
        "There is no structural difference worth drawing: both shift a byte out of a register one bit at a time under a local clock",
        "SPI moves a single bit per transfer and UART a whole byte, which is why SPI needs a chip select to mark where a word ends",
      ],
      correct: 0,
      explain:
        "SPI's master drives a clock line, SCLK, alongside the data, and both ends shift on its edges, so the bit timing is set by that clock and there is nothing to agree in advance or resynchronise. UART has no clock wire, so it needs an agreed baud rate and start and stop bits to mark each frame. Both move one bit per clock or bit period; chip select marks which device is addressed, not where a word ends.",
    },
    {
      q: "What does 'full duplex' mean in the context of SPI?",
      options: [
        "Data travels in one direction at a time, the two ends alternating between sending and receiving on each transfer",
        "The interface carries two separate clock lines, one for each direction, so the two transfers need not run at the same rate",
        "A bit shifts OUT on MOSI at the same moment a bit shifts IN on MISO, on every single clock edge",
        "The clock runs at twice the data rate, giving one edge for the outgoing bit and a second for the incoming one",
      ],
      correct: 2,
      explain:
        "SPI has a separate wire for each direction: MOSI from master to slave and MISO from slave to master. On each clock the master shifts a bit out on MOSI while the slave shifts a bit out on MISO, so after eight clocks each side has sent a byte and received one: both directions at once. There is still one clock, shared by both directions, and one data bit per clock on each line.",
    },
    {
      q: "What do CPOL and CPHA together determine?",
      options: [
        "Whether SCLK idles high or low (CPOL) and which clock edge data is sampled on (CPHA) — together defining one of SPI's four modes",
        "Whether the transfer runs MSB-first or LSB-first, and whether the chip select is asserted before or after the first clock edge",
        "The clock divider and therefore the bit rate, CPOL setting the coarse division and CPHA the fine adjustment within it",
        "How many chip-select lines the master provides, and whether they are asserted individually or decoded from an address",
      ],
      correct: 0,
      explain:
        "CPOL sets the level SCLK rests at between transfers (0 for low, 1 for high). CPHA sets whether data is sampled on the first clock edge after chip select or on the second, with the other edge used to change the data. The four combinations are SPI modes 0 to 3, and master and slave must use the same one. Bit order, bit rate and the number of chip selects are separate settings.",
    },
    {
      q: "SPI shifts data MSB-first. Why does mixing this up with UART's LSB-first convention produce a particularly confusing bug?",
      options: [
        "The byte comes out bit-reversed rather than simply wrong, which reads as plausible-but-incorrect data rather than an obvious failure",
        "It changes only the apparent clock frequency, because the reversed bits alter how often the line toggles across a transfer",
        "It does not really matter: both conventions describe the same wire order, and the difference is in how the byte is documented",
        "It crashes the simulation the moment the first byte is assembled, so the fault is obvious but the message points at the wrong line",
      ],
      correct: 0,
      explain:
        "If one end sends LSB-first and the other assumes MSB-first, every byte arrives with its bits in reverse order: 0x01 reads as 0x80, 0x0F as 0xF0. Nothing fails: the link is stable, the framing is fine and some bytes, such as 0x00, 0xFF and 0x81, come through unchanged, so the data looks plausible and the bug is easy to blame on something else. Nothing crashes and the timing is unaffected.",
    },
    {
      q: "Why must a DESELECTED SPI slave on a shared bus ignore clock edges entirely, per this module's theory?",
      options: [
        "Only the master needs to take notice of chip select; a slave is expected to shift continuously and let the master discard what it does not want",
        "Several slaves share the same SCLK and MOSI wires; a deselected one that still shifted would fill its register with data meant for another device",
        "It does not have to: chip select gates the slave's output driver, and whatever accumulates in its shift register is overwritten before use",
        "Ignoring the clock while deselected saves power on a bus with many devices, but has no bearing on whether the data ends up correct",
      ],
      correct: 1,
      explain:
        "On a shared SPI bus every slave sees the same SCLK and MOSI. Chip select tells one slave that the transfer is for it; any other slave that kept shifting on the clock would fill its shift register with bytes meant for someone else, and might act on them as commands. So a deselected slave must ignore the clock entirely, as well as keeping MISO in high impedance. It is about correctness, not power.",
    },
    {
      q: "(Stretch) This module's examples only implement Mode 0 (CPOL=0, CPHA=0). What's the practical consequence of connecting to a real peripheral that requires a different mode?",
      options: [
        "The peripheral would not respond at all, because a device holds its output in high impedance until it sees a clock idling at the polarity it expects",
        "SPI masters negotiate the mode during the first transfer, so the link would settle on whichever of the four the peripheral required",
        "Data would be sampled on the wrong edge, giving stale or premature bits — plausible-looking but wrong, with no framing bits to signal anything went awry",
        "Nothing at all: the four modes are electrically identical and differ only in how the timing diagram in the datasheet is drawn",
      ],
      correct: 2,
      explain:
        "In the wrong mode, master and slave disagree about which clock edge carries stable data, so one side samples just as the other is changing the line, reading the previous bit or the next one. The result is shifted or corrupted bytes that still look like data. SPI has no framing bits, parity or mode negotiation, so nothing signals the mismatch. The device does respond; it simply responds wrongly, and the modes are electrically different.",
    },
    {
      q: "A testbench checks MOSI on every system clock against a table, and reports failures on the last clock of most bit windows. What's wrong?",
      options: [
        "The testbench. MOSI changes on sclk's FALLING edge — that is what CPHA=0 means — so by the window's last clock it has correctly advanced. Check at the rising edge",
        "The clock divider is misconfigured, making the sclk period a system clock shorter than the table assumes and shifting every window's end",
        "Nothing is wrong: those failures are expected at a window boundary, and a testbench of this kind is checked on the majority verdict",
        "The master is advancing MOSI a clock too early, so the bit that should still be settling has already been replaced by the following one",
      ],
      correct: 0,
      explain:
        "This module's own testbench had exactly that bug. It also passed at two boundaries by luck, because bits 3 and 4 of 0x5A are both '1' and an early change is invisible where consecutive bits agree.",
    },
  ],
};

export default M28;
