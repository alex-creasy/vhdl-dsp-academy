/* ============================================================
   dev.mjs — start the whole app with one command.

       npm run dev

   Runs the Vite dev server and the Python simulator helper together,
   in one window, and shuts both down on Ctrl+C.

   WHY BOTH
   --------
   A browser page cannot launch Vivado -- that's a deliberate security
   boundary, and it's the entire reason the Python helper exists. So the
   app genuinely needs two processes. What it doesn't need is two
   terminals and a stray browser tab, which is what it used to cost:

       window 1: npm run dev
       window 2: start_waveform.bat   (which also opened the OLD app)

   The helper is started with --no-browser here, because Vite serves the
   app we actually want and proxies /api straight through to it.

   start_waveform.bat still exists and still works on its own -- it's the
   double-clickable route for using the legacy app without Node.

   No dependency: this deliberately doesn't pull in `concurrently` for
   what is thirty lines of child_process.
   ============================================================ */

import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const IS_WIN = process.platform === "win32";

/* ---------------------------------------------------------------- python */

function findPython() {
  // Same order as start_waveform.bat. On Windows the `py` launcher is the
  // most reliable, but it must be given -3 explicitly: waveform_server.py
  // starts with a `#!/usr/bin/env python3` shebang, and `py` reads that
  // and goes looking for a command literally named python3 -- which on
  // many machines is the Microsoft Store stub that does nothing.
  const candidates = IS_WIN
    ? [["py", ["-3"]], ["python", []], ["python3", []]]
    : [["python3", []], ["python", []]];

  for (const [cmd, args] of candidates) {
    // No shell. py.exe / python.exe are real executables and libuv resolves
    // them from PATH (including PATHEXT) on its own. Using a shell here
    // would also trip Node's DEP0190 warning about unescaped arguments.
    const r = spawnSync(cmd, [...args, "--version"], { encoding: "utf8" });
    if (r.status === 0) return { cmd, args };
  }
  return null;
}

/* ------------------------------------------------------------------ run */

const children = [];
let shuttingDown = false;

function start(name, cmd, args, colour) {
  // Deliberately no `shell` option.
  //
  // With shell:true on Windows, Node concatenates the command and its
  // arguments into one unescaped string for cmd.exe. process.execPath is
  //     C:\Program Files\nodejs\node.exe
  // so cmd.exe read that as the command "C:\Program" with "Files\..." as
  // an argument, and the web half died instantly with
  //     'C:\Program' is not recognized as an internal or external command
  // (Node's DEP0190 deprecation warning is about exactly this hazard.)
  //
  // No shell is needed anyway: node.exe is an absolute path, and libuv
  // resolves py/python from PATH itself. A shell would only be required
  // for a .bat or .cmd target, which neither of these is.
  const child = spawn(cmd, args, {
    cwd: ROOT,
    stdio: ["ignore", "pipe", "pipe"],
  });

  child.on("error", (err) => {
    process.stdout.write(
      `\x1b[31m[${name}]\x1b[0m failed to start: ${err.message}\n`,
    );
    shutdown(1);
  });
  const tag = `\x1b[${colour}m[${name}]\x1b[0m `;
  const pipe = (stream, out) => {
    let buf = "";
    stream.on("data", (d) => {
      buf += d.toString();
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const l of lines) out.write(tag + l + "\n");
    });
  };
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stdout);

  child.on("exit", (code) => {
    if (shuttingDown) return;
    process.stdout.write(tag + `exited (${code})\n`);
    // If either half dies the app is broken; don't leave a zombie behind.
    shutdown(code ?? 1);
  });
  children.push(child);
  return child;
}

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const c of children) {
    try {
      c.kill();
    } catch {
      /* already gone */
    }
  }
  setTimeout(() => process.exit(code), 200);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

/* ---------------------------------------------------------------- main */

const py = findPython();
if (py) {
  start(
    "sim",
    py.cmd,
    [
      ...py.args,
      // -u is not optional here. Python buffers stdout when it isn't a
      // terminal, and here it's a pipe -- without this the helper's
      // startup banner and every "running <exercise>" line vanish into a
      // buffer that only flushes when the process ends. The [sim] half
      // would look completely dead while working perfectly.
      "-u",
      join("tools", "waveform_server.py"),
      "--no-browser",
    ],
    "36", // cyan
  );
} else {
  console.log(
    "\x1b[33m[sim]\x1b[0m  Python not found — the app will run, but RUN buttons\n" +
      "\x1b[33m[sim]\x1b[0m  will fall back to copying the commands. Install Python 3\n" +
      "\x1b[33m[sim]\x1b[0m  to get real simulation.\n",
  );
}

const viteBin = join(ROOT, "node_modules", "vite", "bin", "vite.js");
if (!existsSync(viteBin)) {
  console.error("vite not installed — run: npm install");
  process.exit(1);
}
start("web", process.execPath, [viteBin, ...process.argv.slice(2)], "35"); // magenta
