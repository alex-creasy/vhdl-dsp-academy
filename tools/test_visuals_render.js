// ============================================================
// test_visuals_render.js — headless smoke test for visuals.js
//
// Runs every registered renderer against a minimal DOM shim and checks
// the markup it produces: non-empty, no stray "undefined"/"NaN" leaking
// into user-facing text, and balanced <svg>/<div> tags. Catches the
// silent-breakage class of bug that a browser would render as a blank
// or mangled box without any console error.
//
// Usage:  node tools/test_visuals_render.js
// ============================================================

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

// Minimal DOM shim — enough to exercise every renderer's code path headlessly.
class El {
  constructor(tag){ this.tagName=tag; this.children=[]; this._html=""; this.dataset={}; this.classList={
    _s:new Set(), add(...c){c.forEach(x=>this._s.add(x));}, remove(...c){c.forEach(x=>this._s.delete(x));},
    toggle(c,f){ if(f===undefined) this._s.has(c)?this._s.delete(c):this._s.add(c); else f?this._s.add(c):this._s.delete(c); },
    contains(c){return this._s.has(c);} };
    this.style={}; }
  set innerHTML(v){ this._html=String(v); }
  get innerHTML(){ return this._html; }
  set textContent(v){ this._text=String(v); }
  get textContent(){ return this._text||""; }
  appendChild(c){ this.children.push(c); return c; }
  querySelectorAll(){ return []; }
  querySelector(){ return null; }
  addEventListener(){}
  setAttribute(k,v){ this[k]=v; }
}
global.document = {
  createElement: t => new El(t),
  querySelectorAll: () => [],
  getElementById: () => null,
};
global.requestAnimationFrame = () => 0;
global.cancelAnimationFrame = () => {};

// ESM (package.json has "type": "module") — no require, no __dirname.
const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'visuals.js'), 'utf8');
const VIZ_RENDERERS = eval(src + "; VIZ_RENDERERS");

const kinds = Object.keys(VIZ_RENDERERS);
let fails = 0, checked = 0;
for (const k of kinds) {
  const root = new El('div');
  try {
    const cleanup = VIZ_RENDERERS[k](root, {});
    // gather all html produced anywhere in the tree
    let html = root._html || "";
    root.children.forEach(c => { html += c._html || ""; });
    checked++;
    const bad = [];
    if (!html || html.length < 40) bad.push("produced little/no HTML");
    if (/undefined/.test(html)) bad.push("contains 'undefined'");
    if (/NaN/.test(html)) bad.push("contains 'NaN'");
    // svg tag balance
    const so = (html.match(/<svg/g)||[]).length, sc = (html.match(/<\/svg>/g)||[]).length;
    if (so !== sc) bad.push(`svg tags unbalanced (${so} open, ${sc} close)`);
    const dopen = (html.match(/<div/g)||[]).length, dclose = (html.match(/<\/div>/g)||[]).length;
    if (dopen !== dclose) bad.push(`div unbalanced (${dopen}/${dclose})`);
    // A visual that renders nothing but a "click me" prompt technically
    // passes every check above while showing the reader an empty box.
    // Require an actual diagram on arrival: either an <svg>, or enough
    // markup that it's clearly drawing something.
    if (so === 0 && html.length < 400) {
      bad.push(`renders no <svg> and only ${html.length} chars — probably an ` +
               `empty "press a button to start" state; give it a sensible initial view`);
    }
    if (bad.length) { console.log(`FAIL ${k}: ${bad.join("; ")}`); fails++; }
    else console.log(`ok   ${k}  (${html.length} chars${so ? `, ${so} svg` : ""})`);
    if (typeof cleanup === 'function') cleanup();
  } catch(e) {
    console.log(`ERROR ${k}: ${e.message}`);
    fails++;
  }
}
console.log(`\n${checked}/${kinds.length} renderers executed, ${fails} problem(s).`);
process.exit(fails ? 1 : 0);
