/* ============================================================
   test_vcd.ts — tests for the VCD parser.

       node --experimental-strip-types tools/test_vcd.ts

   src/lib/vcd.ts has no runtime dependencies, so this runs with no
   install. Worth testing hard: the waveform viewer will show whatever
   this produces, and a parser that silently mis-reads a value change
   would draw a plausible-looking but wrong diagram -- the worst possible
   failure for a tool whose whole job is showing you what the hardware
   actually did.
   ============================================================ */

import {
  parseVcd, valueAt, formatTime, formatValue, displayEnd, hasNoTransitions,
} from "../src/lib/vcd.ts";

let fails = 0;
function chk(name: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(
    `${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`}`,
  );
  if (!ok) fails++;
}

/* ---------- a small, realistic VCD ---------- */

const SAMPLE = `$date
   Fri Aug 7 19:00:00 2026
$end
$version
   GHDL v6.0.0
$end
$timescale
   1 ps
$end
$scope module mux4to1_tb $end
$var wire 1 ! clk $end
$var wire 2 " sel [1:0] $end
$var wire 1 # y $end
$scope module dut $end
$var wire 1 $ internal $end
$upscope $end
$upscope $end
$enddefinitions $end
#0
0!
b00 "
0#
0$
#5000
1!
1#
#10000
0!
b01 "
#15000
1!
x#
#20000
0!
bzz "
`;

const v = parseVcd(SAMPLE);

chk("no warnings on a clean file", v.warnings, []);
chk("timescale magnitude", v.timescale.magnitude, 1);
chk("timescale unit", v.timescale.unit, "ps");
chk("signal count", v.signals.length, 4);
chk("names in declaration order", v.signals.map((s) => s.name),
  ["clk", "sel", "y", "internal"]);
chk("hierarchical path", v.signals[3]!.path, "mux4to1_tb/dut/internal");
chk("top-level path", v.signals[0]!.path, "mux4to1_tb/clk");
chk("vector width", v.signals[1]!.width, 2);
chk("vector range captured", v.signals[1]!.range, "[1:0]");
chk("scalar width", v.signals[0]!.width, 1);
chk("end time", v.endTime, 20000);

/* ---------- value changes ---------- */

const clk = v.signals[0]!;
chk("clk toggles", clk.changes, [[0, "0"], [5000, "1"], [10000, "0"], [15000, "1"], [20000, "0"]]);

const sel = v.signals[1]!;
chk("vector changes", sel.changes, [[0, "00"], [10000, "01"], [20000, "zz"]]);

const y = v.signals[2]!;
chk("x is recorded, lowercased", y.changes, [[0, "0"], [5000, "1"], [15000, "x"]]);

/* ---------- valueAt: the query the cursor will use ---------- */

chk("valueAt before any change", valueAt(clk, -1), undefined);
chk("valueAt exactly on a change", valueAt(clk, 5000), "1");
chk("valueAt between changes holds", valueAt(clk, 7000), "1");
chk("valueAt just before a change", valueAt(clk, 4999), "0");
chk("valueAt past the end holds last", valueAt(clk, 999999), "0");
chk("valueAt on a vector", valueAt(sel, 12000), "01");

/* ---------- edge cases that would silently corrupt a diagram ---------- */

// A scalar change is "<value><id>" with NO separator. Multi-character
// identifiers are legal, so naive splitting on whitespace loses them.
const multi = parseVcd(`$var wire 1 !#$ sig $end
$enddefinitions $end
#0
0!#$
#10
1!#$
`);
chk("multi-char identifier parsed", multi.signals[0]!.id, "!#$");
chk("multi-char id value changes", multi.signals[0]!.changes, [[0, "0"], [10, "1"]]);

// Repeated identical values add nothing and should collapse.
const dup = parseVcd(`$var wire 1 ! s $end
$enddefinitions $end
#0
0!
#10
0!
#20
1!
`);
chk("repeat values collapsed", dup.signals[0]!.changes, [[0, "0"], [20, "1"]]);

// Two changes at the same timestamp: last wins, no duplicate entry.
const same = parseVcd(`$var wire 1 ! s $end
$enddefinitions $end
#0
0!
1!
`);
chk("same-timestamp change replaces", same.signals[0]!.changes, [[0, "1"]]);

// A value change for a signal that was never declared must warn, not throw.
const orphan = parseVcd(`$var wire 1 ! s $end
$enddefinitions $end
#0
0%
`);
chk("undeclared id warns", orphan.warnings.length, 1);
chk("undeclared id doesn't crash", orphan.signals[0]!.changes, []);

// A header with no $enddefinitions shouldn't consume the whole file as body.
const noEnd = parseVcd(`$timescale 1ns $end
$var wire 1 ! s $end
`);
chk("missing $enddefinitions still finds the signal", noEnd.signals.length, 1);

// $dumpvars and friends must not be read as value changes.
const dumpvars = parseVcd(`$var wire 1 ! s $end
$enddefinitions $end
$dumpvars
0!
$end
#10
1!
`);
chk("dumpvars block ignored as a keyword", dumpvars.warnings, []);
chk("dumpvars values still recorded", dumpvars.signals[0]!.changes, [[0, "0"], [10, "1"]]);

/* ---------- formatting ---------- */

chk("formatTime promotes ps to ns", formatTime(15000, { magnitude: 1, unit: "ps" }), "15 ns");
chk("formatTime keeps non-round values", formatTime(1500, { magnitude: 1, unit: "ps" }), "1500 ps");
chk("formatTime zero", formatTime(0, { magnitude: 1, unit: "ps" }), "0 ps");
chk("formatTime applies magnitude", formatTime(2, { magnitude: 10, unit: "ns" }), "20 ns");

chk("formatValue scalar untouched", formatValue("1", 1), "1");
chk("formatValue binary to hex", formatValue("1010", 4), "0xA");
chk("formatValue pads to width", formatValue("101", 8), "0x5");
chk("formatValue keeps x visible", formatValue("10x0", 4), "10x0");
chk("formatValue keeps z visible", formatValue("zzzz", 4), "zzzz");

/* ---------- a bigger file parses in reasonable time ---------- */

const lines: string[] = ["$var wire 1 ! clk $end", "$enddefinitions $end"];
for (let t = 0; t < 20000; t++) lines.push(`#${t * 5}`, `${t % 2}!`);
const t0 = Date.now();
const big = parseVcd(lines.join("\n"));
const ms = Date.now() - t0;
chk("large file signal count", big.signals.length, 1);
chk("large file change count", big.signals[0]!.changes.length, 20000);
console.log(`ok   parsed 20k changes in ${ms} ms`);
if (ms > 3000) { console.log("FAIL parser too slow"); fails++; }



/* ============================================================
   Geometry the viewer relies on.

   These mirror the maths in WaveformViewer.tsx. A waveform that renders
   but is subtly mis-scaled is worse than one that fails to render: it
   looks authoritative while showing the wrong thing.
   ============================================================ */

const LABEL_W = 150, PAD = 10, WIDTH = 900;
const plotW = WIDTH - LABEL_W - PAD * 2;
const xOf = (t: number, end: number) => LABEL_W + (t / end) * plotW;
const tOf = (px: number, end: number) =>
  Math.max(0, Math.min(end, ((px - LABEL_W) / plotW) * end));

chk("t=0 sits at the label boundary", xOf(0, 100), LABEL_W);
chk("t=end sits at the right edge", xOf(100, 100), LABEL_W + plotW);
chk("midpoint maps to half the plot", xOf(50, 100), LABEL_W + plotW / 2);
chk("x/t round-trip", Math.round(tOf(xOf(37, 100), 100)), 37);
chk("clicking in the label gutter clamps to 0", tOf(10, 100), 0);
chk("clicking past the right edge clamps to end", tOf(5000, 100), 100);

// Axis tick selection: ~8 ticks on a round interval.
function tickStep(end: number) {
  const raw = end / 8;
  const mag = Math.pow(10, Math.floor(Math.log10(raw || 1)));
  return [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? mag * 10;
}
chk("tick step for 20000", tickStep(20000), 5000);
chk("tick step for 100", tickStep(100), 20);
chk("tick step for 1000", tickStep(1000), 200);
for (const end of [1, 7, 100, 999, 20000, 1234567]) {
  const step = tickStep(end);
  const n = Math.floor(end / step) + 1;
  chk(`tick count for end=${end} is sane (${n})`, n >= 2 && n <= 12, true);
}

// A bus segment must never produce a self-crossing hexagon: the bevel
// has to be clamped to half the segment width for narrow values.
const bevelOf = (x1: number, x2: number) => Math.min(5, (x2 - x1) / 2);
chk("wide segment uses full bevel", bevelOf(0, 100), 5);
chk("narrow segment clamps bevel", bevelOf(0, 6), 3);
chk("bevel never exceeds half width", bevelOf(0, 4) <= 4 / 2, true);


/* ============================================================
   Regressions found by looking at a real xsim VCD in the browser.
   ============================================================ */

// VCD writes vector values in MINIMAL form -- leading zeros stripped --
// so a 2-bit bus emits b0, b1, b10, b11. Dispatching on value length
// made the short ones look like scalars, and one bus rendered as
// "0", "1", "0x2", "0x3": three notations for one signal.
chk("width>1 always hex, even for a 1-char value", formatValue("0", 2), "0x0");
chk("width>1 hex for '1'", formatValue("1", 2), "0x1");
chk("width>1 hex for '10'", formatValue("10", 2), "0x2");
chk("width>1 hex for '11'", formatValue("11", 2), "0x3");
chk("width 1 still returns the raw bit", formatValue("1", 1), "1");
chk("consistent notation across a bus's values",
  ["0", "1", "10", "11"].map((v) => formatValue(v, 2).slice(0, 2)),
  ["0x", "0x", "0x", "0x"]);
// The x/z extension rule must survive the same path.
chk("short x value extends with x", formatValue("x", 4), "x");
chk("wide value with an x stays raw", formatValue("1x01", 4), "1x01");

// A VCD's last timestamp is the last CHANGE, not the end of simulation,
// so the final value of every signal was drawn as a zero-width sliver --
// which is why a 4-case testbench appeared to show only 3.
const fourCase = parseVcd(`$var wire 2 ! sel [1:0] $end
$enddefinitions $end
#0
b0 !
#10000
b1 !
#20000
b10 !
#30000
b11 !
`);
chk("endTime is the last change", fourCase.endTime, 30000);
chk("displayEnd extends by one interval", displayEnd(fourCase), 40000);
chk("all four values present", fourCase.signals[0]!.changes.length, 4);
chk("final value gets non-zero width",
  displayEnd(fourCase) > fourCase.signals[0]!.changes[3]![0], true);

// Degenerate inputs must not produce a zero or negative range.
chk("single change still gives a drawable range",
  displayEnd(parseVcd(`$var wire 1 ! s $end\n$enddefinitions $end\n#100\n1!\n`)) > 100, true);
chk("no changes at all", displayEnd(parseVcd(`$var wire 1 ! s $end\n$enddefinitions $end\n`)), 1);
chk("everything at t=0", displayEnd(parseVcd(`$var wire 1 ! s $end\n$enddefinitions $end\n#0\n1!\n`)), 1);


/* ============================================================
   A testbench that fails its first assertion.
   ============================================================ */

// xsim/GHDL still write a VCD when a testbench aborts immediately: it has
// initial values at t=0 and nothing after. Drawing an axis for that gave a
// flat diagram over an invented 0-1 ps range, reading as "these signals
// never change" when the truth is "the simulation never got going" -- and
// the axis carried float noise like "0.6000000000000001 ps" to boot.
const aborted = parseVcd(`$timescale 1ps $end
$var wire 2 ! sel [1:0] $end
$var wire 1 " y $end
$enddefinitions $end
#0
b0 !
0"
`);
chk("aborted run has endTime 0", aborted.endTime, 0);
chk("aborted run flagged as having no transitions", hasNoTransitions(aborted), true);
chk("initial values still readable", valueAt(aborted.signals[0]!, 0), "0");
chk("a normal run is not flagged", hasNoTransitions(fourCase), false);

// Float noise on fractional axis ticks.
chk("no float noise at 0.6", formatTime(0.6000000000000001, { magnitude: 1, unit: "ps" }), "0.6 ps");
chk("fractional tick rounds cleanly", formatTime(0.30000000000000004, { magnitude: 1, unit: "ps" }), "0.3 ps");
chk("integers unaffected", formatTime(15000, { magnitude: 1, unit: "ps" }), "15 ns");
chk("magnitude still applied", formatTime(2.5, { magnitude: 2, unit: "ns" }), "5 ns");

// Ticks must be generated by multiplication, not accumulation.
function ticksFor(end: number, step: number) {
  const out: number[] = [];
  for (let i = 0; i * step <= end; i++) out.push(i * step);
  return out;
}
/* ---- weak std_logic values, which GHDL writes literally ---- */

// Vivado and GHDL both emit U/W/L/H/- into a VCD for std_logic unless
// asked not to. The parser accepted U and - but not H, L or W, so a
// pulled-up line -- exactly what M27's GPIO and M29's I2C teach --
// fell through to "unrecognised line" and was DROPPED. A dropped
// change is worse than a rejected file: the signal simply holds its
// previous value, and the plot is confidently wrong.
{
  const vcd = [
    "$timescale 1ns $end",
    "$var wire 1 ! sda $end",
    "$enddefinitions $end",
    "#0", "0!",
    "#10", "H!",
    "#20", "L!",
    "#30", "W!",
  ].join("\n");
  const parsed = parseVcd(vcd);
  const sda = parsed.signals.find((sg) => sg.name === "sda")!;
  chk("weak values are not dropped", sda.changes.length, 4);
  chk("a pulled-up line reads high", valueAt(sda, 15), "1");
  chk("a pulled-down line reads low", valueAt(sda, 25), "0");
  chk("an unknown-strength line reads x", valueAt(sda, 35), "x");
  chk("and none of it is a parser warning",
    parsed.warnings.filter((w) => /unrecognised/.test(w)).length, 0);
}

chk("tick sequence is exact", ticksFor(1, 0.2).map((t) => formatTime(t, { magnitude: 1, unit: "ps" })),
  ["0 ps", "0.2 ps", "0.4 ps", "0.6 ps", "0.8 ps", "1 ps"]);

console.log(`\n${fails} failure(s).`);
process.exit(fails ? 1 : 0);
