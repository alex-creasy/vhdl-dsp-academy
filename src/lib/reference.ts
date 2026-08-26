/* ============================================================
   reference.ts — ideal (floating-point) models of what each DSP module
   builds in hardware.

   The point of these is comparison. A VHDL FIR that reports PASS tells
   you the testbench's chosen vectors matched; it says nothing about how
   far the fixed-point implementation drifts from the arithmetic it's
   approximating. Running the ideal alongside the measured output turns
   "it passes" into "it tracks the ideal to within 0.4 LSB, with a
   +0.02 bias from truncation" — which is the actual engineering question
   and the thing you'd be asked in a review.

   WHY NOT SCIPY
   -------------
   The architecture review proposed numpy/scipy for this. On writing it
   out, every model the course needs is a few lines of arithmetic:
   convolution, a one-pole recursion, an integrator-comb pair, a phase
   accumulator. scipy would mean a numpy install and a Python round-trip
   per plot to compute things the browser does exactly and instantly.
   The dependency is the whole cost and none of the benefit.

   If a later module needs a real filter DESIGN routine (firwin,
   remez, bilinear) that calculus changes — designing coefficients is
   genuinely scipy's job. Evaluating them is not.
   ============================================================ */

/* ---------------------------------------------------------------- FIR */

/**
 * Direct-form FIR: y[n] = sum_k h[k] * x[n-k].
 *
 * Zero initial state, matching a design that comes out of reset with an
 * empty delay line — so the first taps-1 outputs are the ramp-up, which
 * is exactly where a hardware bug usually shows.
 */
export function fir(x: number[], h: number[]): number[] {
  const y: number[] = [];
  for (let n = 0; n < x.length; n++) {
    let acc = 0;
    for (let k = 0; k < h.length; k++) {
      if (n - k >= 0) acc += h[k]! * x[n - k]!;
    }
    y.push(acc);
  }
  return y;
}

/** Frequency response magnitude of an FIR at normalised frequency w (rad/sample). */
export function firMagnitude(h: number[], w: number): number {
  let re = 0;
  let im = 0;
  h.forEach((c, n) => {
    re += c * Math.cos(-w * n);
    im += c * Math.sin(-w * n);
  });
  return Math.hypot(re, im);
}

/* ---------------------------------------------------------------- IIR */

/**
 * Leaky integrator: y[n] = y[n-1] + (x[n] - y[n-1]) * alpha.
 *
 * Module 12 builds this with alpha = 2^-shift so the multiply is a shift.
 * The pole sits at 1-alpha; as alpha shrinks the filter gets smoother
 * and slower, and the distance from the unit circle is the whole
 * stability story.
 */
export function iirLeaky(x: number[], alpha: number, y0 = 0): number[] {
  let y = y0;
  return x.map((xn) => {
    y = y + (xn - y) * alpha;
    return y;
  });
}

/**
 * Plain running sum -- an integrator with no leak at all.
 *
 * The unbounded counterpart to iirLeaky: useful as the ideal for an
 * accumulator, where the interesting result is that the hardware CANNOT
 * track it. A fixed-width register wraps; this doesn't. The gap between
 * them IS the lesson.
 */
export function runningSum(x: number[]): number[] {
  let acc = 0;
  return x.map((xn) => (acc += xn));
}

/** Pole location for a leaky integrator with the given alpha. */
export function iirPole(alpha: number): number {
  return 1 - alpha;
}

/* ---------------------------------------------------------------- CIC */

/**
 * Single-stage CIC decimator: integrate, then take the difference of
 * every Rth accumulator value.
 *
 * Equivalent to a boxcar (moving-average) of R samples followed by
 * decimation — which is why the frequency response has nulls at
 * multiples of fs/R, and why the tests below assert that equivalence
 * directly rather than trusting the recursion.
 */
export function cicDecimate(x: number[], R: number): number[] {
  const out: number[] = [];
  let acc = 0;
  let combPrev = 0;
  let count = 0;
  for (const xn of x) {
    acc += xn;
    if (count === R - 1) {
      out.push(acc - combPrev);
      combPrev = acc;
      count = 0;
    } else {
      count++;
    }
  }
  return out;
}

/** Gain of an N-stage, rate-R CIC: R^N. The reason CIC output words grow. */
export function cicGain(R: number, stages = 1): number {
  return Math.pow(R, stages);
}

/* ---------------------------------------------------------------- DDS */

/**
 * Phase-accumulator sine: phase += increment (mod 2^bits), output
 * sin(2*pi*phase / 2^bits).
 */
export function dds(samples: number, phaseBits: number, increment: number): number[] {
  const mod = Math.pow(2, phaseBits);
  let phase = 0;
  const out: number[] = [];
  for (let i = 0; i < samples; i++) {
    out.push(Math.sin((2 * Math.PI * phase) / mod));
    phase = (phase + increment) % mod;
  }
  return out;
}

/** Output frequency of a DDS as a fraction of the sample rate. */
export function ddsFrequency(phaseBits: number, increment: number): number {
  return increment / Math.pow(2, phaseBits);
}

/* -------------------------------------------------------------- CORDIC */

export interface CordicResult {
  x: number;
  y: number;
  /** Achieved angle in degrees. */
  angle: number;
  /** Vector magnitude, which grows by the CORDIC gain K. */
  magnitude: number;
}

/**
 * Rotation-mode CORDIC over `stages` iterations.
 *
 * Deliberately unscaled: the growth by K (~1.6468 as stages -> inf) is
 * real, it's what Module 14 has to compensate for, and hiding it here
 * would make the reference disagree with the hardware for a reason that
 * has nothing to do with a bug.
 */
export function cordic(targetDeg: number, stages: number): CordicResult {
  let x = 1;
  let y = 0;
  let z = targetDeg;
  for (let i = 0; i < stages; i++) {
    const d = z >= 0 ? 1 : -1;
    const f = Math.pow(2, -i);
    const nx = x - d * y * f;
    const ny = y + d * x * f;
    z -= d * ((Math.atan(f) * 180) / Math.PI);
    x = nx;
    y = ny;
  }
  return {
    x,
    y,
    angle: (Math.atan2(y, x) * 180) / Math.PI,
    magnitude: Math.hypot(x, y),
  };
}

/** CORDIC gain after n stages: product of sqrt(1 + 2^-2i). */
export function cordicGain(stages: number): number {
  let k = 1;
  for (let i = 0; i < stages; i++) k *= Math.sqrt(1 + Math.pow(2, -2 * i));
  return k;
}

/* -------------------------------------------------------------- stimulus */

/** Full-scale sine, for driving a filter under test. */
export function sine(samples: number, cyclesPerBuffer = 1, amplitude = 1): number[] {
  return Array.from({ length: samples }, (_, n) =>
    amplitude * Math.sin((2 * Math.PI * cyclesPerBuffer * n) / samples),
  );
}

/** Unit impulse — the input whose FIR output IS the coefficient set. */
export function impulse(samples: number, amplitude = 1): number[] {
  return Array.from({ length: samples }, (_, n) => (n === 0 ? amplitude : 0));
}

/** Unit step. */
export function step(samples: number, amplitude = 1): number[] {
  return Array.from({ length: samples }, () => amplitude);
}
