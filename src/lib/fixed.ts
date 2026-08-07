/* ============================================================
   fixed.ts — reading VHDL buses as numbers.

   A VCD gives you bit patterns. To say anything about whether a filter
   WORKS you need those patterns as numbers, which means knowing three
   things the bits themselves don't tell you: how wide the word is,
   whether it's signed, and where the binary point sits.

   That's Q notation. Q<i>.<f> is i integer bits and f fractional bits;
   the stored integer is the real value times 2^f. Module 5 teaches this
   and every DSP module after it depends on it, so getting it exactly
   right here matters more than the line count suggests.

   No dependencies — the tests run on plain Node.
   ============================================================ */

export interface QFormat {
  /** Total bits, including the sign bit when signed. */
  width: number;
  /** Fractional bits. 0 means plain integer. */
  fracBits: number;
  /** Two's complement when true. */
  signed: boolean;
}

export const Q = (width: number, fracBits: number, signed = true): QFormat => ({
  width,
  fracBits,
  signed,
});

/** Smallest representable step: 2^-f. The quantisation grid. */
export function resolution(q: QFormat): number {
  return Math.pow(2, -q.fracBits);
}

/** Largest representable value. */
export function maxValue(q: QFormat): number {
  const maxInt = q.signed ? Math.pow(2, q.width - 1) - 1 : Math.pow(2, q.width) - 1;
  return maxInt * resolution(q);
}

/** Most negative representable value. Asymmetric for signed: -2^(w-1). */
export function minValue(q: QFormat): number {
  return q.signed ? -Math.pow(2, q.width - 1) * resolution(q) : 0;
}

/**
 * A VCD bit string to its real value, or null when any bit is unknown.
 *
 * Returning null rather than a number for x/z is deliberate. A bus that
 * is partly undriven has no numeric value, and inventing one (treating x
 * as 0, say) would put a plausible point on a graph where the truth is
 * "this was undefined" — the same class of confident lie the waveform
 * viewer avoids for unknown buses.
 */
export function decode(bits: string, q: QFormat): number | null {
  if (!bits || /[^01]/i.test(bits)) return null;

  // VCD writes vectors in minimal form, so left-extend to the declared
  // width before interpreting the sign bit — otherwise "1" in a 4-bit
  // signed word reads as -1 rather than +1.
  const padded = bits.padStart(q.width, "0").slice(-q.width);

  let raw = 0;
  for (const c of padded) raw = raw * 2 + (c === "1" ? 1 : 0);

  if (q.signed && padded[0] === "1") raw -= Math.pow(2, q.width);
  return raw * resolution(q);
}

/**
 * A real value to the integer a VHDL signal would hold, saturating.
 *
 * Saturating rather than wrapping: this is used to place a reference
 * curve on the same axes as measured hardware, and a wrap would draw a
 * discontinuity that the reference model doesn't actually have.
 */
export function encode(value: number, q: QFormat): number {
  const clamped = Math.min(maxValue(q), Math.max(minValue(q), value));
  return Math.round(clamped / resolution(q));
}

/** Round a real value onto the representable grid. */
export function quantise(value: number, q: QFormat): number {
  return encode(value, q) * resolution(q);
}

/** True when the value can't be represented and would need clipping. */
export function saturates(value: number, q: QFormat): boolean {
  return value > maxValue(q) || value < minValue(q);
}

/* ---------------------------------------------------------------- error */

export interface ErrorStats {
  /** Largest absolute difference. */
  maxAbs: number;
  /** Root-mean-square difference. */
  rms: number;
  /** Mean difference — non-zero indicates a systematic bias, not noise. */
  mean: number;
  /**
   * Effective number of bits implied by the RMS error against a
   * full-scale signal. A useful single figure for "how much precision
   * did this implementation actually deliver".
   */
  enob: number | null;
  n: number;
}

/**
 * Compare a measured series against a reference.
 *
 * Pairs where either side is null (an unknown bus value) are skipped
 * rather than counted as zero error, which would flatter the result.
 */
export function errorStats(
  measured: (number | null)[],
  reference: number[],
  fullScale?: number,
): ErrorStats {
  let maxAbs = 0;
  let sumSq = 0;
  let sum = 0;
  let n = 0;

  const len = Math.min(measured.length, reference.length);
  for (let i = 0; i < len; i++) {
    const m = measured[i];
    const r = reference[i];
    if (m === null || m === undefined || r === undefined) continue;
    const d = m - r;
    maxAbs = Math.max(maxAbs, Math.abs(d));
    sumSq += d * d;
    sum += d;
    n++;
  }

  const rms = n > 0 ? Math.sqrt(sumSq / n) : 0;
  // ENOB from SNR: bits ≈ (SNR_dB - 1.76) / 6.02, with SNR from the
  // RMS of a full-scale sine against the RMS error.
  //
  // Omitted entirely when the caller doesn't say what full scale IS.
  // The old default of 1.0 meant a signal swinging 0..6 was scored
  // against a full scale of 1 and reported "ENOB -2.8 bits" -- a
  // confident, precise, meaningless number. No figure is better than a
  // wrong one.
  let enob: number | null = null;
  if (n > 0 && rms > 0 && fullScale !== undefined && fullScale > 0) {
    const snrDb = 20 * Math.log10(fullScale / (2 * Math.SQRT2 * rms));
    enob = (snrDb - 1.76) / 6.02;
  }

  return { maxAbs, rms, mean: n > 0 ? sum / n : 0, enob, n };
}
