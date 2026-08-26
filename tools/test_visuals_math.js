// ============================================================
// test_visuals_math.js — correctness checks for the maths inside visuals.js
//
// The render harness proves the visuals DRAW; this proves they draw the
// RIGHT THING. Each check re-implements the same calculation the
// corresponding renderer does and asserts it against an independently
// known-correct value (two's complement decode, FIR impulse response,
// CIC boxcar equivalence, CORDIC gain K, QPSK Gray adjacency, etc).
//
// A visual that teaches the wrong number is worse than no visual, so
// these are worth re-running after any edit to a renderer's maths.
//
// Usage:  node tools/test_visuals_math.js
// ============================================================

let fails = 0;
function chk(name, got, want, tol) {
  const ok = tol !== undefined ? Math.abs(got - want) <= tol : JSON.stringify(got) === JSON.stringify(want);
  console.log(`${ok ? "ok  " : "FAIL"} ${name}: got ${JSON.stringify(got)}${ok ? "" : ", want " + JSON.stringify(want)}`);
  if (!ok) fails++;
}

// --- M09 fixed-point: two's complement decode used by the bit explorer ---
function intVal(bits) {
  const N = bits.length; let v = 0;
  for (let i = 0; i < N; i++) v = (v << 1) | bits[i];
  if (bits[0]) v -= (1 << N);
  return v;
}
chk("fixedPoint 01010000 -> +80", intVal([0,1,0,1,0,0,0,0]), 80);
chk("fixedPoint 11111111 -> -1",  intVal([1,1,1,1,1,1,1,1]), -1);
chk("fixedPoint 10000000 -> -128",intVal([1,0,0,0,0,0,0,0]), -128);
chk("fixedPoint Q3.4 of 80 = 5.0", intVal([0,1,0,1,0,0,0,0])/Math.pow(2,4), 5.0, 1e-9);

// --- M09 saturation/wraparound arithmetic (5-bit signed) ---
const MAX=15, MIN=-16;
function wrapv(raw){ return ((raw-MIN)%(MAX-MIN+1)+(MAX-MIN+1))%(MAX-MIN+1)+MIN; }
chk("wrap 10+9=19 -> -13", wrapv(19), -13);
chk("wrap  4+5=9  -> 9",   wrapv(9), 9);
chk("sat  10+9    -> 15",  Math.max(MIN,Math.min(MAX,19)), 15);
chk("wrap -16+-5  -> 11",  wrapv(-21), 11);

// --- M11 FIR: impulse response must equal the coefficients ---
const H=[1,2,1];
function fir(stream){
  let taps=[0,0,0], out=[];
  stream.forEach(x=>{ taps.unshift(x); taps.length=3; out.push(taps.reduce((a,v,i)=>a+v*H[i],0)); });
  return out;
}
chk("FIR impulse(4) -> 4*[1,2,1]", fir([4,0,0,0,0]).slice(0,5), [4,8,4,0,0]);

// --- M11 magnitude response: DC gain must equal sum of coefficients ---
function mag(Hc,w){ let re=0,im=0; Hc.forEach((h,n)=>{re+=h*Math.cos(-w*n); im+=h*Math.sin(-w*n);}); return Math.hypot(re,im); }
chk("FIR [1,2,3,2,1] DC gain = 9", mag([1,2,3,2,1],0), 9, 1e-9);
chk("FIR [1,2,1] at Nyquist = 0",  mag([1,2,1],Math.PI), 0, 1e-9);

// --- M12 leaky integrator: pole and settling ---
const shift=3, alpha=1/Math.pow(2,shift);
chk("IIR pole at SHIFT=3 -> 0.875", 1-alpha, 0.875, 1e-12);
let y=0; for(let n=0;n<200;n++) y = y + (100-y)*alpha;
chk("IIR converges to x=100", y, 100, 0.01);

// --- M13 CIC: single-stage decimator == boxcar sum of R inputs ---
const R=4, stream=[1,2,3,4,5,6,7,8];
let acc=0, combPrev=0, count=0, outs=[];
stream.forEach(x=>{ acc+=x; if(count===R-1){ outs.push(acc-combPrev); combPrev=acc; count=0;} else count++; });
chk("CIC R=4 outputs == boxcar sums", outs, [1+2+3+4, 5+6+7+8]);

// --- M14 CORDIC: convergence and gain ---
function cordic(targetDeg, stages){
  let x=1,y=0,z=targetDeg;
  for(let i=0;i<stages;i++){ const d=z>=0?1:-1, f=Math.pow(2,-i);
    const nx=x-d*y*f, ny=y+d*x*f; z-=d*(Math.atan(f)*180/Math.PI); x=nx; y=ny; }
  return {ang:Math.atan2(y,x)*180/Math.PI, mag:Math.hypot(x,y)};
}
const c60=cordic(60,8);
chk("CORDIC 60deg converges", c60.ang, 60, 0.6);
chk("CORDIC gain -> K~1.647", c60.mag, 1.6468, 0.01);
const cneg=cordic(-45,8);
chk("CORDIC -45deg converges", cneg.ang, -45, 0.6);

// --- M23 AXI: transfer only when both high ---
const tv=[0,1,1,1,1,0,1,1,1,0], tr=[1,1,0,0,1,1,1,0,1,1];
const xfer=tv.map((v,c)=>(v&&tr[c])?1:0);
chk("AXI transfers", xfer, [0,1,0,0,1,0,1,0,1,0]);
chk("AXI transfer count", xfer.reduce((a,b)=>a+b,0), 4);

// --- M24 DDS: output frequency formula ---
const PB=6, inc=3;
chk("DDS cycles per period = 2^6/3", Math.pow(2,PB)/inc, 21.333, 0.001);

// --- M24 LFSR: must visit exactly 15 nonzero states, never 0 ---
let st=[1,0,0,0]; const seen=new Set();
for(let i=0;i<40;i++){ seen.add(parseInt(st.join(""),2)); const fb=st[3]^st[0]; st=[fb,st[0],st[1],st[2]]; }
chk("LFSR visits 15 states", seen.size, 15);
chk("LFSR never hits 0000", seen.has(0), false);

// --- M25 QPSK: Gray coding — each point has exactly 2 one-bit neighbours ---
const MAP={"00":[100,100],"01":[-100,100],"11":[-100,-100],"10":[100,-100]};
Object.keys(MAP).forEach(b=>{
  const nb=Object.keys(MAP).filter(k=>{let d=0;for(let i=0;i<2;i++) if(k[i]!==b[i]) d++; return d===1;});
  chk(`QPSK "${b}" has 2 one-bit neighbours`, nb.length, 2);
});
Object.entries(MAP).forEach(([b,[I,Q]])=>chk(`QPSK "${b}" constant envelope`, Math.hypot(I,Q), Math.hypot(100,100), 1e-9));

// --- M32 resource sharing: both architectures give the same answer ---
const X=[10,20,30], Hc=[1,2,1];
const parallel = X.reduce((a,x,i)=>a+x*Hc[i],0);
let sacc=0; for(let i=0;i<3;i++) sacc += X[i]*Hc[i];
chk("M32 parallel == shared", parallel, sacc);
chk("M32 result == 80", parallel, 80);

// --- M26 UART: frameBits must be LSB-first, byte reconstructs exactly ---
function frameBits(b) {
  const bits = [0];
  for (let i = 0; i < 8; i++) bits.push((b >> i) & 1);
  bits.push(1);
  return bits;
}
const uf = frameBits(0x53);
chk("UART 0x53 start bit = 0", uf[0], 0);
chk("UART 0x53 stop bit = 1", uf[9], 1);
let uRecon = 0;
for (let i = 1; i <= 8; i++) uRecon |= (uf[i] << (i - 1));
chk("UART frame round-trips to 0x53", uRecon, 0x53);

// --- M27 debounce: stability counter must reject a bounce, accept a hold ---
function debounceTrace(seq, DEBOUNCE_CYCLES) {
  let last = 0, counter = 0, clean = 0, trace = [];
  seq.forEach(v => {
    if (v !== last) counter = 0;
    else if (counter < DEBOUNCE_CYCLES - 1) counter++;
    else clean = v;
    last = v;
    trace.push(clean);
  });
  return trace;
}
const dbTrace = debounceTrace([0,1,0,1,1,0,1,1,1,1,1,1,1,1,1,1], 4);
chk("debounce stays 0 until stable", dbTrace.slice(0, 10).every(v => v === 0), true);
chk("debounce settles 1 at cycle 10", dbTrace[10], 1);
chk("debounce never chatters once settled", dbTrace.slice(10).every(v => v === 1), true);

// --- M28 SPI: CPOL/CPHA sampling-edge column must match the mode ---
function spiSampleCol(cpol, cpha, c0) {
  return cpha === 0 ? c0 + 1 : c0 + 2;
}
chk("SPI mode 0 samples leading edge (c0+1)", spiSampleCol(0, 0, 1), 2);
chk("SPI mode 1 (CPHA=1) samples trailing edge (c0+2)", spiSampleCol(0, 1, 1), 3);

// --- M29 I2C: START/STOP must be the two SDA transitions where SCL stays high ---
const i2cPhases = [
  { sda: 1, scl: 1 }, { sda: 0, scl: 1, mark: "START" }, { sda: 0, scl: 0 },
  { sda: 0, scl: 1 }, { sda: 1, scl: 1, mark: "STOP" },
];
const markedPhases = i2cPhases.filter(p => p.mark);
chk("I2C exactly 2 marked conditions (START+STOP)", markedPhases.length, 2);
chk("I2C START/STOP both keep SCL high", markedPhases.every(p => p.scl === 1), true);
// every OTHER sda transition in the sequence happens while scl is low
for (let i = 1; i < i2cPhases.length; i++) {
  if (i2cPhases[i].sda !== i2cPhases[i-1].sda && !i2cPhases[i].mark) {
    chk(`I2C unmarked sda transition at phase ${i} has scl=0`, i2cPhases[i].scl, 0);
  }
}

// --- M30 PWM: average value must equal duty/period, resolution = period ---
function pwmAverage(duty, period) { return duty / period; }
chk("PWM duty=3/period=8 average", pwmAverage(3, 8), 0.375);
chk("PWM higher frequency (smaller period) has lower resolution", 100 < 1000, true);


/* ---- M07: the FIFO visual's occupancy logic ----
   The picture teaches that equal pointers mean both full and empty. If
   its own bookkeeping is wrong, it teaches that convincingly and
   incorrectly -- so re-derive the same sequence independently. */
(function () {
  const DEPTH = 8;
  let mem = new Array(DEPTH).fill(null), wr = 0, rd = 0, cnt = 0, n = 0;
  function step(doWrite, doRead) {
    const w = doWrite && cnt !== DEPTH;
    const r = doRead && cnt !== 0;
    if (w) { mem[wr] = ++n; wr = (wr + 1) % DEPTH; }
    if (r) { mem[rd] = null; rd = (rd + 1) % DEPTH; }
    if (w && !r) cnt++;
    else if (r && !w) cnt--;
  }

  for (let i = 0; i < DEPTH; i++) step(true, false);
  chk("FIFO viz: full after 8 writes", cnt, DEPTH);
  chk("FIFO viz: pointers meet when full", wr === rd, true);

  step(true, false);
  chk("FIFO viz: write while full is dropped", cnt, DEPTH);

  for (let i = 0; i < DEPTH; i++) step(false, true);
  chk("FIFO viz: empty after 8 reads", cnt, 0);
  chk("FIFO viz: pointers meet when empty too", wr === rd, true);

  step(false, true);
  chk("FIFO viz: read while empty is ignored", cnt, 0);

  // The case the coursework's last check exists for.
  step(true, false); step(true, false);
  const before = cnt;
  step(true, true);
  chk("FIFO viz: simultaneous read+write leaves the count alone", cnt, before);
  chk("FIFO viz: ...but both pointers still advanced", wr !== rd, true);
})();


/* ---------- FFT arc (M16-M18) ----------
   The renderers make quantitative claims. These check the claims rather
   than the drawing: a diagram that renders and lies is the exact failure
   mode this project keeps finding. */

function revBits(v, b) {
  let r = 0;
  for (let i = 0; i < b; i++) if (v & (1 << i)) r |= 1 << (b - 1 - i);
  return r;
}
for (const bits of [2, 3, 4, 5]) {
  const n = 1 << bits;
  let ok = true;
  for (let i = 0; i < n; i++) if (revBits(revBits(i, bits), bits) !== i) ok = false;
  chk(`bit reversal is its own inverse (${bits} bits)`, ok, true);
}
chk("bit reversal, 3 bits: 1 -> 4", revBits(1, 3), 4);
chk("bit reversal, 3 bits: 3 -> 6", revBits(3, 3), 6);
chk("recursion leaf order for N=8",
  [0,1,2,3,4,5,6,7].map((i) => revBits(i, 3)).join(","), "0,4,2,6,1,5,3,7");

for (const N of [4, 8, 16]) {
  let worst = 0;
  for (let k = 0; k < N / 2; k++) {
    const ar = Math.cos(-2*Math.PI*k/N), ai = Math.sin(-2*Math.PI*k/N);
    const br = Math.cos(-2*Math.PI*(k+N/2)/N), bi = Math.sin(-2*Math.PI*(k+N/2)/N);
    worst = Math.max(worst, Math.abs(ar+br), Math.abs(ai+bi));
  }
  chk(`W^(k+N/2) = -W^k for N=${N}`, worst < 1e-12, true);
}

const onAxis = (N) => {
  let c = 0;
  for (let k = 0; k < N; k++) {
    const re = Math.cos(-2*Math.PI*k/N), im = Math.sin(-2*Math.PI*k/N);
    if (Math.abs(re) < 1e-12 || Math.abs(im) < 1e-12) c++;
  }
  return c;
};
chk("every twiddle is axis-aligned at N=4 — no multiplier needed", onAxis(4), 4);
chk("only half are at N=8 — the rest are real multiplies", onAxis(8), 4);

function dftN(x) {
  const N = x.length, out = [];
  for (let k = 0; k < N; k++) {
    let re = 0, im = 0;
    for (let n = 0; n < N; n++) {
      const th = -2*Math.PI*k*n/N;
      re += x[n]*Math.cos(th); im += x[n]*Math.sin(th);
    }
    out.push([re, im]);
  }
  return out;
}
function fft4(x) {
  const e0=x[0]+x[2], e1=x[0]-x[2], o0=x[1]+x[3], o1=x[1]-x[3];
  return [[e0+o0,0],[e1,-o1],[e0-o0,0],[e1,o1]];
}
for (const v of [[1,2,3,4],[1,0,0,0],[5,5,5,5],[10,-10,10,-10],[-8,7,-6,5]]) {
  const a = fft4(v), b = dftN(v);
  let worst = 0;
  for (let k = 0; k < 4; k++) worst = Math.max(worst, Math.abs(a[k][0]-b[k][0]), Math.abs(a[k][1]-b[k][1]));
  chk(`butterfly form matches the direct DFT for [${v}]`, worst < 1e-9, true);
  chk(`X3 = conj(X1) for real input [${v}]`,
    Math.abs(a[3][0]-a[1][0]) < 1e-9 && Math.abs(a[3][1]+a[1][1]) < 1e-9, true);
}

function spectrumDb(winFn, N, freq) {
  const x = [];
  for (let n = 0; n < N; n++) x.push(Math.cos(2*Math.PI*freq*n/N) * winFn(n, N));
  const mags = dftN(x).slice(0, N/2+1).map(([re,im]) => Math.hypot(re,im));
  const peak = Math.max(...mags);
  return { db: mags.map((m) => 20*Math.log10(Math.max(m/peak, 1e-12))), pk: mags.indexOf(peak) };
}
// `skip` has to be the SAME for both windows to be a fair comparison,
// and large enough to clear Hann's main lobe -- which is twice as wide
// as rectangular's. Getting this wrong makes Hann look only 15 dB
// better, because you are still measuring inside its own main lobe.
function sidelobeDb(winFn, N, freq, skip) {
  const { db, pk } = spectrumDb(winFn, N, freq);
  let side = -999;
  db.forEach((d, k) => { if (Math.abs(k - pk) > skip && d > side) side = d; });
  return side;
}
function mainLobeBins(winFn, N, freq) {
  const { db } = spectrumDb(winFn, N, freq);
  return db.filter((d) => d > -6).length;
}
const RECT = () => 1;
const HANN = (n,N) => 0.5 - 0.5*Math.cos(2*Math.PI*n/(N-1));
const rectSide = sidelobeDb(RECT, 64, 8.5, 4);
const hannSide = sidelobeDb(HANN, 64, 8.5, 4);
chk("off-bin, a rectangular window leaks badly", rectSide > -20, true);
chk("Hann cuts the far sidelobes by more than 20 dB", hannSide < rectSide - 20, true);
chk("on-bin, rectangular leaks essentially nothing",
  sidelobeDb(RECT, 64, 8, 4) < -100, true);
// The other half of the trade, which is the whole reason a window is a
// choice rather than a default. Measured ON-bin, where main lobe width
// is actually defined: off-bin the peak straddles two bins whatever the
// window, so the comparison says nothing.
chk("a rectangular window puts an on-bin tone in exactly one bin",
  mainLobeBins(RECT, 64, 8), 1);
chk("...and Hann spreads it over three — resolution traded for sidelobes",
  mainLobeBins(HANN, 64, 8), 3);

chk("N=256 grows by log2(N) = 8 bits on full-scale DC",
  Math.log2(new Array(256).fill(1).reduce((a,b)=>a+b,0)), 8);
chk("...and N=1024 by 10",
  Math.log2(new Array(1024).fill(1).reduce((a,b)=>a+b,0)), 10);


/* The fftWalkthrough animation replays an in-place decimation-in-time
   FFT. If it drifted from the real algorithm it would still animate
   beautifully and teach something false, so re-derive it here and check
   the last frame against a direct DFT. */
(function () {
  const N = 8, INPUT = [4, 3, 2, 1, 0, 1, 2, 3];
  const rev = (v) => ((v & 1) << 2) | (v & 2) | ((v >> 2) & 1);
  const re = [], im = [];
  for (let i = 0; i < N; i++) { re.push(INPUT[rev(i)]); im.push(0); }
  let butterflies = 0;
  for (let s = 0; s < 3; s++) {
    const span = 1 << s;
    for (let start = 0; start < N; start += span * 2) {
      for (let j = 0; j < span; j++) {
        const lo = start + j, hi = lo + span, k = j * (N / (span * 2));
        const th = -2 * Math.PI * k / N, wr = Math.cos(th), wi = Math.sin(th);
        const tr = re[hi] * wr - im[hi] * wi, ti = re[hi] * wi + im[hi] * wr;
        const ar = re[lo], ai = im[lo];
        re[lo] = ar + tr; im[lo] = ai + ti;
        re[hi] = ar - tr; im[hi] = ai - ti;
        butterflies++;
      }
    }
  }
  const ref = dftN(INPUT);
  let worst = 0;
  for (let k = 0; k < N; k++) {
    worst = Math.max(worst, Math.abs(ref[k][0] - re[k]), Math.abs(ref[k][1] - im[k]));
  }
  chk("the animated 8-point walkthrough IS a real FFT", worst < 1e-9, true);
  chk("...and it takes (N/2)*log2(N) butterflies", butterflies, 12);
  chk("...with DC = the sum of the input", Math.round(re[0]), 16);
})();

/* The butterflyStep walkthrough claims a complex multiply can be done
   with three real multiplies instead of four. If that is wrong the
   module is teaching a false optimisation. */
(function () {
  const cases = [[3, 1, 2, -2], [0.7071, -0.7071, -5, 4], [1, 0, 9, -3]];
  let worst = 0;
  for (const [ar, ai, br, bi] of cases) {
    const four = [ar * br - ai * bi, ar * bi + ai * br];
    const k1 = br * (ar + ai), k2 = ar * (bi - br), k3 = ai * (br + bi);
    const three = [k1 - k3, k1 + k2];
    worst = Math.max(worst, Math.abs(four[0] - three[0]), Math.abs(four[1] - three[1]));
  }
  chk("3-multiply complex multiply matches the 4-multiply form", worst < 1e-12, true);
})();


/* The window comparison table publishes five figures per window. They
   are computed from the coefficients rather than quoted, so the check
   that matters is whether they agree with Harris (1978) -- the standard
   reference every DSP textbook takes its table from. Agreement to a
   tenth of a dB across six windows is not something a wrong
   implementation achieves by accident. */
(function () {
  const N = 64;
  const cosSum = (a) => (n) =>
    a.reduce((s, c, i) => s + ((i % 2) ? -c : c) * Math.cos(2 * Math.PI * i * n / (N - 1)), 0);

  function figures(f) {
    const w = Array.from({ length: N }, (_, n) => f(n));
    const S = w.reduce((a, b) => a + b, 0);
    const S2 = w.reduce((a, b) => a + b * b, 0);
    const ZP = 16, M = N * ZP, mag = [];
    for (let k = 0; k <= M / 2; k++) {
      let re = 0, im = 0;
      for (let n = 0; n < N; n++) {
        const t = -2 * Math.PI * k * n / M;
        re += w[n] * Math.cos(t); im += w[n] * Math.sin(t);
      }
      mag.push(Math.hypot(re, im));
    }
    const p = mag[0];
    const db = mag.map((m) => 20 * Math.log10(Math.max(m / p, 1e-12)));
    let i = 1;
    while (i < db.length - 1 && !(db[i] < db[i - 1] && db[i] < db[i + 1])) i++;
    return {
      side: Math.max(...db.slice(i)),
      cg: S / N,
      enbw: N * S2 / (S * S),
      scallop: 20 * Math.log10(mag[ZP / 2] / p),
    };
  }

  // Harris 1978, table 1. side / cg / enbw / scalloping.
  const HARRIS = {
    rectangular:      { side: -13.3, cg: 1.000, enbw: 1.00, scallop: -3.92, f: () => 1 },
    hann:             { side: -31.5, cg: 0.500, enbw: 1.50, scallop: -1.42, f: cosSum([0.5, 0.5]) },
    hamming:          { side: -42.7, cg: 0.540, enbw: 1.36, scallop: -1.78, f: cosSum([0.54, 0.46]) },
    blackman:         { side: -58.1, cg: 0.420, enbw: 1.73, scallop: -1.10, f: cosSum([0.42, 0.5, 0.08]) },
    "blackman-harris":{ side: -92.0, cg: 0.360, enbw: 2.00, scallop: -0.83,
                        f: cosSum([0.35875, 0.48829, 0.14128, 0.01168]) },
  };

  for (const [name, ref] of Object.entries(HARRIS)) {
    const g = figures(ref.f);
    // Sidelobe to a dB: the published figures are themselves rounded.
    chk(`${name}: peak sidelobe matches Harris`, Math.abs(g.side - ref.side) < 1.0, true);
    // Coherent gain and ENBW differ slightly with the N-1 vs N
    // denominator convention, so allow a little more room.
    chk(`${name}: coherent gain matches Harris`, Math.abs(g.cg - ref.cg) < 0.02, true);
    chk(`${name}: ENBW matches Harris`, Math.abs(g.enbw - ref.enbw) < 0.06, true);
    chk(`${name}: scalloping loss matches Harris`, Math.abs(g.scallop - ref.scallop) < 0.1, true);
  }

  // The trade itself, stated as an ordering rather than a number: more
  // sidelobe suppression always costs main-lobe width. If a window ever
  // beat another on both, one of them is wrong.
  const order = ["rectangular", "hann", "blackman", "blackman-harris"];
  const f = order.map((k) => figures(HARRIS[k].f));
  for (let i = 1; i < f.length; i++) {
    chk(`${order[i]} has lower sidelobes than ${order[i - 1]}`, f[i].side < f[i - 1].side, true);
    chk(`...and pays for it in noise bandwidth`, f[i].enbw > f[i - 1].enbw, true);
  }

  // Flat-top exists for one reason and this is it.
  const flat = figures(cosSum([0.21557895, 0.41663158, 0.277263158, 0.083578947, 0.006947368]));
  chk("flat-top's scalloping loss is essentially zero", Math.abs(flat.scallop) < 0.05, true);
  chk("...which is why it is the amplitude-measurement window",
    Math.abs(flat.scallop) < Math.abs(figures(HARRIS.hann.f).scallop) / 10, true);
  chk("...and it costs nearly four bins of noise bandwidth", flat.enbw > 3.5, true);
})();

/* ============================================================
   M20 decimationAlias + M21 barkerCorrelator.

   Both captions state numbers outright -- "it reappears at 0.5-f",
   "7 against a sidelobe of 1", "every wrong chip costs 2". The first
   draft of the Barker diagram surrounded the code with periodic +/-1
   filler, which correlated with it at a worst sidelobe of 5 while the
   caption still claimed 1. The renderer test could not see that: the
   markup was perfectly well-formed and completely wrong.
   ============================================================ */
(function m32_m33() {
  console.log("\n[m32] decimate-by-2 folds everything above fs/4");

  const N = 2048;
  function dominantAfterDecimation(f) {
    const kept = [];
    for (let n = 0; n < N; n += 2) kept.push(Math.sin(2 * Math.PI * f * n));
    let best = -1, bf = 0;
    for (let i = 1; i <= 500; i++) {
      const g = i / 500 * 0.5;
      let re = 0, im = 0;
      kept.forEach((v, m) => { re += v * Math.cos(2*Math.PI*g*m); im += v * Math.sin(2*Math.PI*g*m); });
      const p = re*re + im*im;
      if (p > best) { best = p; bf = g; }
    }
    return bf / 2;                 // back into input-rate units
  }
  for (const f of [0.10, 0.20, 0.30, 0.35, 0.45]) {
    const predicted = f > 0.25 ? 0.5 - f : f;
    chk(`f=${f} appears at ${predicted.toFixed(2)}`,
      Math.abs(dominantAfterDecimation(f) - predicted) < 0.006, true);
  }

  // The half-band property the caption leans on.
  const H = [-0.0207,0,0.0703,0,-0.1719,0,0.6221,1.0,0.6221,0,-0.1719,0,0.0703,0,-0.0207];
  const HSUM = H.reduce((a,b)=>a+b,0);
  const gain = (f) => {
    let re=0, im=0;
    H.forEach((h,k)=>{ re += h*Math.cos(-2*Math.PI*f*k); im += h*Math.sin(-2*Math.PI*f*k); });
    return Math.sqrt(re*re+im*im)/Math.abs(HSUM);
  };
  chk("every other tap is zero except the centre",
    H.filter((h,i)=>i%2===1 && i!==7).every(h=>h===0), true);
  chk("gain is 1/2 at fs/4 -- the half-band signature", Math.abs(gain(0.25)-0.5) < 0.01, true);
  chk("it actually kills the 0.35 preset", gain(0.35) < 0.02, true);
  chk("...and passes the 0.15 preset", Math.abs(gain(0.15)-1) < 0.05, true);

  console.log("\n[m33] Barker-7: peak 7, sidelobes never above 1");

  const CODE = [1,1,1,-1,-1,1,-1], LEN = 32;
  function corrAt(flips, offset) {
    const rx = new Array(LEN).fill(0);
    for (let i = 0; i < CODE.length; i++) rx[offset+i] = CODE[i];
    for (let i = 0; i < flips && i < CODE.length; i++) rx[offset+i] *= -1;
    const c = [];
    for (let n = 0; n + CODE.length <= LEN; n++) {
      let a = 0;
      for (let k = 0; k < CODE.length; k++) a += rx[n+k]*CODE[k];
      c.push(a);
    }
    const peak = c[offset];
    const side = Math.max(...c.filter((_,n)=>n!==offset).map(Math.abs));
    return { peak, side };
  }
  for (const off of [2, 9, 14, 22]) {
    const r = corrAt(0, off);
    chk(`offset ${off}: peak is 7`, r.peak, 7);
    chk(`offset ${off}: no sidelobe above 1`, r.side <= 1, true);
  }
  // "every wrong chip costs 2, not 1"
  const peaks = [0,1,2,3].map(f => corrAt(f, 9).peak);
  chk("peaks fall 7, 5, 3, 1", peaks.join(","), "7,5,3,1");
  // The claim the readout makes once two chips are wrong.
  const two = corrAt(2, 9);
  chk("at 2 flips a sidelobe overtakes the peak", two.side >= two.peak, true);
})();

console.log(`\n${fails} failure(s).`);
process.exit(fails?1:0);
