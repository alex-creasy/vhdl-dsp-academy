/* ============================================================
   vcd.ts — Value Change Dump parser.

   Both simulator backends now emit a VCD of every signal. This turns
   that into something the app can draw, so looking at six signals stops
   requiring a 40-second launch of a 1.5 GB IDE.

   VCD is a simple format and this is a complete-enough parser for what
   xsim and GHDL produce:

       $timescale 1ps $end          time units
       $scope module tb $end        hierarchy
       $var wire 1 ! clk $end       declaration: type, width, id, name
       $upscope $end
       $enddefinitions $end
       #0                           timestamp
       0!                           scalar change: value then id, no space
       b1010 "                      vector change: b-prefixed, then id
       r1.5 #                       real change

   Identifiers are short printable-ASCII strings, reused across the file,
   which is what makes VCDs compact and what makes a naive line-splitting
   parser wrong: a value change carries no separator between the value
   and the identifier for scalars.
   ============================================================ */

export type Bit = "0" | "1" | "x" | "z";

export interface VcdSignal {
  /** VCD identifier code, e.g. "!" or "#$". */
  id: string;
  /** Leaf name, e.g. "clk". */
  name: string;
  /** Full hierarchical path, e.g. "tb/dut/clk". */
  path: string;
  /** Bit width; 1 for scalars. */
  width: number;
  /** Declared bit range, e.g. "[3:0]", when present. */
  range?: string;
  /** Value changes as [time, value], in time order. */
  changes: [number, string][];
}

export interface Vcd {
  timescale: { magnitude: number; unit: string };
  signals: VcdSignal[];
  /** Largest timestamp seen. */
  endTime: number;
  /** Non-fatal problems, surfaced rather than swallowed. */
  warnings: string[];
}

const TIME_UNITS = ["s", "ms", "us", "ns", "ps", "fs"];

function parseTimescale(body: string): { magnitude: number; unit: string } {
  // "1ps", "10 ns", "100us" — number and unit may or may not be separated.
  const m = /(\d+)\s*([munpf]?s)/.exec(body.trim());
  if (!m) return { magnitude: 1, unit: "ns" };
  return { magnitude: Number(m[1]), unit: m[2]! };
}

/** Trim binary-float noise: 0.6000000000000001 -> 0.6, 15 -> 15. */
function tidy(n: number): number {
  return Number.parseFloat(n.toPrecision(12));
}

/** Human-readable time, e.g. 15000 ps -> "15 ns". */
export function formatTime(t: number, ts: { magnitude: number; unit: string }): string {
  let value = tidy(t * ts.magnitude);
  let idx = TIME_UNITS.indexOf(ts.unit);
  if (idx === -1) return `${value} ${ts.unit}`;
  // Promote to larger units while it divides cleanly.
  while (idx > 0 && value >= 1000 && value % 1000 === 0) {
    value /= 1000;
    idx--;
  }
  // Axis ticks can land on fractions of the base unit; three decimals is
  // plenty and stops 0.6000000000000001 reaching the screen.
  const shown = Number.isInteger(value) ? value : tidy(Number(value.toFixed(3)));
  return `${shown} ${TIME_UNITS[idx]}`;
}

/**
 * True when the simulation produced no time progression at all.
 *
 * This is the shape of a testbench that aborted on its first check: the
 * VCD has initial values at t=0 and nothing after. Drawing an axis for
 * it produces a plausible-looking flat diagram over an invented time
 * range, which actively misleads -- it reads as "these signals never
 * changed" when the truth is "the simulation stopped immediately".
 */
export function hasNoTransitions(vcd: Vcd): boolean {
  return vcd.endTime <= 0;
}

export function parseVcd(text: string): Vcd {
  const warnings: string[] = [];
  const byId = new Map<string, VcdSignal>();
  const order: VcdSignal[] = [];
  let timescale = { magnitude: 1, unit: "ns" };
  const scope: string[] = [];

  // ---- header ----
  // Declarations are $keyword ... $end and may span lines, so tokenise
  // on whitespace rather than trying to work line by line.
  const tokens = text.split(/\s+/);
  let i = 0;
  let bodyStart = text.length;

  while (i < tokens.length) {
    const tok = tokens[i];
    if (tok === "$timescale") {
      const parts: string[] = [];
      i++;
      while (i < tokens.length && tokens[i] !== "$end") parts.push(tokens[i++]!);
      timescale = parseTimescale(parts.join(""));
    } else if (tok === "$scope") {
      // $scope <type> <name> $end
      const type = tokens[i + 1];
      const name = tokens[i + 2];
      if (name && name !== "$end") scope.push(name);
      else warnings.push(`malformed $scope (type=${type})`);
      while (i < tokens.length && tokens[i] !== "$end") i++;
    } else if (tok === "$upscope") {
      scope.pop();
      while (i < tokens.length && tokens[i] !== "$end") i++;
    } else if (tok === "$var") {
      // $var <type> <width> <id> <name> [range] $end
      const width = Number(tokens[i + 2]);
      const id = tokens[i + 3];
      const name = tokens[i + 4];
      const maybeRange = tokens[i + 5];
      if (!id || !name || !Number.isFinite(width)) {
        warnings.push(`malformed $var near token ${i}`);
      } else if (!byId.has(id)) {
        const sig: VcdSignal = {
          id,
          name,
          path: [...scope, name].join("/"),
          width,
          changes: [],
        };
        if (maybeRange && maybeRange !== "$end" && /^\[.*\]$/.test(maybeRange)) {
          sig.range = maybeRange;
        }
        byId.set(id, sig);
        order.push(sig);
      } else {
        // Same signal declared in two scopes (an alias). Keep the first;
        // both refer to the same value stream.
        byId.get(id)!.path += ` = ${[...scope, name].join("/")}`;
      }
      while (i < tokens.length && tokens[i] !== "$end") i++;
    } else if (tok === "$enddefinitions") {
      const KEYWORD = "$enddefinitions";
      const marker = text.indexOf(KEYWORD);
      // Search for the closing $end AFTER the keyword: "$enddefinitions"
      // itself begins with "$end", so searching from `marker` matches the
      // keyword's own prefix and leaves "definitions $end" as the first
      // line of the body.
      const end = text.indexOf("$end", marker + KEYWORD.length);
      bodyStart = end === -1 ? text.length : end + 4;
      break;
    }
    i++;
  }

  // ---- body ----
  let time = 0;
  let endTime = 0;
  const push = (id: string, value: string) => {
    const sig = byId.get(id);
    if (!sig) {
      warnings.push(`value change for undeclared id "${id}" at t=${time}`);
      return;
    }
    const last = sig.changes[sig.changes.length - 1];
    // Collapse repeats: simulators emit them, and they only add noise.
    if (last && last[1] === value) return;
    if (last && last[0] === time) last[1] = value;
    else sig.changes.push([time, value]);
  };

  for (const rawLine of text.slice(bodyStart).split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line[0] === "#") {
      const t = Number(line.slice(1));
      if (Number.isFinite(t)) {
        time = t;
        if (t > endTime) endTime = t;
      }
      continue;
    }
    // Simulation-control keywords carry no data we render.
    if (line[0] === "$") continue;

    const c = line[0]!;
    if (c === "b" || c === "B" || c === "r" || c === "R") {
      // "<prefix><value> <id>" — one space, id may itself contain spaces?
      // No: ids are non-whitespace, so split on the first space only.
      const sp = line.indexOf(" ");
      if (sp === -1) {
        warnings.push(`vector change with no identifier: "${line}"`);
        continue;
      }
      push(line.slice(sp + 1).trim(), line.slice(1, sp));
    } else if ("01xXzZuU-".includes(c)) {
      // Scalar: value char immediately followed by the identifier.
      push(line.slice(1).trim(), c.toLowerCase());
    } else if ("hHlLwW".includes(c)) {
      // The weak std_logic values. Nothing in the course drives one
      // today, but two modules teach open-drain buses with pull-ups
      // (M27's GPIO, M29's I2C), which is exactly where 'H' appears --
      // and GHDL writes U/W/L/H/- into a VCD literally unless asked for
      // --vcd-4states. Without this branch such a change fell through
      // to "unrecognised line", was dropped, and the signal held its
      // previous value on the plot: a wrong waveform rather than a
      // missing one.
      //
      // Rendered at their resolved strength, which is what a reader
      // wants from a waveform: a pulled-up line reads high.
      push(line.slice(1).trim(),
           c === "h" || c === "H" ? "1" : c === "l" || c === "L" ? "0" : "x");
    } else {
      warnings.push(`unrecognised line: "${line.slice(0, 40)}"`);
    }
  }

  return { timescale, signals: order, endTime, warnings };
}

/* ---------------------------------------------------------------- query */

/** Value of a signal at time t (the last change at or before t). */
export function valueAt(sig: VcdSignal, t: number): string | undefined {
  let lo = 0;
  let hi = sig.changes.length - 1;
  let found: string | undefined;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const c = sig.changes[mid]!;
    if (c[0] <= t) {
      found = c[1];
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return found;
}

/** True when every value this signal ever takes is a single bit. */
export function isScalar(sig: VcdSignal): boolean {
  return sig.width === 1;
}

/**
 * Format a value for display: binary -> hex, keeping x/z visible.
 *
 * Dispatch on the DECLARED WIDTH, not on the length of the value. VCD
 * writes vector values in minimal form with leading zeros stripped, so a
 * 2-bit bus emits `b0`, `b1`, `b10`, `b11`. Branching on length made the
 * short ones look like scalars, so one bus rendered as "0", "1", "0x2",
 * "0x3" -- three notations for one signal.
 */
export function formatValue(v: string, width: number): string {
  if (width === 1) return v;
  if (/[xzu-]/i.test(v)) return v; // don't pretend an unknown has a hex value
  // VCD's own extension rule: pad with '0' when the leading bit is 0 or 1,
  // otherwise repeat the leading x/z across the missing bits.
  const lead = v[0] === "1" || v[0] === "0" ? "0" : v[0] ?? "0";
  const padded = v.padStart(width, lead);
  const n = BigInt("0b" + (padded || "0"));
  return "0x" + n.toString(16).toUpperCase();
}

/**
 * How far to draw past the final value change.
 *
 * A VCD's last timestamp is the last time anything *changed*, not the end
 * of the simulation, so the final value of every signal would otherwise
 * be a zero-width sliver at the right edge -- the reason a 4-case
 * testbench appeared to show only 3. Extend by the preceding interval,
 * which for regularly-clocked stimulus is exactly one more step.
 */
export function displayEnd(vcd: Vcd): number {
  const times = new Set<number>();
  for (const s of vcd.signals) for (const c of s.changes) times.add(c[0]);
  const sorted = [...times].sort((a, b) => a - b);
  const last = sorted[sorted.length - 1] ?? 0;
  const prev = sorted[sorted.length - 2] ?? 0;
  if (last <= 0) return 1;
  const tail = last > prev ? last - prev : last * 0.05;
  return last + tail;
}
