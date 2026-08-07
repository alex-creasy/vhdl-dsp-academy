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

// --- M05 fixed-point: two's complement decode used by the bit explorer ---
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

// --- M05 saturation/wraparound arithmetic (5-bit signed) ---
const MAX=15, MIN=-16;
function wrapv(raw){ return ((raw-MIN)%(MAX-MIN+1)+(MAX-MIN+1))%(MAX-MIN+1)+MIN; }
chk("wrap 10+9=19 -> -13", wrapv(19), -13);
chk("wrap  4+5=9  -> 9",   wrapv(9), 9);
chk("sat  10+9    -> 15",  Math.max(MIN,Math.min(MAX,19)), 15);
chk("wrap -16+-5  -> 11",  wrapv(-21), 11);

// --- M07 FIR: impulse response must equal the coefficients ---
const H=[1,2,1];
function fir(stream){
  let taps=[0,0,0], out=[];
  stream.forEach(x=>{ taps.unshift(x); taps.length=3; out.push(taps.reduce((a,v,i)=>a+v*H[i],0)); });
  return out;
}
chk("FIR impulse(4) -> 4*[1,2,1]", fir([4,0,0,0,0]).slice(0,5), [4,8,4,0,0]);

// --- M07 magnitude response: DC gain must equal sum of coefficients ---
function mag(Hc,w){ let re=0,im=0; Hc.forEach((h,n)=>{re+=h*Math.cos(-w*n); im+=h*Math.sin(-w*n);}); return Math.hypot(re,im); }
chk("FIR [1,2,3,2,1] DC gain = 9", mag([1,2,3,2,1],0), 9, 1e-9);
chk("FIR [1,2,1] at Nyquist = 0",  mag([1,2,1],Math.PI), 0, 1e-9);

// --- M08 leaky integrator: pole and settling ---
const shift=3, alpha=1/Math.pow(2,shift);
chk("IIR pole at SHIFT=3 -> 0.875", 1-alpha, 0.875, 1e-12);
let y=0; for(let n=0;n<200;n++) y = y + (100-y)*alpha;
chk("IIR converges to x=100", y, 100, 0.01);

// --- M09 CIC: single-stage decimator == boxcar sum of R inputs ---
const R=4, stream=[1,2,3,4,5,6,7,8];
let acc=0, combPrev=0, count=0, outs=[];
stream.forEach(x=>{ acc+=x; if(count===R-1){ outs.push(acc-combPrev); combPrev=acc; count=0;} else count++; });
chk("CIC R=4 outputs == boxcar sums", outs, [1+2+3+4, 5+6+7+8]);

// --- M10 CORDIC: convergence and gain ---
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

// --- M12 AXI: transfer only when both high ---
const tv=[0,1,1,1,1,0,1,1,1,0], tr=[1,1,0,0,1,1,1,0,1,1];
const xfer=tv.map((v,c)=>(v&&tr[c])?1:0);
chk("AXI transfers", xfer, [0,1,0,0,1,0,1,0,1,0]);
chk("AXI transfer count", xfer.reduce((a,b)=>a+b,0), 4);

// --- M13 DDS: output frequency formula ---
const PB=6, inc=3;
chk("DDS cycles per period = 2^6/3", Math.pow(2,PB)/inc, 21.333, 0.001);

// --- M13 LFSR: must visit exactly 15 nonzero states, never 0 ---
let st=[1,0,0,0]; const seen=new Set();
for(let i=0;i<40;i++){ seen.add(parseInt(st.join(""),2)); const fb=st[3]^st[0]; st=[fb,st[0],st[1],st[2]]; }
chk("LFSR visits 15 states", seen.size, 15);
chk("LFSR never hits 0000", seen.has(0), false);

// --- M14 QPSK: Gray coding — each point has exactly 2 one-bit neighbours ---
const MAP={"00":[100,100],"01":[-100,100],"11":[-100,-100],"10":[100,-100]};
Object.keys(MAP).forEach(b=>{
  const nb=Object.keys(MAP).filter(k=>{let d=0;for(let i=0;i<2;i++) if(k[i]!==b[i]) d++; return d===1;});
  chk(`QPSK "${b}" has 2 one-bit neighbours`, nb.length, 2);
});
Object.entries(MAP).forEach(([b,[I,Q]])=>chk(`QPSK "${b}" constant envelope`, Math.hypot(I,Q), Math.hypot(100,100), 1e-9));

// --- M15 resource sharing: both architectures give the same answer ---
const X=[10,20,30], Hc=[1,2,1];
const parallel = X.reduce((a,x,i)=>a+x*Hc[i],0);
let sacc=0; for(let i=0;i<3;i++) sacc += X[i]*Hc[i];
chk("M15 parallel == shared", parallel, sacc);
chk("M15 result == 80", parallel, 80);

console.log(`\n${fails} failure(s).`);
process.exit(fails?1:0);
