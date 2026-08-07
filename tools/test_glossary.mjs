// Glossary integrity, checked against app.js directly.
import { readFileSync } from "node:fs";
const app = readFileSync("app.js", "utf8");
const gts = readFileSync("src/content/glossary.ts", "utf8");

const terms = (s, re) => [...s.matchAll(re)].map(m => m[1]);
const a = terms(app.slice(app.indexOf("const GLOSSARY = [")), /\bterm:\s*"((?:[^"\\]|\\.)*)"/g);
const b = terms(gts, /\bterm:\s*"((?:[^"\\]|\\.)*)"/g);

let fails = 0;
const chk = (n, ok, d="") => { console.log(`${ok?"ok  ":"FAIL"} ${n}${ok?"":" "+d}`); if(!ok) fails++; };

chk("term count matches app.js", a.length === b.length, `${a.length} vs ${b.length}`);
chk("same terms, same order", JSON.stringify(a) === JSON.stringify(b));
chk("no duplicate terms", new Set(b).size === b.length);

// every module reference points at a module that exists
const mods = [...gts.matchAll(/module:\s*"(m\d\d)"/g)].map(m => m[1]);
chk("every module ref is m01-m20", mods.every(m => +m.slice(1) >= 1 && +m.slice(1) <= 20));
chk("one module ref per term", mods.length === b.length, `${mods.length} vs ${b.length}`);

// definitions carry HTML; make sure none were truncated at a tag
const defs = [...gts.matchAll(/def:\s*`([^`]*)`/gs)].map(m => m[1]);
chk("one definition per term", defs.length === b.length, `${defs.length} vs ${b.length}`);
chk("no empty definitions", defs.every(d => d.trim().length > 10));
chk("html tags balanced in definitions",
  defs.every(d => (d.match(/<code>/g)||[]).length === (d.match(/<\/code>/g)||[]).length));

console.log(`\n${fails} failure(s).`);
process.exit(fails ? 1 : 0);
