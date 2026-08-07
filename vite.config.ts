import { defineConfig } from "vite";
import preact from "@preact/preset-vite";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

// package.json sets "type": "module", so this config is ESM and __dirname
// does not exist. Derive it instead.
const HERE = dirname(fileURLToPath(import.meta.url));

// The new app deliberately lives alongside the old one rather than replacing
// it. Entry point is app.html (the legacy app keeps index.html) so both can
// run during the migration, and the old one stays the fallback until the new
// one is demonstrably ahead.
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
    open: "/app.html",
    // The Python helper owns simulation. Proxying keeps the browser on one
    // origin so there's no CORS setup and no second URL to remember.
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8756",
        changeOrigin: false,
      },
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: resolve(HERE, "app.html"),
    },
  },
});
