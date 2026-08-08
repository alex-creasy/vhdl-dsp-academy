/* ============================================================
   stimulus.ts — generate a long stimulus, and a testbench to drive it.

   WHY
   ---
   Every testbench in this course checks a handful of hand-picked
   vectors. That is the right way to START: ten values you can verify by
   hand tell you whether the design does what you think, and when they
   fail you know why.

   It is not enough to characterise a filter. Ten samples cannot show you
   where quantisation error concentrates, whether an IIR is stable near
   full scale, or what happens at Nyquist. Those questions need hundreds
   of samples of a signal chosen to provoke them, and nobody hand-writes
   that.

   So: pick a shape, pick a length, and this writes a testbench that
   drives it. The comparison machinery then runs the same samples through
   the ideal model, over the whole trace instead of ten points.

   HOW THE OUTPUT IS USED
   ----------------------
   The emitted VHDL is a complete, self-contained testbench with the
   samples as a constant array. No file I/O, deliberately: TEXTIO would
   mean the simulator's working directory has to line up with wherever
   the data landed, which differs between Vivado and GHDL and breaks the
   moment a path contains a space. A constant array always compiles.

   It carries no assertions. This testbench is not checking the design
   against expected values -- that is what the module's own testbench is
   for. This one exists to EXERCISE the design so the analysis panel has
   something substantial to measure.

   No dependencies; runs under plain node so it can be tested directly.
   ============================================================ */

import type { QFormat } from "./fixed.ts";

export type ShapeName = "impulse" | "step" | "sine" | "chirp" | "prbs" | "ramp";

export interface ShapeSpec {
  shape: ShapeName;
  /** How many samples to generate. */
  n: number;
  /** Peak amplitude as a fraction of full scale, 0..1. */
  amplitude?: number;
  /** Cycles across the whole run (sine), or start cycles (chirp). */
  cycles?: number;
  /** End cycles for a chirp. */
  endCycles?: number;
  /** Seed for prbs, so a run is reproducible. */
  seed?: number;
}

/**
 * A deterministic pseudo-random source.
 *
 * Math.random() would make every run different, so a result you couldn't
 * reproduce and an error figure that moved every time you looked. A
 * seeded generator means "run it again" means the same thing.
 */
function lcg(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    // Numerical Recipes LCG. Not good randomness; entirely good enough
    // to spread energy across the band, which is all this is for.
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

/** Real-valued samples in -1..1, before quantisation. */
export function shape(spec: ShapeSpec): number[] {
  const n = Math.max(0, Math.floor(spec.n));
  const a = spec.amplitude ?? 0.9;
  const out = new Array<number>(n).fill(0);

  switch (spec.shape) {
    case "impulse":
      if (n > 0) out[0] = a;
      return out;

    case "step":
      return out.map(() => a);

    case "ramp":
      // Sweeps the whole range, so quantisation error is visible as a
      // sawtooth against a straight line rather than hidden in a curve.
      return out.map((_, i) => (n === 1 ? a : -a + (2 * a * i) / (n - 1)));

    case "sine": {
      const cycles = spec.cycles ?? 4;
      return out.map((_, i) => a * Math.sin((2 * Math.PI * cycles * i) / n));
    }

    case "chirp": {
      // Frequency swept linearly from `cycles` to `endCycles` across the
      // run. One trace then covers the whole band, which is what makes a
      // filter's shape visible without running a sweep by hand.
      //
      // Phase is the INTEGRAL of frequency, not frequency times time.
      // Using f(t)*t directly gives an instantaneous frequency that
      // sweeps at twice the intended rate -- a classic and silent error.
      const f0 = spec.cycles ?? 0.5;
      const f1 = spec.endCycles ?? 8;
      return out.map((_, i) => {
        const t = n === 1 ? 0 : i / (n - 1);
        const phase = 2 * Math.PI * (f0 * t + ((f1 - f0) * t * t) / 2);
        return a * Math.sin(phase);
      });
    }

    case "prbs": {
      const rnd = lcg(spec.seed ?? 1);
      return out.map(() => a * (2 * rnd() - 1));
    }
  }
}

/**
 * Map normalised samples (-1..1) onto the raw integer codes a testbench
 * drives with `to_signed`.
 *
 * NOT the same as encoding a real value into the format. shape() returns
 * a FRACTION OF FULL SCALE, so 1.0 must land on the largest code the bus
 * can carry. Routing this through encode() instead treated 1.0 as the
 * literal value one, which for an 8-bit integer bus produced a code of 1
 * -- an amplitude of 0.8% where full scale was asked for. The stimulus
 * would have been technically valid, arithmetically tiny, and useless
 * for showing anything about quantisation.
 *
 * The code range depends only on the bus WIDTH, not on where the binary
 * point sits: a signed 8-bit bus carries -128..127 whether it is read as
 * Q8.0 or Q1.7. Saturating rather than wrapping, because a wrap here
 * would appear in the results as a fault in the design under test.
 */
export function quantiseToCodes(values: number[], q: QFormat): number[] {
  const top = q.signed ? Math.pow(2, q.width - 1) - 1 : Math.pow(2, q.width) - 1;
  const bottom = q.signed ? -Math.pow(2, q.width - 1) : 0;
  return values.map((v) =>
    Math.min(top, Math.max(bottom, Math.round(v * top))));
}

export interface TestbenchSpec {
  /** Entity name for the generated testbench. */
  entity: string;
  /** Entity name of the design under test. */
  dut: string;
  /** Generic map entries, e.g. [["DATA_WIDTH", 8]]. Omitted if empty. */
  generics?: [string, number][];
  /** Input port name and its width. */
  inputPort: string;
  inputWidth: number;
  /** Output port name (driven by the DUT; width comes from the DUT). */
  outputPort: string;
  outputWidth: number;
  /** Optional reset port, pulsed high for one cycle at the start. */
  resetPort?: string;
  /**
   * Optional output-valid strobe.
   *
   * A decimating or multi-cycle design holds stale data between results,
   * so the analysis panel needs this signal to know which samples mean
   * anything. Leaving the port unmapped is legal VHDL -- an unassociated
   * output is simply unconnected -- and that is exactly the problem:
   * it elaborates, it simulates, and the strobe may or may not reach the
   * VCD depending on the simulator. Map it explicitly and it is a
   * testbench-level signal that is always dumped.
   */
  validPort?: string;
  /** Clock port name. */
  clockPort?: string;
  /** The integer codes to drive, one per clock. */
  samples: number[];
  /** Half-period in ns. */
  halfPeriodNs?: number;
  /** Free text placed in the header comment. */
  description?: string;
}

/**
 * Emit a complete VHDL-2008 testbench driving `samples` into the DUT.
 *
 * Structurally a copy of the hand-written testbenches in this course --
 * same clock idiom, same stimulus timing, same `std.env.stop` ending --
 * because those are known to compile and run under both xsim and GHDL.
 * A generator that invents its own style is a generator whose output
 * fails in ways the rest of the project has already solved.
 */
export function emitTestbench(spec: TestbenchSpec): string {
  const clk = spec.clockPort ?? "clk";
  const half = spec.halfPeriodNs ?? 5;
  const n = spec.samples.length;

  // Wrap the sample list so the file stays readable in the editor. A
  // 512-element single line is technically fine and practically awful.
  const perLine = 12;
  const rows: string[] = [];
  for (let i = 0; i < n; i += perLine) {
    rows.push("        " + spec.samples.slice(i, i + perLine).join(", "));
  }
  const sampleBlock = rows.join(",\n");

  const generics = (spec.generics ?? [])
    .map(([k, v]) => `            ${k} => ${v}`)
    .join(",\n");

  const resetDecl = spec.resetPort
    ? `    signal ${spec.resetPort} : std_logic := '1';\n`
    : "";
  const resetMap = spec.resetPort ? `            ${spec.resetPort} => ${spec.resetPort},\n` : "";
  const validDecl = spec.validPort
    ? `    signal ${spec.validPort} : std_logic;\n`
    : "";
  const validMap = spec.validPort
    ? `,\n            ${spec.validPort} => ${spec.validPort}`
    : "";

  const resetRelease = spec.resetPort
    ? `        wait until rising_edge(${clk});\n` +
      `        wait for 1 ns;\n` +
      `        ${spec.resetPort} <= '0';\n\n`
    : "";

  return `library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;

-- ============================================================
-- GENERATED FILE — do not edit by hand.
--
-- ${spec.description ?? `${n} samples driven into ${spec.dut}.`}
--
-- Regenerate from the app rather than editing: this file is
-- overwritten every time the stimulus is changed, so edits made
-- here are lost without warning.
--
-- There are no assertions in this testbench, and that is
-- deliberate. The module's own testbench checks correctness
-- against values you can verify by hand. This one exists to
-- EXERCISE the design over a long, interesting input so the
-- analysis panel has something substantial to measure.
-- ============================================================

entity ${spec.entity} is
end entity ${spec.entity};

architecture sim of ${spec.entity} is
    signal ${clk} : std_logic := '0';
${resetDecl}    signal ${spec.inputPort}  : std_logic_vector(${spec.inputWidth - 1} downto 0) := (others => '0');
    signal ${spec.outputPort} : std_logic_vector(${spec.outputWidth - 1} downto 0);
${validDecl}
    type stim_array_t is array (natural range <>) of integer;
    constant STIM : stim_array_t(0 to ${Math.max(0, n - 1)}) := (
${sampleBlock}
    );
begin
    ${clk} <= not ${clk} after ${half} ns;

    dut: entity work.${spec.dut}
${generics ? `        generic map (\n${generics}\n        )\n` : ""}        port map (
            ${clk} => ${clk},
${resetMap}            ${spec.inputPort} => ${spec.inputPort},
            ${spec.outputPort} => ${spec.outputPort}${validMap}
        );

    -- Label deliberately NOT "stim": VHDL identifiers are case-insensitive,
    -- so a process of that name collides with the STIM constant above and
    -- the architecture will not analyse. Nothing about the emitted text
    -- looks wrong; the two spellings differ on screen and not to the
    -- compiler.
    drive: process
    begin
${resetRelease}        for i in STIM'range loop
            ${spec.inputPort} <= std_logic_vector(to_signed(STIM(i), ${spec.inputWidth}));
            wait until rising_edge(${clk});
            wait for 1 ns;
        end loop;

        -- Let the last samples propagate through the pipeline before
        -- stopping, or the tail of the response never reaches the VCD.
        wait for ${half * 8} ns;

        report "GENERATED STIMULUS COMPLETE (${n} samples)" severity note;
        std.env.stop;
        wait;
    end process;
end architecture sim;
`;
}
