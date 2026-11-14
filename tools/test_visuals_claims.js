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
// DRIVING THE CONTROLS. This file used to carry a note saying only each
// visual's default state was reachable, because the shim's
// addEventListener did nothing. That was true and it was also the wrong
// diagnosis: vizControls does not use addEventListener. It hangs real
// oninput/onclick handlers off the elements and appends them to the
// renderer's root, where they sat, reachable, the whole time. Three
// diagrams were filed as "blocked, needs a browser" on the strength of
// it. `stateOf(name, actions)` drives them.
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
  appendChild(c) { this.children.push(c); c.parent = this; return c; }
  querySelectorAll() { return []; }
  // vizControls' toggle handler does
  //   b.querySelector(".viz-toggle-state").textContent = ...
  // and that span lives inside an innerHTML string, so there is no
  // child element to find. Returning null threw and made every toggle
  // undriveable; a stub lets the handler finish, which is all it needs.
  querySelector() { return { textContent: "" }; }
  addEventListener() {}
  setAttribute(k, v) { this[k] = v; }
}

/** Every control vizControls built, flattened out of the element tree.
 *
 *  This is what removes the harness's original limit. The controls were
 *  always there -- vizControls appends its bar to the renderer's root
 *  and hangs the real oninput/onclick handlers off the elements. The
 *  shim simply never gave anything a way to reach them, so every check
 *  was written against each diagram's arrival state and the rest was
 *  filed as unverifiable. It was not; it was unreached.
 */
function controlsOf(root) {
  const found = [];
  const strip = (h) => String(h || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  (function walk(el) {
    for (const c of el.children || []) {
      if (typeof c.oninput === "function") {
        // A slider: the label sits in the parent wrap's innerHTML.
        found.push({ kind: "slider", el: c, label: strip(el._html) });
      } else if (typeof c.onclick === "function") {
        found.push({ kind: "button", el: c, label: strip(c._html) || strip(c._text) });
      }
      walk(c);
    }
  })(root);
  return found;
}

/**
 * Render a visual, drive its controls, and return what it then shows.
 *
 * actions: [{ label, value }]  for a slider (matched on a substring of
 *          its label), or { label, press: n } for a button or toggle.
 */
function stateOf(name, actions) {
  const root = new El("div");
  VIZ_RENDERERS[name](root, {});
  const controls = controlsOf(root);
  for (const a of actions || []) {
    const c = controls.find((x) => x.label.toLowerCase().includes(a.label.toLowerCase()));
    if (!c) throw new Error(
      `${name}: no control matching ${JSON.stringify(a.label)}; saw ` +
      JSON.stringify(controls.map((x) => x.kind + ":" + x.label)));
    if (a.value !== undefined) {
      c.el.value = a.value;
      c.el.oninput();
    } else {
      for (let i = 0; i < (a.press || 1); i++) c.el.onclick(c.el);
    }
  }
  let html = root._html || "";
  root.children.forEach((c) => { html += c._html || ""; });
  return flatten(html);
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
  return stateOf(name, []);
}

function flatten(html) {
  return html
    .replace(/<[^>]+>/g, " ")
    // Both the entities and the literal typographic characters: the
    // markup uses U+2212 MINUS SIGN and U+2013 EN DASH directly in
    // places, and a regex written with a hyphen will not match them.
    .replace(/&mdash;|&minus;/g, "-")
    .replace(/[\u2212\u2013\u2014]/g, "-")
    .replace(/&middot;|&nbsp;/g, " ")
    // Decode the rest rather than writing regexes around raw entities.
    // The first version of these checks failed on "183 &divide; 13"
    // because the assertion was looking for "183 / 13" -- a test that
    // fails on presentation rather than on content is a test nobody
    // trusts.
    .replace(/&divide;/g, "/")
    .replace(/&times;/g, "x")
    .replace(/&rarr;/g, "->")
    .replace(/&sup2;/g, "2")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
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

/* ------------------------------------------------- M19 filter design */

// The best available check here needs no model of the filter at all:
// the diagram PRINTS its own Q1.15 coefficients, so the response can be
// computed from those and compared against the decibel figure printed
// beside them. Caption and coefficients either agree or they do not.
{
  const t = textOf("filterDesign");
  const taps = num(t, /(\d+) taps,/, "filterDesign taps");
  const printed = num(t, /peak sidelobe ([-\d.]+) dB/, "filterDesign sidelobe");
  const fc = 0.25;                       // the default the renderer opens on
  const m = t.match(/Q1\.15: ([-\d, ]+)/);
  if (!m) { console.log("FAIL filterDesign: no coefficient list"); fails++; }
  else {
    const q = m[1].split(",").map((v) => Number(v.trim())).filter((v) => Number.isFinite(v));
    chk("filterDesign: the printed coefficient count matches the tap count", q.length, taps, 0);

    // DC gain. M19's coursework insists on EXACTLY 32768, because that
    // sum is the filter's gain at DC and anything integrating the
    // output accumulates the error without bound.
    chk("filterDesign: the Q1.15 coefficients sum to exactly 32768",
      q.reduce((a, b) => a + b, 0), 32768, 0);

    const resp = (f) => {
      let re = 0, im = 0;
      q.forEach((v, n) => { re += v * Math.cos(-2 * Math.PI * f * n); im += v * Math.sin(-2 * Math.PI * f * n); });
      return Math.hypot(re, im) / 32768;
    };
    const SCAN = 2000, at = (i) => resp((i / SCAN) * 0.5);
    let k = Math.ceil((fc / 0.5) * SCAN);
    while (k < SCAN && at(k + 1) < at(k)) k++;
    let worst = 0;
    for (let j = k; j <= SCAN; j++) worst = Math.max(worst, at(j));
    chk("filterDesign: the printed figure is the sidelobe of the printed coefficients",
      printed, 20 * Math.log10(worst), 0.5);

    // The measure used to be "largest response above fc + 0.08", a
    // fixed offset unrelated to where the transition ends. At 9 taps it
    // landed ON the slope, reported -14.7 dB, and so showed Hamming as
    // worse than rectangular -- while the caption beneath promised that
    // the depth is set by the window and does not move with tap count.
    chk("filterDesign: a windowed sinc beats rectangular's ~-21 dB floor",
      printed < -21, true);
  }
}

/* ------------------------------------------------ M20 decimation alias */

{
  const t = textOf("decimationAlias");
  const fin = num(t, /Input frequency ([\d.]+)/, "decimationAlias input");
  const fout = num(t, /reappears at ([\d.]+)/, "decimationAlias alias");
  // Decimate by two: anything above fs/4 folds to 0.5 - f of the
  // original rate. Below fs/4 there is nothing to fold.
  chk("decimationAlias: the default really is above fs/4, as the caption says",
    fin > 0.25, /Above fs\/4/.test(t));
  chk("decimationAlias: the alias is 0.5 - f of the original rate",
    fout, 0.5 - fin, 0.001);
}

/* -------------------------------------------------- M18 window compare */

// Against Harris's published figures rather than against the
// renderer's own arithmetic: these are the numbers a reader will find
// if they look the window up, and a diagram that disagrees with the
// literature is the diagram that is wrong.
{
  const t = textOf("windowCompare");
  chk("windowCompare: opens on Hann", /Hann/.test(t), true);
  const side = num(t, /peak sidelobe ([-\d.]+) dB/, "windowCompare sidelobe");
  const cg = num(t, /coherent gain ([\d.]+)/, "windowCompare coherent gain");
  const enbw = num(t, /ENBW ([\d.]+) bins/, "windowCompare ENBW");
  const scallop = num(t, /scalloping ([-\d.]+) dB/, "windowCompare scalloping");

  chk("windowCompare: Hann's peak sidelobe is about -31.5 dB", side, -31.5, 1.5);
  chk("windowCompare: Hann's coherent gain is about 0.5", cg, 0.5, 0.02);
  chk("windowCompare: Hann's ENBW is about 1.5 bins", enbw, 1.5, 0.05);
  chk("windowCompare: Hann's scalloping loss is about -1.42 dB", scallop, -1.42, 0.1);

  // Two properties no window can violate, whatever the shape: it
  // collects at least one bin's worth of noise, and it cannot make a
  // tone read high.
  chk("windowCompare: ENBW is never below one bin", enbw >= 1, true);
  chk("windowCompare: coherent gain never exceeds unity", cg <= 1, true);
  chk("windowCompare: scalloping is a loss, so it is negative", scallop <= 0, true);
}

/* ------------------------------------------------ M18 spectral leakage */

{
  const t = textOf("spectralLeakage");
  const bin = num(t, /sine at bin ([\d.]+)/, "spectralLeakage bin");
  const onBin = Math.abs(bin - Math.round(bin)) < 1e-6;
  chk("spectralLeakage: the 'exactly on a bin' claim matches the bin shown",
    /Exactly on a bin/.test(t), onBin);
  if (onBin) {
    const side = num(t, /Worst sidelobe ([-\d.]+) dB/, "spectralLeakage sidelobe");
    // A whole number of cycles in the window leaves no discontinuity to
    // transform, so the leakage is numerical noise, not a real sidelobe.
    chk("spectralLeakage: an on-bin tone leaks essentially nothing", side < -60, true);
  }
}

/* --------------------------------------------- M15 restoring divide */

// The strongest check available needs no model of the algorithm: the
// diagram prints its own operands, quotient and remainder, and
// division has a definition. q*d + r must be the dividend, and r must
// be less than d, or the table is wrong however plausible it reads.
{
  const t = textOf("restoringDivide");
  const a = num(t, /^(\d+) \//, "divide dividend");
  const b = num(t, /^\d+ \/ (\d+)/, "divide divisor");
  const q = num(t, /quotient (\d+)/, "divide quotient");
  const r = num(t, /remainder (\d+)/, "divide remainder");
  chk("restoringDivide: quotient x divisor + remainder is the dividend",
    q * b + r, a, 0);
  chk("restoringDivide: the remainder is smaller than the divisor", r < b, true);
  chk("restoringDivide: one step per bit of the operand",
    (t.match(/negative -> 0|fits -> 1/g) || []).length, 8);
}

/* ------------------------------------------------ M31 comma alignment */

// Self-consistent again: the bits are printed, and so is what the
// receiver claims to read from them. Slice the one and compare with the
// other, so a change to either has to change both.
{
  const t = textOf("commaAlign");
  const offset = num(t, /Off by (\d+) bit/, "commaAlign offset");
  const bitRun = (t.match(/((?:[01] ){20,})/) || [])[1] || "";
  const bits = bitRun.trim().split(/\s+/).map(Number);
  chk("commaAlign: three bytes of stream are drawn", bits.length, 24);

  const read = (t.match(/Receiver reads: ([^(]*)/) || [])[1] || "";
  const got = (read.match(/0x[0-9A-F]{2}/g) || []).map((h) => parseInt(h, 16));
  const want = [];
  for (let start = offset; start + 8 <= bits.length; start += 8) {
    let v = 0;
    for (let k = 0; k < 8; k++) v = (v << 1) | bits[start + k];
    want.push(v);
  }
  chk("commaAlign: the bytes shown really are the stream cut at that offset",
    got, want);
  chk("commaAlign: and at a non-zero offset they are NOT the bytes sent",
    offset === 0 || got.join() !== "188,74,210", true);
}

/* --------------------------------------------- M33 line buffer window */

// The module's headline claim is "two rows, not a frame". A 3x3 window
// whose corner is the arriving pixel spans 2W+3 pixels of history, so
// that number is checkable rather than rhetorical -- and it was 11
// rather than 19 on arrival until the default position was moved to
// where the window is fully populated.
{
  const t = textOf("lineBufferWindow");
  const held = num(t, /held to form it\D*(\d+) pixels/, "lineBuffer held");
  const pos = num(t, /Pixel (\d+) is arriving/, "lineBuffer position");
  const W = 8;
  chk("lineBufferWindow: the working set is 2W+3, a bit over two rows",
    held, 2 * W + 3, 0);
  chk("lineBufferWindow: opens where the window is fully populated",
    pos >= 2 * W + 2, true);
  chk("lineBufferWindow: opens on the correct taps, not the skewed ones",
    /Taps at 0, W and 2W\./.test(t), true);
}

/* ==================================================================
   DRIVEN STATES

   Everything above reads each diagram as it arrives. These four were
   listed in UNTESTED as blocked on a browser, because their whole
   content sits behind a button or a slider. It never needed a browser.
   ================================================================== */

/* ------------------------------------------------- M13 CIC decimation */

// The module's "boxcar equivalence": a single-stage CIC decimating by R
// is exactly an R-point sum of consecutive inputs. The diagram draws
// the integrator running away without bound and the comb pulling it
// back, and the outputs it lands on are checkable against the inputs
// drawn directly above them.
{
  const t = stateOf("cicDecimate", [{ label: "STEP", press: 8 }]);
  const xs = (t.match(/x_in ([\d ]+?) integrator/) || [])[1] || "";
  const ints = (t.match(/integrator ([\d ]+?) y_out/) || [])[1] || "";
  const inputs = xs.trim().split(/\s+/).map(Number);
  const integ = ints.trim().split(/\s+/).map(Number);

  chk("cicDecimate: the integrator is a running sum of the inputs",
    integ, inputs.map(((a) => (v) => (a += v))(0)));

  // Every completed output is the plain sum of its R inputs.
  const R = 4;
  const sums = [];
  for (let i = 0; i + R <= inputs.length; i += R) {
    sums.push(inputs.slice(i, i + R).reduce((a, b) => a + b, 0));
  }
  const shown = (t.match(/(\d+)\+(\d+)\+(\d+)\+(\d+) = (\d+)/g) || [])
    .map((e) => Number(e.split("= ")[1]));
  chk("cicDecimate: each output is the boxcar sum of R inputs",
    shown.length > 0 && shown.every((v, i) => v === sums[i]), true,
    undefined);
  chk("cicDecimate: and the sums it prints really do add up",
    (t.match(/(\d+)\+(\d+)\+(\d+)\+(\d+) = (\d+)/g) || []).every((e) => {
      const n = e.match(/\d+/g).map(Number);
      return n[0] + n[1] + n[2] + n[3] === n[4];
    }), true);
}

/* ----------------------------------------------- M16 DFT correlation */

// A DFT bin is a correlation, and the mechanism is cancellation: test
// at the signal's own frequency and every product has the same sign, so
// the sum is large; test anywhere else and the products swing either
// side of zero and cancel. Both halves are driven here, because either
// one alone proves nothing about the other.
{
  // Written literally rather than assembled from a string. The first
  // version built this with new RegExp() and ended up with four
  // backslashes where it needed one, so the pattern was hunting for a
  // literal backslash and matched nothing -- which reads as "the
  // diagram printed no magnitude" rather than as a broken test.
  const mag = (txt) => {
    const m = txt.match(/\|X\[\d+\]\| = ([\d.]+)/);
    return m ? Number(m[1]) : NaN;
  };
  const matched = stateOf("dftCorrelation", []);
  const signalBin = num(matched, /cosine at bin (\d+)/, "dft signal bin");
  const testBin = num(matched, /Testing for bin (\d+)/, "dft test bin");
  chk("dftCorrelation: opens with the test frequency on the signal",
    signalBin, testBin, 0);

  const onSignal = mag(matched);
  chk("dftCorrelation: a matched bin sums to something substantial",
    onSignal > 1, true, undefined);

  const other = signalBin + 4;
  const mismatched = stateOf("dftCorrelation", [{ label: "testing bin", value: other }]);
  const offSignal = mag(mismatched);
  chk("dftCorrelation: an unmatched bin cancels to nothing",
    offSignal, 0, 0.01);
  chk("dftCorrelation: which is the whole mechanism, and it says so",
    /cancel/.test(mismatched), true);
}

/* -------------------------------------------------- M17 twiddle wheel */

// W^k = e^(-j2*pi*k/N), and the half-wave symmetry W^(k+N/2) = -W^k is
// what lets a butterfly compute a pair with one multiply instead of
// two. Checked against the definition rather than against the diagram's
// own arithmetic.
{
  const t = stateOf("twiddleWheel", []);
  const N = num(t, /N = (\d+)/, "twiddle N");
  const k = num(t, /W\^(\d+) =/, "twiddle k");
  const re = num(t, /W\^\d+ = ([-\d.]+) -/, "twiddle real part");
  const im = num(t, /W\^\d+ = [-\d.]+ - j ([-\d.]+)/, "twiddle imaginary part");
  chk("twiddleWheel: the real part is cos(2*pi*k/N)",
    re, Math.cos((2 * Math.PI * k) / N), 0.001);
  chk("twiddleWheel: and the imaginary part is -sin(2*pi*k/N)",
    -im, -Math.sin((2 * Math.PI * k) / N), 0.001);
  chk("twiddleWheel: the partner it draws is half a turn away",
    /W\^5/.test(t) && k + N / 2 === 5, true);
}

/* ------------------------------------------------- M17 butterfly step */

// A +/- W*B, with the complex multiply written out. Every number the
// diagram prints is recomputed here from the three it started with, so
// a wrong sign anywhere in the renderer fails rather than merely
// looking plausible -- which, per M16's own quiz, is exactly what a
// flipped imaginary sign does.
{
  const t = stateOf("butterflyStep", [{ label: "STEP", press: 2 }]);
  const pair = (label) => {
    const m = t.match(new RegExp(label + " ([-\\d.]+) ([-+]) ([\\d.]+)j"));
    return m ? [Number(m[1]), (m[2] === "-" ? -1 : 1) * Number(m[3])] : [NaN, NaN];
  };
  const [ar, ai] = pair("A");
  const [br, bi] = pair("B");
  const [wr, wi] = pair("W");
  const [pr, pi] = pair("W B");
  const [sr, si] = pair("A \\+ W B");
  const [dr, di] = pair("A - W B");

  chk("butterflyStep: W*B is the complex product of W and B",
    [Math.round(pr * 1000) / 1000, Math.round(pi * 1000) / 1000],
    [Math.round((wr * br - wi * bi) * 1000) / 1000,
     Math.round((wr * bi + wi * br) * 1000) / 1000]);
  chk("butterflyStep: the sum output is A + W*B", [sr, si],
    [Math.round((ar + pr) * 1000) / 1000, Math.round((ai + pi) * 1000) / 1000]);
  chk("butterflyStep: the difference output is A - W*B", [dr, di],
    [Math.round((ar - pr) * 1000) / 1000, Math.round((ai - pi) * 1000) / 1000]);
}

/* --------------------------- M19: the caption's promise, at every tap count */

// M19's caption says more taps sharpen the TRANSITION and do not change
// the stopband depth, because depth is set by the window. That sentence
// was false for months: the diagram measured its "stopband" at a fixed
// offset past fc, which at low tap counts lands on the slope, so the
// number improved by 45 dB as taps were added and showed Hamming as
// worse than rectangular.
//
// It was fixed by measuring past the first null instead. Checking it at
// the default proves nothing -- the claim is about what happens when
// you MOVE the slider, which is exactly what could not be reached
// before. Textbook figures: about -21 dB rectangular, -54 Hamming,
// -75 Blackman, flat in tap count once there are enough taps to have a
// first sidelobe at all.
{
  const sidelobe = (t) => {
    const m = t.match(/peak sidelobe ([-\d.]+) dB/);
    return m ? Number(m[1]) : NaN;
  };
  for (const [win, want, tol] of [["NO WINDOW", -21, 2], ["HAMMING", -54, 3],
                                  ["BLACKMAN", -75, 4]]) {
    const at = (taps) => sidelobe(stateOf("filterDesign", [
      { label: win }, { label: "taps", value: taps },
    ]));
    const vals = [21, 41, 61, 81].map(at);
    chk(`filterDesign: ${win} sits near ${want} dB at every tap count`,
      vals.every((v) => Math.abs(v - want) <= tol), true,
      undefined);
    const spread = Math.max.apply(null, vals) - Math.min.apply(null, vals);
    chk(`filterDesign: ...and barely moves as taps are added (${win})`,
      spread < 3, true, undefined);
  }

  // The other half of the same sentence: a window must beat no window.
  const rect = sidelobe(stateOf("filterDesign", [{ label: "NO WINDOW" }, { label: "taps", value: 41 }]));
  const hamm = sidelobe(stateOf("filterDesign", [{ label: "HAMMING" }, { label: "taps", value: 41 }]));
  chk("filterDesign: a window is better than none, which the old measure denied",
    hamm < rect - 20, true);
}

/* --------------------- M30: the PWM caption, across the whole slider */

// The bug that started all of this printed the slider's value where the
// waveform showed the counter's. One setting proved the fix at one
// point; this proves it everywhere, including the settings where the
// two genuinely differ and the diagram has to say so.
{
  let mismatches = 0, honest = 0;
  for (let duty = 0; duty <= 100; duty += 5) {
    for (const period of [4, 7, 16, 32]) {
      const t = stateOf("pwmDutyCycle", [
        { label: "duty", value: duty }, { label: "period", value: period },
      ]);
      const m = t.match(/duty = (\d+) \/ (\d+) \((\d+\.\d)%\)/);
      if (!m) { mismatches++; continue; }
      const [, d, p, pct] = m;
      // Compare against the SAME one-decimal rounding the caption does.
      // Comparing against the exact ratio with a 0.05 tolerance sits
      // precisely on the boundary -- 3/16 prints as 18.8 and is 18.75,
      // a difference that floating point makes 0.05000000000000071 --
      // so four honest settings were reported as arithmetic errors.
      const shown = Math.round((1000 * Number(d)) / Number(p)) / 10;
      if (Number(pct) !== shown) mismatches++;
      // Where the request cannot be expressed, it must say so rather
      // than rounding the evidence away.
      const exact = Math.abs(Number(pct) - duty) < 0.05;
      if (!exact && /cannot express it/.test(t)) honest++;
      if (!exact && !/cannot express it/.test(t)) mismatches++;
    }
  }
  chk("pwmDutyCycle: the printed percentage matches the waveform at every setting",
    mismatches, 0, 0);
  chk("pwmDutyCycle: and it names the shortfall wherever one exists",
    honest > 10, true);
}

/* ------------------------------------------------- codeAnatomy walker */

// The walkthrough has to actually walk: NEXT advances, it stops at the
// end instead of running off it, BACK does not go below the start, and
// the highlighted lines are the ones the step counter names.
{
  const at = (n) => stateOf("codeAnatomy", [{ label: "NEXT", press: n }]);
  chk("codeAnatomy: opens on step 1", /STEP 1 OF 3/.test(textOf("codeAnatomy")), true);
  chk("codeAnatomy: NEXT advances", /STEP 2 OF 3/.test(at(1)), true);
  chk("codeAnatomy: and stops at the last step", /STEP 3 OF 3/.test(at(9)), true);
  chk("codeAnatomy: BACK cannot go before the start",
    /STEP 1 OF 3/.test(stateOf("codeAnatomy", [{ label: "BACK", press: 4 }])), true);
  chk("codeAnatomy: the last step shows the line it names",
    /LINES 10\b/.test(at(2)) && /y <= a and b;/.test(at(2)), true);
}

/* ================= the five animated visuals added for M08 and M09 */

// samplingAlias: above fs/2 the alias is 1 - f; below it there is none.
{
  for (const f of [0.55, 0.70, 0.93]) {
    const t = stateOf("samplingAlias", [{ label: "frequency", value: f }]);
    const alias = num(t, /those of a sine at ([\d.]+) fs/, "alias at " + f);
    chk(`samplingAlias: ${f} fs aliases to 1 - f`, alias, 1 - f, 0.005);
  }
  const low = stateOf("samplingAlias", [{ label: "frequency", value: 0.2 }]);
  chk("samplingAlias: below fs/2 it claims no alias", /Below fs\/2/.test(low) && !/identical/.test(low), true);
  // And the claim itself, not just the label: the samples really coincide.
  let worst = 0;
  for (let n = 0; n <= 20; n++) worst = Math.max(worst, Math.abs(Math.sin(2 * Math.PI * 0.7 * n) + Math.sin(2 * Math.PI * 0.3 * n)));
  chk("samplingAlias: a 0.7 fs sine and an inverted 0.3 fs sine share every sample", worst, 0, 1e-9);
}

// convolutionSlide: the sum it prints must be the sum of the products it prints.
{
  for (const kernel of ["SMOOTH", "DIFFERENCE", "ECHO"]) {
    for (const steps of [1, 4, 9]) {
      const t = stateOf("convolutionSlide", [{ label: kernel }, { label: "STEP", press: steps }]);
      const m = t.match(/y\[\d+\] = (.*?) = (-?\d+)/);
      const sum = m ? m[1].split(" + ").reduce((a, term) => {
        const [c, x] = term.split("x").map(Number); return a + c * x; }, 0) : NaN;
      chk(`convolutionSlide: ${kernel} after ${steps} step(s) adds up`, sum, m ? Number(m[2]) : NaN, 0);
    }
  }
}

// poleZero: the verdict must follow the radius, and the decay time the pole.
{
  const at = (r) => stateOf("poleZero", [{ label: "pole radius", value: r }]);
  chk("poleZero: inside the circle is STABLE", /\bSTABLE\b/.test(at(0.9)) && !/UNSTABLE/.test(at(0.9)), true);
  chk("poleZero: on the circle is MARGINAL", /MARGINAL/.test(at(1.0)), true);
  chk("poleZero: outside the circle is UNSTABLE", /UNSTABLE/.test(at(1.05)), true);
  for (const r of [0.6, 0.9, 0.98]) {
    chk(`poleZero: 1/e time at r=${r} is -1/ln(r)`,
      num(at(r), /in about ([\d.]+) samples/, "tau"), -1 / Math.log(r), 0.06);
  }
  const ang = stateOf("poleZero", [{ label: "pole angle", value: 90 }]);
  chk("poleZero: 90 degrees rings at fs/4", num(ang, /is ([\d.]+) fs/, "ring freq"), 0.25, 0.001);
}

// freqProbe: [1,2,1]/4 has gain cos^2(pi f), and a null at fs/2.
{
  for (const f of [0, 0.1, 0.25, 0.4]) {
    const t = stateOf("freqProbe", [{ label: "input frequency", value: f }]);
    chk(`freqProbe: gain at ${f} fs is cos^2(pi f)`,
      num(t, /gain ([\d.]+)/, "gain"), Math.pow(Math.cos(Math.PI * f), 2), 0.001);
  }
  chk("freqProbe: nothing comes out at fs/2",
    num(stateOf("freqProbe", [{ label: "input frequency", value: 0.5 }]), /gain ([\d.]+)/, "gain"), 0, 0.001);
}

// streamPipeline: the whole argument is a count, so check the count.
{
  const parse = (t) => ({
    got: ((t.match(/received: ([\d ]*)/) || [])[1] || "").trim().split(/\s+/).filter(Boolean).map(Number),
    lost: /lost: none/.test(t) ? [] : ((t.match(/lost: ([\d ]*)/) || [])[1] || "").trim().split(/\s+/).filter(Boolean).map(Number),
  });
  const naive = parse(stateOf("streamPipeline", [{ label: "STEP", press: 30 }]));
  chk("streamPipeline: registering ready alone loses data", naive.lost.length > 0, true);
  chk("streamPipeline: ...and nothing is both lost and received",
    naive.lost.every((x) => !naive.got.includes(x)), true);

  const skid = parse(stateOf("streamPipeline", [{ label: "skid" }, { label: "STEP", press: 30 }]));
  chk("streamPipeline: the skid buffer loses nothing", skid.lost, []);
  chk("streamPipeline: and delivers every item, in order, exactly once",
    skid.got, skid.got.map((_, i) => i + 1));
  chk("streamPipeline: it is not achieving that by sending less",
    skid.got.length >= naive.got.length, true);
}

/* ------------------------------------------------ M06 checkTooEarly */

// The design is y = not a and is correct. Without a wait every check
// reads the previous answer, so it must fail exactly where consecutive
// answers differ and pass -- by luck -- exactly where they agree.
{
  const A = [0, 1, 1, 0, 1, 1];
  const want = A.map((a) => (a ? 0 : 1));
  const expectFail = want.filter((w, i) => (i === 0 ? true : want[i - 1] !== w)).length;
  const t = textOf("checkTooEarly");
  chk("checkTooEarly: all six vectors are checked", num(t, /(\d+) checked/, "checked"), 6, 0);
  chk("checkTooEarly: it fails exactly where the answer changed",
    num(t, /(\d+) false failure/, "false failures"), expectFail, 0);
  chk("checkTooEarly: and passes by luck wherever it did not",
    num(t, /(\d+) passed by luck/, "lucky"), 6 - expectFail, 0);
  const w = stateOf("checkTooEarly", [{ label: "wait before checking" }]);
  chk("checkTooEarly: with the wait, a correct design is never accused",
    num(w, /(\d+) false failure/, "false failures"), 0, 0);
  chk("checkTooEarly: and nothing is passing by luck any more", /passed by luck/.test(w), false);
}

console.log(`\n${fails} failure(s).`);
process.exit(fails ? 1 : 0);
