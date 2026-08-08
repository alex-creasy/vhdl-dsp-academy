/* ============================================================
   test_stimulus.ts — generated stimulus and the testbench that drives it.

       node --experimental-strip-types tools/test_stimulus.ts

   Two things need to be true and neither is obvious by looking:

     1. The shapes are the signals they claim to be. A "chirp" whose
        frequency sweeps at twice the intended rate still looks like a
        chirp on a plot, and would quietly misreport where a filter's
        cutoff sits.

     2. The emitted VHDL is structurally sound. I cannot compile it here
        -- no simulator in this environment -- so these tests check the
        properties a compiler would care about: every sample present,
        ranges consistent, the entity named what the exercise expects,
        and the termination idiom that stops a free-running clock.
        That is weaker than compiling it. It is not nothing.
   ============================================================ */

import { shape, quantiseToCodes, emitTestbench } from "../src/lib/stimulus.ts";
import { Q } from "../src/lib/fixed.ts";

let fails = 0;
function chk(name: string, got: unknown, want: unknown, tol?: number) {
  const ok =
    tol !== undefined && typeof got === "number" && typeof want === "number"
      ? Math.abs(got - want) <= tol
      : JSON.stringify(got) === JSON.stringify(want);
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`}`);
  if (!ok) fails++;
}

/* ---------------------------------------------------------------- shapes */

chk("impulse is one sample then silence",
  shape({ shape: "impulse", n: 4, amplitude: 1 }), [1, 0, 0, 0]);
chk("step holds its amplitude",
  shape({ shape: "step", n: 3, amplitude: 0.5 }), [0.5, 0.5, 0.5]);

const ramp = shape({ shape: "ramp", n: 5, amplitude: 1 });
chk("ramp starts at -amplitude", ramp[0], -1);
chk("ramp ends at +amplitude", ramp.at(-1), 1);
chk("ramp passes through zero", ramp[2], 0, 1e-12);

const sine = shape({ shape: "sine", n: 64, cycles: 2, amplitude: 1 });
chk("sine has the requested length", sine.length, 64);
chk("sine starts at zero", sine[0], 0, 1e-12);
chk("sine stays within amplitude", sine.every((v) => Math.abs(v) <= 1 + 1e-12), true);
// Two cycles in 64 samples means a period of 32: peak at a quarter of
// that (8), trough at three quarters (24), zero at 16 and 32.
chk("sine peaks a quarter period in", sine[8], 1, 1e-9);
chk("sine troughs three quarters in", sine[24], -1, 1e-9);
chk("sine crosses zero at the half period", sine[16], 0, 1e-9);
chk("...and returns to zero at the period", sine[32], 0, 1e-9);

// Nyquist check: 32 cycles in 64 samples alternates every sample.
const nyq = shape({ shape: "sine", n: 64, cycles: 16, amplitude: 1 });
chk("a high-frequency sine still fits the buffer", nyq.length, 64);

/* ----- the chirp, where the easy implementation is silently wrong ----- */

// Instantaneous frequency is the derivative of phase. Writing the phase
// as 2*pi*f(t)*t rather than integrating f gives a sweep at twice the
// intended rate: the trace still LOOKS like a chirp, while every
// frequency it claims to test is wrong. Count zero crossings, which is
// twice the number of cycles actually present.
const chirp = shape({ shape: "chirp", n: 2000, cycles: 1, endCycles: 5, amplitude: 1 });
let crossings = 0;
for (let i = 1; i < chirp.length; i++) {
  if (Math.sign(chirp[i]!) !== Math.sign(chirp[i - 1]!) && chirp[i] !== 0) crossings++;
}
// Mean frequency over a linear sweep is (f0+f1)/2 = 3 cycles, so about
// 6 zero crossings. Double that would mean the phase-integral bug.
chk("chirp sweeps at the requested rate, not double",
  crossings >= 5 && crossings <= 7, true);
chk("chirp starts at zero phase", chirp[0], 0, 1e-9);
chk("chirp stays bounded", chirp.every((v) => Math.abs(v) <= 1 + 1e-12), true);

/* --------------------------------------------------------------- prbs */

const a1 = shape({ shape: "prbs", n: 50, seed: 7 });
const a2 = shape({ shape: "prbs", n: 50, seed: 7 });
const b = shape({ shape: "prbs", n: 50, seed: 8 });
// Reproducibility matters: an error figure that changes every run is one
// you cannot act on.
chk("the same seed gives the same samples", a1, a2);
chk("a different seed gives different samples", a1[0] === b[0] && a1[1] === b[1], false);
chk("prbs respects amplitude",
  shape({ shape: "prbs", n: 200, seed: 3, amplitude: 0.5 })
    .every((v) => Math.abs(v) <= 0.5), true);

/* ---------------------------------------------------- edge-case lengths */

for (const s of ["impulse", "step", "sine", "chirp", "prbs", "ramp"] as const) {
  chk(`${s}: zero length is empty`, shape({ shape: s, n: 0 }).length, 0);
  const one = shape({ shape: s, n: 1 });
  chk(`${s}: one sample doesn't divide by zero`,
    one.length === 1 && Number.isFinite(one[0]!), true);
}

/* ---------------------------------------------------------- quantising */

// Input is a FRACTION OF FULL SCALE, not a value in the format. 1.0 must
// reach the top code the bus can carry; treating it as the literal value
// one gave a code of 1 on an 8-bit bus -- 0.8% amplitude where full
// scale was asked for.
const q8 = Q(8, 0);
chk("full scale reaches the largest code", quantiseToCodes([1.0], q8)[0], 127);
// -127, not -128, and that is deliberate. Two's complement is
// asymmetric: an 8-bit bus reaches -128 but only +127. Scaling both
// directions by 127 keeps the waveform symmetric; using the extra
// negative code would stretch troughs one LSB further than peaks and
// put a small DC offset into every sine the generator produces.
chk("negative full scale is symmetric with positive",
  quantiseToCodes([-1.0], q8)[0], -127);
chk("the extra negative code is still reachable when over-driven",
  quantiseToCodes([-1.5], q8)[0], -128);
const sym = quantiseToCodes(shape({ shape: "sine", n: 512, cycles: 7, amplitude: 1 }), q8);
chk("a full-scale sine has no DC offset from asymmetric clipping",
  Math.abs(sym.reduce((a, c) => a + c, 0) / sym.length) < 0.5, true);
chk("beyond full scale saturates rather than wrapping",
  quantiseToCodes([5], q8)[0], 127);
chk("half scale is half the code range", quantiseToCodes([0.5], q8)[0], 64);
// The code range follows the bus WIDTH, not the binary point: the same
// 8 bits carry -128..127 whether read as Q8.0 or Q1.7.
chk("fractional formats use the same code range",
  quantiseToCodes([1.0], Q(8, 7))[0], 127);
chk("a wider bus reaches further", quantiseToCodes([1.0], Q(12, 0))[0], 2047);
chk("zero stays zero", quantiseToCodes([0], q8)[0], 0);
chk("every code is an integer",
  quantiseToCodes(shape({ shape: "sine", n: 100, cycles: 3 }), q8)
    .every(Number.isInteger), true);
chk("every code is representable",
  quantiseToCodes(shape({ shape: "prbs", n: 200, seed: 2, amplitude: 1 }), q8)
    .every((c) => c >= -128 && c <= 127), true);
// The point of a big stimulus is to USE the range. A generator that
// quietly produced tiny codes would still pass every structural check.
const sineCodes = quantiseToCodes(
  shape({ shape: "sine", n: 256, cycles: 5, amplitude: 0.9 }), q8);
chk("a 0.9-amplitude sine actually swings near full scale",
  Math.max(...sineCodes.map(Math.abs)) >= 110, true);

/* ------------------------------------------------------------ emission */

const codes = quantiseToCodes(
  shape({ shape: "sine", n: 128, cycles: 4, amplitude: 0.9 }), q8);
const vhdl = emitTestbench({
  entity: "stim_tb",
  dut: "fir_generic",
  generics: [["NUM_TAPS", 3], ["DATA_WIDTH", 8], ["COEFF_WIDTH", 3]],
  inputPort: "x_in", inputWidth: 8,
  outputPort: "y_out", outputWidth: 14,
  samples: codes,
  description: "test",
});

chk("declares the requested entity", /entity stim_tb is/.test(vhdl), true);
chk("instantiates the DUT", /entity work\.fir_generic/.test(vhdl), true);
chk("passes the generics", /NUM_TAPS => 3/.test(vhdl), true);
chk("maps the ports", /x_in => x_in/.test(vhdl) && /y_out => y_out/.test(vhdl), true);
chk("input width matches", /x_in\s+: std_logic_vector\(7 downto 0\)/.test(vhdl), true);
chk("output width matches", /y_out : std_logic_vector\(13 downto 0\)/.test(vhdl), true);

// The array bound must match the sample count exactly, or it won't
// elaborate -- and an off-by-one here is the easiest mistake to make.
chk("array range matches the sample count", /\(0 to 127\)/.test(vhdl), true);
const emitted = (vhdl.match(/-?\d+(?=\s*[,)])/g) ?? []);
chk("every sample appears in the array",
  vhdl.slice(vhdl.indexOf("STIM : stim_array_t"), vhdl.indexOf("begin"))
    .split(",").length, 128);

// Without this the free-running clock means `run all` never returns --
// the failure that once hung the app and produced a 202 MB VCD.
// VHDL identifiers are CASE-INSENSITIVE. The first generated testbench
// declared `constant STIM` and a process labelled `stim`, which are the
// same identifier to the compiler and different to every eye and every
// regex. Vivado rejected it with "'stim' is already declared in this
// region" -- after all 59 structural checks here had passed.
//
// So: collect every identifier the emitter declares and prove no two
// collide once case is folded away.
const declared = [
  ...vhdl.matchAll(/^\s*signal\s+([A-Za-z]\w*)/gm),
  ...vhdl.matchAll(/^\s*constant\s+([A-Za-z]\w*)/gm),
  ...vhdl.matchAll(/^\s*type\s+([A-Za-z]\w*)/gm),
  ...vhdl.matchAll(/^\s*([A-Za-z]\w*)\s*:\s*(?:process|entity)\b/gm),
].map((m) => m[1]!.toLowerCase());
chk("no two declared identifiers differ only in case",
  declared.length, new Set(declared).size);
chk("...and there were identifiers to check", declared.length > 4, true);

chk("terminates the simulation", /std\.env\.stop;/.test(vhdl), true);
chk("drives on the clock edge", /wait until rising_edge\(clk\)/.test(vhdl), true);
chk("lets the pipeline drain before stopping", /wait for 40 ns;/.test(vhdl), true);
chk("warns against hand-editing", /do not edit by hand/i.test(vhdl), true);
chk("no assertions — this is not a checking testbench",
  /severity error/.test(vhdl), false);

// Reset is optional and must be wired only when asked for.
chk("no reset signal when the DUT has none", /signal reset/.test(vhdl), false);
const withReset = emitTestbench({
  entity: "stim_tb", dut: "iir_leaky_integrator",
  inputPort: "x_in", inputWidth: 8, outputPort: "y_out", outputWidth: 9,
  resetPort: "reset", samples: [1, 2, 3],
});
chk("reset declared when asked for", /signal reset : std_logic := '1'/.test(withReset), true);
chk("reset is mapped", /reset => reset/.test(withReset), true);
chk("reset is released before the stimulus",
  withReset.indexOf("reset <= '0'") < withReset.indexOf("for i in STIM'range"), true);

// A valid strobe is optional too, and the failure mode when it's missing
// is quiet: an unassociated output port is legal VHDL, so the testbench
// elaborates and runs, and the analysis block that gates on the strobe
// finds nothing to gate on.
chk("no valid signal when the DUT has none", /signal y_valid/.test(vhdl), false);
const withValid = emitTestbench({
  entity: "stim_tb", dut: "shared_fir_stream",
  inputPort: "x_in", inputWidth: 8, outputPort: "y_out", outputWidth: 16,
  resetPort: "reset", validPort: "y_valid", samples: [1, 2, 3],
});
chk("valid declared when asked for",
  /signal y_valid : std_logic;/.test(withValid), true);
chk("valid is mapped, not left unassociated",
  /y_valid => y_valid/.test(withValid), true);
chk("...and the port map is still comma-separated correctly",
  /y_out => y_out,\n\s+y_valid => y_valid\n\s+\);/.test(withValid), true);
chk("valid is not driven by the testbench — it's an output",
  /y_valid <=/.test(withValid), false);

chk("an empty stimulus still emits valid structure",
  /entity stim_tb is/.test(emitTestbench({
    entity: "stim_tb", dut: "d", inputPort: "x", inputWidth: 4,
    outputPort: "y", outputWidth: 4, samples: [],
  })), true);

console.log(`\n${fails} failure(s).`);
process.exit(fails ? 1 : 0);
