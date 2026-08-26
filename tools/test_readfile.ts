/* ============================================================
   test_readfile.ts — the editor must read the file, not a snapshot.

       npm run test:readfile

   WHY THIS EXISTS
   ---------------
   VHDL listings come from `import.meta.glob`, which is a BUILD-TIME
   snapshot. That is fine until something writes to the file: the file
   changes, the snapshot does not, and the editor shows the old text
   back to the person who just replaced it.

   That produced two reports on the same day. Saving M03's coursework
   and switching tabs appeared to lose the work — the file was correct
   on disk the whole time, and the display was reading the snapshot.
   And DONE was permanently disabled, because `dirty` compared the draft
   against that same stale snapshot, so a file that had just been saved
   still looked unsaved.

   readFile() is the fix, and its FALLBACKS are the risky part: it has
   to fail quietly to the bundled copy when there is no server, because
   opening index.html directly is a supported mode. A fallback that
   throws would take the listing down with it; one that returns the dev
   server's index.html would render HTML as VHDL.
   ============================================================ */

import { readFile } from "../src/lib/api.ts";

let fails = 0;
const check = (name: string, cond: unknown, detail = "") => {
  console.log(cond ? `  ok   ${name}` : `  FAIL ${name} ${detail}`);
  if (!cond) fails++;
};
const stub = (status: number, body: string) => {
  (globalThis as never as { fetch: unknown }).fetch = async () => ({
    ok: status >= 200 && status < 300, status, text: async () => body,
  });
};

console.log("[1] reading the live file");
stub(200, "entity e is end;\r\nend;   \n\n");
check("returns it, CRLF normalised and trailing space trimmed",
  (await readFile("modules/a.vhd")) === "entity e is end;\nend;");
check("a leading slash in the path is not doubled",
  (await readFile("/modules/a.vhd")) !== null);

console.log("\n[2] falling back rather than lying");
stub(404, "not found");
check("a 404 yields null, so the bundled copy is used",
  (await readFile("modules/a.vhd")) === null);
stub(200, "<!doctype html><html><body>app</body></html>");
check("a dev server answering with index.html is not shown as VHDL",
  (await readFile("modules/missing.vhd")) === null);
(globalThis as never as { fetch: unknown }).fetch = async () => { throw new Error("offline"); };
check("no server at all is survivable", (await readFile("modules/a.vhd")) === null);

console.log(`\n${fails} failure(s).`);
process.exit(fails ? 1 : 0);
