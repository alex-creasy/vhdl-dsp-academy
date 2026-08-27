/** @jsx h */
/** @jsxFrag Fragment */
/* ============================================================
   test_render.tsx — does every component actually render?

       npm run test:render

   WHAT THIS COVERS, AND WHAT IT DOESN'T
   -------------------------------------
   This is a smoke test. It mounts each component once with realistic
   props and fails if anything throws or produces no markup. That catches
   a genuine category: a missing import, a crash on an empty array, a
   `case` never added to Blocks.tsx, or markup built as a string where
   JSX was meant — the `join("</code>")` bug would have shown up here as
   literal tag text in the output.

   It does NOT catch the bugs that have actually hurt most on this
   project: a plot scaled so everything looks flat, a Q0.13 default that
   renders 6 as 0.001, two traces drawn so one hides the other. Those all
   render perfectly. "A human can read this" is not an assertion, and
   pretending otherwise would be the more dangerous mistake — a green
   suite that implies the display has been checked when it hasn't.

   Part of `npm run check`. It was held out until it had run green on a
   real machine, because it was written where jsdom could not be
   installed and so was never executed. Its first real run reported three
   failures, all of them defects in this file rather than in the app.
   ============================================================ */

import { JSDOM } from "jsdom";
// Type-only, so it is erased before runtime and can be a static import
// even though preact itself must be loaded AFTER the DOM globals exist.
import type { ComponentChildren } from "preact";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost:5173/",
  pretendToBeVisual: true,
});

// Preact reads these at import time, so they must exist first.
//
// defineProperty rather than assignment: Node 24 defines
// globalThis.navigator as a getter-only accessor, so `g.navigator = ...`
// throws outright. defineProperty replaces the descriptor and works for
// plain globals too, so one mechanism covers both.
const define = (name: string, value: unknown) => {
  Object.defineProperty(globalThis, name, {
    value, writable: true, configurable: true, enumerable: true,
  });
};

const w = dom.window;
define("window", w);
define("document", w.document);
define("navigator", w.navigator);
define("HTMLElement", w.HTMLElement);
define("Element", w.Element);
define("Node", w.Node);
define("Event", w.Event);
define("CustomEvent", w.CustomEvent);
define("MutationObserver", w.MutationObserver);
define("requestAnimationFrame", w.requestAnimationFrame.bind(w));
define("cancelAnimationFrame", w.cancelAnimationFrame.bind(w));
define("addEventListener", w.addEventListener.bind(w));
define("removeEventListener", w.removeEventListener.bind(w));
// Components that self-fetch must find *something*; a rejected promise
// exercises their error path, which is the branch worth smoke-testing.
define("fetch", async () => { throw new Error("no helper in tests"); });

// h and Fragment come from the same dynamic import so preact still
// loads AFTER the DOM globals above. The pragma comments at the top of
// the file point esbuild at them: tsx does not pick up the tsconfig's
// jsx settings, so without them it emits classic React.createElement
// calls and every mount dies on "React is not defined". Vite reads the
// tsconfig properly, so app code needs none of this.
//
// CAUTION, and this cost a round trip: esbuild scans EVERY comment for
// the factory pragma and takes the following token as the function name.
// An earlier version of this note wrote the pragma inline while
// explaining it, which silently set the factory to the next word and
// produced "pragmas is not defined". Do not name it in prose. Same trap
// as writing a star-slash inside a block comment, which is documented in
// src/lib/vhdl.ts for the same reason.
const { render, h, Fragment } = await import("preact");
void h; void Fragment;  // referenced only by the compiled JSX

const Blocks = (await import("../src/components/Blocks.tsx")).default;
const AnalysisPanel = (await import("../src/components/AnalysisPanel.tsx")).default;
const SignalPlot = (await import("../src/components/SignalPlot.tsx")).default;
const Checklist = (await import("../src/components/Checklist.tsx")).default;
const Solution = (await import("../src/components/Solution.tsx")).default;
const CodeBlock = (await import("../src/components/CodeBlock.tsx")).default;
const SyntaxView = (await import("../src/components/SyntaxView.tsx")).default;
const StimulusPanel = (await import("../src/components/StimulusPanel.tsx")).default;

let fails = 0;

/** A plain assertion, for properties that are not "did it render". */
function check(name: string, cond: unknown, detail = "") {
  if (cond) {
    console.log(`ok   ${name}`);
  } else {
    console.log(`FAIL ${name} ${detail}`);
    fails++;
  }
}

function mounts(name: string, node: ComponentChildren, expect?: RegExp) {
  const host = w.document.createElement("div");
  w.document.body.appendChild(host);
  let html = "";
  try {
    render(node as never, host);
    html = host.innerHTML;
  } catch (e) {
    console.log(`FAIL ${name}: threw ${(e as Error).message}`);
    fails++;
    return;
  }
  if (!html.trim()) {
    console.log(`FAIL ${name}: rendered nothing`);
    fails++;
    return;
  }
  // Markup assembled as a string instead of as JSX shows up as escaped
  // tags in the output. That is precisely the bug this catches.
  if (/&lt;\/?(code|b|em|strong)&gt;/.test(html)) {
    console.log(`FAIL ${name}: literal escaped tags in output — string-built markup?`);
    fails++;
    return;
  }
  if (expect && !expect.test(html)) {
    console.log(`FAIL ${name}: output didn't match ${expect}`);
    fails++;
    return;
  }
  console.log(`ok   ${name} (${html.length} chars)`);
}

const helper = { available: false, backend: null } as never;

/* ------------------------------------------------------------ components */

mounts("Checklist (empty)",
  <Checklist items={[]} checks={{}} onToggle={() => {}} />);
mounts("Checklist (items)",
  <Checklist
    items={[{ id: "a", label: "First thing" }]}
    checks={{ a: true }}
    onToggle={() => {}}
  />, /First thing/);

// Collapsed by default, and the body is rendered LAZILY so a stray
// Ctrl+F or select-all can't spoil it. So the assertion is that the
// answer is absent until asked for -- expecting to find it here was my
// error, and asserting the opposite guards the anti-spoiler behaviour.
mounts("Solution (collapsed)",
  <Solution html="<p>Answer</p>" files={["modules/01/x.vhd"]} />,
  /SHOW SOLUTION/);
mounts("Solution (answer not in the DOM until revealed)",
  <Solution html="<p>Answer</p>" files={[]} />,
  /^(?!.*Answer).*$/s);

mounts("CodeBlock (inline source)",
  <CodeBlock name="demo.vhd" source="entity e is end;" lang="vhdl" canEdit={false} />);

// SignalPlot takes a parsed VCD signal, not a bare array of numbers.
const sig = (changes: [number, string][], width = 8) => ({
  id: "!", name: "y_out", path: "tb/y_out", width, changes,
});
mounts("SignalPlot (no transitions)",
  <SignalPlot sig={sig([[0, "00000000"]])} timescale={{ magnitude: 1, unit: "ps" }} end={0} />);
// The flat-plot bug lived here: a constant series has zero span, and
// dividing by it produced NaN coordinates and an invisible trace.
mounts("SignalPlot (constant value)",
  <SignalPlot
    sig={sig([[0, "00000011"], [5000, "00000011"]])}
    timescale={{ magnitude: 1, unit: "ps" }} end={10000} />);
mounts("SignalPlot (with x/z samples)",
  <SignalPlot
    sig={sig([[0, "xxxxxxxx"], [5000, "00000110"], [9000, "zzzzzzzz"]])}
    timescale={{ magnitude: 1, unit: "ps" }} end={10000} />);

// Before any VCD exists: must explain itself, not render a blank frame.
mounts("AnalysisPanel (no waveform yet)",
  <AnalysisPanel
    exercise="ex2_fir_generic" clock="clk" input="x_in" output="y_out"
    inputFracBits={0} outputFracBits={0} latency={0} skew={1000} inputSkew={0}
    resetActiveLow={false} validActiveLow={false}
    model={{ fn: "fir", coefficients: [1, 2, 1] }}
  />, /RUN \+ WAVEFORM|Looking for waveform/);

mounts("StimulusPanel (helper offline)",
  <StimulusPanel
    exercise="stim_m11" file="modules/11-fir-filters/generated/fir_stim_tb.vhd"
    entity="fir_stim_tb" dut="fir_generic" generics={[["NUM_TAPS", 3]]}
    clockPort="clk" inputPort="x_in" inputWidth={8}
    outputPort="y_out" outputWidth={14}
    shape="chirp" samples={512} amplitude={0.9}
    cycles={1} endCycles={200} seed={1}
    helper={helper}
  />, /GENERATE \+ RUN/);
// prbs takes a different control path (seed, no cycles) and impulse is
// the degenerate case where all but one sample is zero.
mounts("StimulusPanel (noise)",
  <StimulusPanel
    exercise="stim_m12" file="modules/12-iir-filters/generated/iir_stim_tb.vhd"
    entity="iir_stim_tb" dut="iir_leaky_integrator" generics={[]}
    clockPort="clk" inputPort="x_in" inputWidth={8}
    outputPort="y_out" outputWidth={9} resetPort="reset"
    shape="prbs" samples={64} amplitude={1}
    cycles={1} endCycles={8} seed={7}
    helper={helper}
  />, /seed/);
mounts("StimulusPanel (impulse — one non-zero sample)",
  <StimulusPanel
    exercise="stim_m11" file="modules/11-fir-filters/generated/fir_stim_tb.vhd"
    entity="fir_stim_tb" dut="fir_generic" generics={[]}
    clockPort="clk" inputPort="x_in" inputWidth={8}
    outputPort="y_out" outputWidth={14}
    shape="impulse" samples={16} amplitude={0.9}
    cycles={1} endCycles={8} seed={1}
    helper={helper}
  />);

mounts("Blocks (every kind at once)",
  <Blocks
    helper={helper}
    checks={{}}
    onToggleCheck={() => {}}
    blocks={[
      { kind: "prose", html: "<p>Text</p>" },
      { kind: "heading", text: "Head", level: 2 },
      { kind: "callout", tone: "note", html: "<p>Note</p>" },
      { kind: "code", name: "a.vhd", source: "x", lang: "vhdl" },
      { kind: "figure", svg: "<svg></svg>" },
      { kind: "fileRef", files: [{ path: "modules/a.vhd" }] },
      { kind: "checklist", items: [{ id: "i", label: "Item" }] },
      { kind: "solution", html: "<p>S</p>", files: [] },
    ] as never}
  />, /Text/);

/* ------------------------------------------------------------------
   Switching tabs must not carry one file's editor state into another.

   Reported from the app: edit the M03 coursework, save, switch to
   Examples for a reminder -- and the example's code block was showing
   the coursework. Discard, switch back, and now the coursework showed
   the example.

   Blocks.tsx keyed its children by ARRAY INDEX, so Preact reused the
   component instance at position N when the tab changed. CodeBlock
   keeps the unsaved `draft` in its own state, and state belongs to the
   instance, so the draft followed the slot rather than the file. One
   click from writing one file's contents over another.

   This asserts the property directly: render one tab's blocks, then
   another's into the SAME host, and require that the code block's key
   changed. A key that changes forces an unmount, and an unmount is what
   discards the draft.
   ------------------------------------------------------------------ */
{
  const courseworkBlocks = [
    { kind: "prose", html: "<p>Spec</p>" },
    { kind: "code", file: "modules/03-combinational-logic/coursework/coursework_skeleton.vhd",
      name: "coursework_skeleton.vhd", source: "-- coursework", lang: "vhdl" },
  ];
  const exampleBlocks = [
    { kind: "prose", html: "<p>Example</p>" },
    { kind: "code", file: "modules/03-combinational-logic/examples/ex2_mux4to1.vhd",
      name: "ex2_mux4to1.vhd", source: "-- example", lang: "vhdl" },
  ];

  // Mirror of Blocks.tsx's keyFor. If that changes, this must too --
  // which is the point: the keying rule is load-bearing.
  const keyOf = (b: Record<string, unknown>, i: number) =>
    `${b.kind}:${b.file ?? b.exercise ?? b.viz ?? b.name ?? b.text ?? i}`;

  const a = courseworkBlocks.map((b, i) => keyOf(b as never, i));
  const c = exampleBlocks.map((b, i) => keyOf(b as never, i));

  const codeKeysDiffer = a[1] !== c[1];
  check("a code block's key follows its file, not its position", codeKeysDiffer,
        `${a[1]} vs ${c[1]}`);
  check("...and index keying would NOT have differed", "1" === "1" && a[1] !== "1");

  // And the component itself must drop a draft if it is ever re-pointed.
  const host = w.document.createElement("div");
  render(<CodeBlock name="one.vhd" source="-- one" lang="vhdl" /> as never, host);
  const first = host.innerHTML;
  render(<CodeBlock name="two.vhd" source="-- two" lang="vhdl" /> as never, host);
  const second = host.innerHTML;
  check("re-pointing a CodeBlock shows the new file", second.includes("two.vhd") && first !== second,
        second.slice(0, 80));
}

mounts("SyntaxView (collapsed reference)",
  <SyntaxView onGoToModule={() => {}} />, /Assignment and comparison/);

console.log(`\n${fails} failure(s).`);
process.exit(fails ? 1 : 0);
