/* ============================================================
   vhdl.ts — one copy of every VHDL file, read from disk.

   This is the fix for the drift problem. In the v1 app, a code listing
   was a template literal pasted into app.js, while the RUN button
   compiled the .vhd file on disk. Nothing kept the two in step, and an
   audit found 7 of the 10 listings that had an on-disk counterpart had
   already diverged — the disk copies had picked up better comments that
   the app never showed. Cosmetic that time. Not guaranteed to stay that
   way, and "the listing on screen isn't what just compiled" is a
   correctness failure in a teaching tool.

   Vite inlines every .vhd file under modules/ at build time, so there is
   exactly one source of truth (the file) and no runtime fetch.

   (Note for future edits: don't write the glob pattern itself inside a
   block comment. The "star star slash" sequence closes the comment early,
   which is exactly how this file failed to parse the first time.)
   ============================================================ */

// The try/catch is what makes this module importable outside Vite.
//
// import.meta.glob is a Vite compile-time transform, not a real function:
// Vite replaces the whole call expression with an object literal, so in
// the built app the try always succeeds and costs nothing. Under plain
// Node -- a test harness, a script -- `import.meta.glob` is simply
// undefined and calling it throws, which took down the render smoke test
// before it could mount a single component.
//
// Written as a bare `try` around the literal call on purpose. Feature-
// detecting it first (`typeof import.meta.glob === "function" ? ... : {}`)
// looks tidier and is wrong: after Vite's substitution the property
// still doesn't exist, so the check would be false in the browser too and
// every code listing would silently come back empty.
let RAW: Record<string, string> = {};
try {
  RAW = import.meta.glob("/modules/**/*.vhd", {
    query: "?raw",
    import: "default",
    eager: true,
  }) as Record<string, string>;
} catch {
  // No bundler. Callers get MissingVhdlError, which says what's absent.
  RAW = {};
}

/** Keys are repo-relative with no leading slash: modules/03-.../ex1.vhd */
const SOURCES: Record<string, string> = Object.fromEntries(
  Object.entries(RAW).map(([k, v]) => [k.replace(/^\//, ""), v]),
);

export class MissingVhdlError extends Error {
  constructor(path: string) {
    super(
      `No VHDL file at "${path}". Content references a file that isn't on disk — ` +
        `either fix the path or add the file. Known files:\n  ` +
        Object.keys(SOURCES).slice(0, 8).join("\n  ") +
        (Object.keys(SOURCES).length > 8 ? `\n  ...and ${Object.keys(SOURCES).length - 8} more` : ""),
    );
    this.name = "MissingVhdlError";
  }
}

/** Source text for a repo-relative .vhd path. Throws if absent. */
export function vhdlSource(path: string): string {
  const src = SOURCES[path];
  if (src === undefined) throw new MissingVhdlError(path);
  return src.replace(/\r\n/g, "\n").replace(/\s+$/, "");
}

export function hasVhdl(path: string): boolean {
  return path in SOURCES;
}

export function allVhdlPaths(): string[] {
  return Object.keys(SOURCES).sort();
}

/** Last path segment, for labelling a listing. */
export function baseName(path: string): string {
  return path.split("/").pop() ?? path;
}
