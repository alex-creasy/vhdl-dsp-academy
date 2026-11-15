/* ============================================================
   sync_syntax_seen.ts — work out where each piece of syntax is FIRST
   shown to the reader, from the course's own VHDL.

       node --experimental-strip-types tools/sync_syntax_seen.ts          (rewrite)
       node --experimental-strip-types tools/sync_syntax_seen.ts --check  (verify)

   WHY THIS IS COMPUTED
   --------------------
   Every entry in the syntax reference says "first seen in module N".
   Those were typed by hand, and they were right when they were typed.
   Then two modules were added in front of everything else, and the
   reference went on telling a reader in module 1 that `report`,
   `wait for` and `std.env.stop` would not turn up until module 6 —
   while all three sat in the testbench on their screen.

   A number that describes the code has to be derived from the code.
   Each entry carries a `detect` pattern; this walks the VHDL in module
   order and records the first module in which it matches.

   WHAT COUNTS AS "SHOWN"
   ----------------------
   examples/ and coursework/ only. A construct that first appears in a
   reference solution, a bonus file or a generated stimulus bench has
   not been put in front of the reader yet, and saying it has would
   repeat the original mistake in the other direction.

   AS COMMITTED, NOT AS EDITED
   ---------------------------
   The coursework skeletons are the files the learner edits in place.
   Reading them from disk meant the reference was computed from whatever
   half-finished answer was in the working tree: `subtype` was recorded
   as "first seen in m06" because the author's own M06 testbench answer
   used it, and on every clean checkout the check then failed. A file
   with local edits is read as committed (`git show HEAD:path`), and an
   untracked one is ignored. Without git (an unpacked release) the disk
   is all there is, and is used as-is.
   ============================================================ */

import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { allSyntax } from "../src/content/syntax.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SYNTAX_TS = join(ROOT, "src", "content", "syntax.ts");
const SHOWN = new Set(["examples", "coursework"]);

function git(args: string[]): string | null {
  try {
    return execFileSync("git", args, {
      cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return null;
  }
}

/** Files under modules/ whose disk copy is not the committed one, or null without git. */
function localState(): { edited: Set<string>; untracked: Set<string> } | null {
  const edited = git(["ls-files", "-m", "--", "modules"]);
  const untracked = git(["ls-files", "-o", "--exclude-standard", "--", "modules"]);
  if (edited === null || untracked === null) return null;
  const set = (t: string) => new Set(t.split("\n").map((l) => l.trim()).filter(Boolean));
  return { edited: set(edited), untracked: set(untracked) };
}

/** module number -> all the VHDL the reader is shown there, comments stripped. */
export function shownSource(): Map<number, string> {
  const out = new Map<number, string>();
  const mods = join(ROOT, "modules");
  const local = localState();
  for (const d of readdirSync(mods).sort()) {
    const m = /^(\d\d)-/.exec(d);
    if (!m) continue;
    let text = "";
    for (const sub of readdirSync(join(mods, d))) {
      if (!SHOWN.has(sub)) continue;
      const dir = join(mods, d, sub);
      if (!statSync(dir).isDirectory()) continue;
      for (const f of readdirSync(dir).sort()) {
        if (!f.endsWith(".vhd")) continue;
        const rel = `modules/${d}/${sub}/${f}`;
        if (local?.untracked.has(rel)) continue;
        const committed = local?.edited.has(rel) ? git(["show", `HEAD:${rel}`]) : null;
        const src = committed ?? readFileSync(join(dir, f), "utf8");
        text += src.replace(/--[^\n]*/g, "") + "\n";
      }
    }
    out.set(Number(m[1]), text);
  }
  return out;
}

/** First module whose shown VHDL matches, as "mNN", or undefined. */
export function firstSeen(detect: RegExp, src: Map<number, string>): string | undefined {
  for (const n of [...src.keys()].sort((a, b) => a - b)) {
    // A fresh RegExp each time: a /g pattern carries lastIndex between
    // calls and would start the next module's search partway through.
    if (new RegExp(detect.source, detect.flags.replace("g", "")).test(src.get(n)!)) {
      return "m" + String(n).padStart(2, "0");
    }
  }
  return undefined;
}

export function computeAll(): (string | undefined)[] {
  const src = shownSource();
  return allSyntax().map((e) => (e.detect ? firstSeen(e.detect, src) : e.seenIn));
}

function rewrite(seen: (string | undefined)[]): { text: string; changed: number } {
  const lines = readFileSync(SYNTAX_TS, "utf8").split("\n");
  const out: string[] = [];
  let entry = -1, changed = 0, inEntry = false, had: string | undefined;
  for (const line of lines) {
    if (line === "      {") { entry++; inEntry = true; had = undefined; out.push(line); continue; }
    if (inEntry) {
      const m = /^        seenIn: "(m\d\d)",$/.exec(line);
      if (m) { had = m[1]; continue; }           // dropped; re-added at the close
      if (line === "      },") {
        const want = seen[entry];
        if (want) out.push(`        seenIn: "${want}",`);
        if (want !== had) changed++;
        inEntry = false;
      }
    }
    out.push(line);
  }
  if (entry + 1 !== seen.length) {
    throw new Error(`found ${entry + 1} entry blocks in syntax.ts but ${seen.length} entries loaded`);
  }
  return { text: out.join("\n"), changed };
}

// Only when run directly, so test_syntax can import the helpers above.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const seen = computeAll();
  const { text, changed } = rewrite(seen);
  if (process.argv.includes("--check")) {
    console.log(changed ? `${changed} entr${changed === 1 ? "y is" : "ies are"} out of date — run: node --experimental-strip-types tools/sync_syntax_seen.ts`
                        : "every seenIn agrees with the code");
    process.exit(changed ? 1 : 0);
  }
  writeFileSync(SYNTAX_TS, text);
  const unseen = allSyntax().filter((e, i) => e.detect && !seen[i]).map((e) => e.token);
  console.log(`${changed} seenIn value(s) rewritten.`);
  if (unseen.length) console.log("never matched in shown code: " + unseen.join(" | "));
}
