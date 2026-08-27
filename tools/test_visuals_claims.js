// ============================================================
// test_visuals_claims.js — the numbers a visual PRINTS must be right.
//
//     npm run test:claims
//
// There were already two layers here and neither covered this:
//
//   test_visuals_render.js  proves each renderer DRAWS -- no NaN, no
//                           "undefined", balanced tags.
//   test_visuals_math.js    proves the MATHS is right, by
//                           re-implementing each calculation and
//                           comparing. That is a check on the idea.
//
// Neither one reads what ends up on the screen. A renderer can compute
// the right thing and then print a different thing beside it, and both
// existing tests pass. That is not hypothetical -- it is how the PWM
// visual came to say this, for months:
//
//     duty = 6 / 16 (40%)
//
// 6/16 is 37.5%. The caption was printing the value the slider was set
// to while the waveform beside it showed the value the counter could
// actually produce. The quantisation gap between those two numbers is
// the entire point of that diagram, and the caption was papering over
// it.
//
// So this file renders each visual through the same DOM shim, flattens
// what comes out to plain text, and checks the numbers IN THAT TEXT
// against values computed here. Where a claim can be checked for
// internal consistency instead of against a constant, it is -- a test
// that hard-codes 0.8750 only proves someone typed 0.8750 twice.
//
// LIMIT WORTH KNOWING: the shim's addEventListener does nothing, so
// only each visual's DEFAULT state is reachable. Everything below is
// therefore about the view a reader gets on arrival, which is also the
// view most of them will ever see.
// ============================================================

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

/* ------------------------------------------------------------- shim */

class El {
  constructor(tag) {
    this.tagName = tag; this.children = []; this._html = ""; this.dataset = {};
    this.classList = {
      _s: new Set(),
      add(...c) { c.forEach((x) => this._s.add(x)); },
      remove(...c) { c.forEach((x) => this._s.delete(x)); },
      toggle(c, f) { f === undefined ? (this._s.has(c) ? this._s.delete(c) : this._s.add(c)) : (f ? this._s.add(c) : this._s.delete(c)); },
      contains(c) { return this._s.has(c); },
    };
    this.style = {};
  }
  set innerHTML(v) { this._html = String(v); }
  get innerHTML() { return this._html; }
  set textContent(v) { this._text = String(v); }
  get textContent() { return this._text || ""; }
  appendChild(c) { this.children.push(c); return c; }
  querySelectorAll() { return []; }
  querySelector() { return null; }
  addEventListener() {}
  setAttribute(k, v) { this[k] = v; }
}

global.document = {
  createElement: (t) => new El(t),
  querySelectorAll: () => [],
  getElementById: () => null,
};
global.requestAnimationFrame = () => 0;
global.cancelAnimationFrame = () => {};

const HERE = dirname(fileURLToPath(import.meta.url));
const VIZ_RENDERERS = eval(readFileSync(join(HERE, "..", "visuals.js"), "utf8") + "; VIZ_RENDERERS");

/** Everything one renderer puts on screen, as plain text. */
function textOf(name) {
  const root = new El("div");
  VIZ_RENDERERS[name](root, {});
  let html = root._html || "";
  root.children.forEach((c) => { html += c._html || ""; });
  return html
    .replace(/<[^>]+>/g, " ")
    // Both the entities and the literal typographic characters: the
    // markup uses U+2212 MINUS SIGN and U+2013 EN DASH directly in
    // places, and a regex written with a hyphen will not match them.
    .replace(/&mdash;|&minus;/g, "-")
    .replace(/[\u2212\u2013\u2014]/g, "-")
    .replace(/&middot;/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&sup2;/g, "2")
    .replace(/\s+/g, " ")
    .trim();
}

/* ------------------------------------------------------------ harness */

let fails = 0;
function chk(name, got, want, tol) {
  const ok = tol !== undefined
    ? Number.isFinite(got) && Math.abs(got - want) <= tol
    : JSON.stringify(got) === JSON.stringify(want);
  console.log(`${ok ? "ok  " : "FAIL"} ${name}: got ${JSON.stringify(got)}${ok ? "" : ", want " + JSON.stringify(want)}`);
  if (!ok) fails++;
}

/** Pull the first capture group of `re` out of `text` as a number. */
function num(text, re, label) {
  const m = text.match(re);
  if (!m) { console.log(`FAIL ${label}: no match for ${re}`); fails++; return NaN; }
  return Number(m[1].replace(/,/g, ""));
}

/* ------------------------------------------------------- M09 rounding */

// Checked for internal consistency rather than against constants: for
// N dropped codes, truncation's mean error is -(N-1)/2N, round-half-up
// keeps +1/2N from ties that always go up, and convergent is exactly
// zero. Recovering the same N from two of the three is a real check;
// asserting "-0.4688" would only prove someone typed it twice.
{
  const t = textOf("roundingModes");
  const trunc = num(t, /truncate ([-\d.]+) LSB/, "roundingModes truncate");
  const half = num(t, /round half up \+?([-\d.]+) LSB/, "roundingModes half-up");
  const conv = num(t, /convergent \+?([-\d.]+) LSB/, "roundingModes convergent");

  // The caption rounds to four decimals, so 1/2N comes back as 15.97
  // rather than 16. Ask whether it lands on a whole number of codes to
  // within that display precision -- not whether it is exactly one.
  const nFromHalf = 1 / (2 * half);
  chk("roundingModes: half-up bias is +1/2N for a whole number of codes",
    Math.abs(nFromHalf - Math.round(nFromHalf)) < 0.1, true);
  chk("roundingModes: truncation bias agrees with the same N",
    trunc, -(Math.round(nFromHalf) - 1) / (2 * Math.round(nFromHalf)), 1e-4);
  chk("roundingModes: convergent rounding is exactly unbiased", conv, 0, 1e-9);
  chk("roundingModes: truncation is the worst of the three by far",
    Math.abs(trunc) > 10 * Math.abs(half), true);
}

/* ---------------------------------------------------- M10 noise budget */

{
  const t = textOf("noiseBudget");
  const bits = num(t, /(\d+)-bit/, "noiseBudget input width");
  const adc = num(t, /ADC \/ input ([\d.]+) dB/, "noiseBudget ADC SNR");
  const l1 = num(t, /Peak gain \(L1\) = ([\d.]+)/, "noiseBudget L1");
  const l2 = num(t, /RMS gain \(L2\) = ([\d.]+)/, "noiseBudget L2");
  const ratio = num(t, /ratio ([\d.]+) dB/, "noiseBudget L1/L2 ratio");
  const guard = num(t, /means (\d+) guard bits/, "noiseBudget guard bits");

  chk("noiseBudget: ADC SNR is 6.02N + 1.76", adc, 6.02 * bits + 1.76, 0.06);
  chk("noiseBudget: the quoted ratio really is 20log10(L1/L2)",
    ratio, 20 * Math.log10(l1 / l2), 0.02);
  chk("noiseBudget: guard bits cover the worst-case gain",
    guard, Math.ceil(Math.log2(l1)), 0);
  chk("noiseBudget: L1 >= L2, which is what makes the gap headroom",
    l1 >= l2, true);
}

/* ----------------------------------------------------- M12 IIR stability */

{
  const t = textOf("iirStability");
  const shift = num(t, /With SHIFT=(\d+)/, "iirStability shift");
  const pole = num(t, /z = 1 - 2 ?-\s?\d+ = ([\d.]+)/, "iirStability pole");
  chk("iirStability: pole is 1 - 2^-SHIFT", pole, 1 - Math.pow(2, -shift), 1e-9);
  chk("iirStability: and is inside the unit circle, as the caption claims",
    pole < 1, true);

  // "63% of the target in about 8 cycles" is a time constant, and the
  // time constant of a pole at r is -1/ln(r). Checked because the
  // sentence is the one a reader will carry away.
  const cycles = num(t, /63% of the target in about (\d+) cycles/, "iirStability tau");
  chk("iirStability: the quoted settling time is the pole's time constant",
    cycles, Math.round(-1 / Math.log(pole)), 1);
}

/* ---------------------------------------------------- M18 FFT scaling */

{
  const t = textOf("fftScaling");
  const bits = num(t, /(\d+)-bit input/, "fftScaling input width");
  const stages = num(t, /(\d+) stages/, "fftScaling stages");
  const n = num(t, /N = ([\d,]+)/, "fftScaling N");
  const out = num(t, /out: (\d+) bits/, "fftScaling output width");
  const snr = num(t, /SNR . (\d+) dB/, "fftScaling SNR");

  chk("fftScaling: N is 2^stages", n, Math.pow(2, stages), 0);
  chk("fftScaling: full growth is one bit per stage", out, bits + stages, 0);
  chk("fftScaling: SNR uses the course's own 6.02N + 1.76",
    snr, Math.round(6.02 * bits + 1.76), 1);

  // The reason that last check exists: this diagram used 6.02*(N-1) and
  // the noise budget used 6.02*N + 1.76, so the same 16-bit input was
  // shown as 90 dB here and 98 dB there. Both formulas are defensible;
  // having both in one course is not.
  const nb = textOf("noiseBudget");
  const nbBits = num(nb, /(\d+)-bit/, "noiseBudget width");
  const nbSnr = num(nb, /ADC \/ input ([\d.]+) dB/, "noiseBudget SNR");
  if (nbBits === bits) {
    chk("the two diagrams agree on the SNR of the same input width",
      Math.abs(nbSnr - snr) <= 1, true);
  }
}

/* --------------------------------------------------------- M30 PWM */

{
  const t = textOf("pwmDutyCycle");
  const duty = num(t, /duty = (\d+) \/ \d+/, "pwm duty");
  const period = num(t, /duty = \d+ \/ (\d+)/, "pwm period");
  const pct = num(t, /duty = \d+ \/ \d+ \(([\d.]+)%\)/, "pwm percentage");
  const res = num(t, /resolution = (\d+) distinct steps/, "pwm resolution");

  chk("pwmDutyCycle: the printed percentage is the one the waveform has",
    pct, (100 * duty) / period, 0.05);
  chk("pwmDutyCycle: resolution equals the period, as the module claims",
    res, period, 0);
}

/* --------------------------------------------------------- M24 DDS */

{
  const t = textOf("dds");
  const inc = num(t, /Increment = (\d+) per cycle/, "dds increment");
  const wrap = num(t, /accumulator wraps at (\d+)/, "dds modulus");
  const cyc = num(t, /takes ([\d.]+) clock cycles/, "dds cycles per output period");
  chk("dds: cycles per output period is modulus / increment", cyc, wrap / inc, 0.05);
}

/* ---------------------------------------------------- M02 timing slack */

{
  const t = textOf("timingSlack");
  const req = num(t, /required \(([\d.]+)\)/, "timingSlack required");
  const arr = num(t, /arrival \(([\d.]+)\)/, "timingSlack arrival");
  const slack = num(t, /= \+?([-\d.]+) ns \./, "timingSlack slack");
  chk("timingSlack: slack is required minus arrival", slack, req - arr, 0.005);
  chk("timingSlack: a positive slack is reported as MET",
    /MET/.test(t), slack >= 0);
}

/* -------------------------------------------------------- M14 CORDIC */

{
  const t = textOf("cordic");
  const k = num(t, /K.([\d.]+)/, "cordic gain");
  let want = 1;
  for (let i = 0; i < 40; i++) want *= Math.sqrt(1 + Math.pow(2, -2 * i));
  chk("cordic: the quoted gain is the product of sqrt(1 + 2^-2i)", k, want, 0.001);
}

/* ----------------------------------------------------- M17 twiddle ROM */

{
  const t = textOf("twiddleRom");
  const n = num(t, /([\d,]+) of [\d,]+ twiddles stored/, "twiddleRom stored");
  const bytes = num(t, /([\d,]+) bytes at (\d+)-bit complex/, "twiddleRom bytes");
  const w = num(t, /bytes at (\d+)-bit complex/, "twiddleRom width");
  chk("twiddleRom: bytes = entries x 2 (re, im) x width / 8",
    bytes, (n * 2 * w) / 8, 0);
}

console.log(`\n${fails} failure(s).`);
process.exit(fails ? 1 : 0);
