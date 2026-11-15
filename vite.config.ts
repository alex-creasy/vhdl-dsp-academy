import { defineConfig, type Plugin } from "vite";
import preact from "@preact/preset-vite";
import { resolve, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

// package.json sets "type": "module", so this config is ESM and __dirname
// does not exist. Derive it instead.
const HERE = dirname(fileURLToPath(import.meta.url));

/*
 * A release bundles the VHDL AS COMMITTED.
 *
 * src/lib/vhdl.ts inlines every modules/**.vhd into the JS at build time.
 * The author learns from this same folder, so the coursework skeletons on
 * disk are part-finished answers. make_release.py already ships the .vhd
 * FILES from git for exactly that reason -- but the bundle beside them was
 * built from the working tree, so every code listing in a release showed
 * the author's half-done homework while the file next to it was the blank
 * exercise. With WAVEFORM_RELEASE=1 an edited file is read from HEAD and
 * an untracked one bundles as empty. Ordinary builds and `npm run dev`
 * are unchanged: they show what is on disk, which is what the learner
 * is working on.
 */
function committedVhdl(): Plugin {
  let edited = new Set<string>();
  let untracked = new Set<string>();
  const git = (args: string[]) =>
    execFileSync("git", args, { cwd: HERE, encoding: "utf8", maxBuffer: 64 << 20 });
  const lines = (t: string) => new Set(t.split("\n").map((l) => l.trim()).filter(Boolean));
  return {
    name: "waveform-committed-vhdl",
    apply: "build",
    enforce: "pre",
    buildStart() {
      edited = lines(git(["ls-files", "-m", "--", "modules"]));
      untracked = lines(git(["ls-files", "-o", "--exclude-standard", "--", "modules"]));
      if (edited.size) {
        this.info(`release: ${edited.size} locally edited .vhd file(s) bundled as committed`);
      }
    },
    load(id) {
      const [file, query] = id.split("?");
      if (query !== "raw" || !file || !file.endsWith(".vhd")) return null;
      const rel = relative(HERE, file).replace(/\\/g, "/");
      if (untracked.has(rel)) return "export default \"\";";
      if (!edited.has(rel)) return null;
      return `export default ${JSON.stringify(git(["show", `HEAD:${rel}`]))};`;
    },
  };
}

// The legacy app has been retired; this is now the only app, served from
// index.html at the root.
//
// Root is the repo root, not a subfolder, so that /modules/**/*.vhd,
// /styles.css and /visuals.js all resolve by their real paths. That's what
// lets the VHDL listings be read from the single copy on disk instead of
// being duplicated into the content (see src/lib/vhdl.ts).
export default defineConfig({
  plugins: [preact(), ...(process.env.WAVEFORM_RELEASE === "1" ? [committedVhdl()] : [])],
  root: HERE,
  publicDir: false,
  resolve: {
    alias: { "~": resolve(HERE, "src") },
  },
  server: {
    port: 5173,
    open: "/",
    // The Python helper owns simulation. Proxying keeps the browser on one
    // origin so there's no CORS setup and no second URL to remember.
    proxy: {
      // Waveform files. WORK_DIR is allowed to sit outside the repo --
      // it should, if the repo is inside OneDrive -- so Vite cannot
      // serve these off disk and the helper has to.
      "/sim": {
        target: "http://127.0.0.1:8756",
        changeOrigin: false,
      },
      "/api": {
        target: "http://127.0.0.1:8756",
        changeOrigin: false,
        // Running without the helper is a supported, normal state -- the
        // app probes /api/ping on load and falls back to copy-the-commands
        // mode when nothing answers. Vite logs the resulting ECONNREFUSED
        // as an error, which looks like a fault and isn't, so swallow that
        // one case and let anything else through.
        configure(proxy) {
          proxy.on("error", (err, _req, res) => {
            const refused = (err as NodeJS.ErrnoException).code === "ECONNREFUSED";
            if (!refused) console.error("[api proxy]", err.message);
            if (res && "writeHead" in res && !res.headersSent) {
              res.writeHead(503, { "Content-Type": "application/json" });
              res.end('{"error":"helper not running"}');
            }
          });
        },
      },
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: resolve(HERE, "index.html"),
    },
  },
});
