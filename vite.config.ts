import { defineConfig } from "vite";
import preact from "@preact/preset-vite";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

// package.json sets "type": "module", so this config is ESM and __dirname
// does not exist. Derive it instead.
const HERE = dirname(fileURLToPath(import.meta.url));

// The legacy app has been retired; this is now the only app, served from
// index.html at the root.
//
// Root is the repo root, not a subfolder, so that /modules/**/*.vhd,
// /styles.css and /visuals.js all resolve by their real paths. That's what
// lets the VHDL listings be read from the single copy on disk instead of
// being duplicated into the content (see src/lib/vhdl.ts).
export default defineConfig({
  plugins: [preact()],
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
