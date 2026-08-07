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

   Kept OUT of `npm run check` until it has been run green on a real
   machine, because it was written in an environment with no npm registry
   and therefore never executed.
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
const g = globalThis as unknown as Record<string, unknown>;
g.window = dom.window;
g.document = dom.window.document;
g.navigator = dom.window.navigator;
g.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
g.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
g.addEventListener = dom.window.addEventListener.bind(dom.window);
g.removeEventListener = dom.window.removeEventListener.bind(dom.window);
// Components that self-fetch must find *something*; a rejected promise
// exercises their error path, which is the branch worth smoke-testing.
g.fetch = async () => { throw new Error("no helper in tests"); };

const { render } = await import("preact");

const Blocks = (await import("../src/components/Blocks.tsx")).default;
const AnalysisPanel = (await import("../src/components/AnalysisPanel.tsx")).default;
const SignalPlot = (await import("../src/components/SignalPlot.tsx")).default;
const Checklist = (await import("../src/components/Checklist.tsx")).default;
const Solution = (await import("../src/components/Solution.tsx")).default;
const CodeBlock = (await import("../src/components/CodeBlock.tsx")).default;

let fails = 0;
function mounts(name: string, node: ComponentChildren, expect?: RegExp) {
  const host = dom.window.document.createElement("div");
  dom.window.document.body.appendChild(host);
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

mounts("Solution",
  <Solution html="<p>Answer</p>" files={["modules/01/x.vhd"]} />, /Answer/);

mounts("CodeBlock (inline source)",
  <CodeBlock name="demo.vhd" source="entity e is end;" lang="vhdl" canEdit={false} />);

mounts("SignalPlot (empty series)",
  <SignalPlot values={[]} title="Nothing" />);
mounts("SignalPlot (constant series)",
  <SignalPlot values={[3, 3, 3]} title="Flat" />);

// Before any VCD exists: must explain itself, not render a blank frame.
mounts("AnalysisPanel (no waveform yet)",
  <AnalysisPanel
    exercise="ex2_fir_generic" clock="clk" input="x_in" output="y_out"
    inputFracBits={0} outputFracBits={0} latency={0} skew={1000} inputSkew={0}
    resetActiveLow={false} validActiveLow={false}
    model={{ fn: "fir", coefficients: [1, 2, 1] }}
  />, /RUN \+ WAVEFORM|Looking for waveform/);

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

console.log(`\n${fails} failure(s).`);
process.exit(fails ? 1 : 0);
