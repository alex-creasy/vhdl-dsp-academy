#!/usr/bin/env python3
"""
waveform_server.py — the local helper that gives the app real RUN buttons.

WHAT IT DOES
------------
A browser page opened via file:// cannot launch a program — that's a
deliberate security boundary, and it's why the app otherwise can only offer
"copy these commands". This tiny server closes that gap: it serves the app
over http://127.0.0.1 and exposes one endpoint that runs a named exercise
through Vivado's simulator, returning the transcript. The page can then show
a genuine "RUN SIMULATION" button with PASS/FAIL output inline.

Normally you don't run this by hand — double-click start_waveform.bat.

    python tools/waveform_server.py [--port 8756] [--no-browser]

SECURITY MODEL (worth reading before you extend this)
-----------------------------------------------------
This process can execute programs, and it's reachable by any page your
browser has open. So:

  * It binds to 127.0.0.1 only, never 0.0.0.0 — nothing outside this machine
    can reach it.
  * /api/run accepts an exercise KEY ONLY, checked against exercises.json.
    It never accepts a command, a file path, or a top-level entity name from
    the page. A compromised or malicious page can at worst run one of your
    own testbenches, which is harmless.
  * Static file serving is confined to this folder and refuses path traversal.
  * Simulator work products land in a scratch dir (.sim_work/), never mixed
    into your source tree.

If you ever change /api/run to take paths or commands from the request, you
turn this into a remote code execution hole for any tab in your browser.
Don't.

FINDING VIVADO
--------------
Order of preference:
  1. --vivado-settings "C:\\Xilinx\\Vivado\\2025.1\\settings64.bat"
  2. WAVEFORM_VIVADO_SETTINGS environment variable
  3. waveform_config.json in the app folder: {"vivado_settings": "..."}
  4. Auto-scan of the usual Xilinx install locations (newest version wins)
  5. xvhdl already on PATH (i.e. you started this from a Vivado shell)
"""

import argparse
import glob
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXERCISES_PATH = os.path.join(ROOT, "exercises.json")
CONFIG_PATH = os.path.join(ROOT, "waveform_config.json")
WORK_DIR = os.path.join(ROOT, ".sim_work")

IS_WINDOWS = os.name == "nt"
SIM_TIMEOUT_SEC = 180


# ----------------------------------------------------------------------------
# Locating Vivado
# ----------------------------------------------------------------------------

def find_vivado_settings(explicit=None):
    """Return a path to settings64.bat, or None if we should just try PATH."""
    if explicit:
        return explicit if os.path.exists(explicit) else None

    env = os.environ.get("WAVEFORM_VIVADO_SETTINGS")
    if env and os.path.exists(env):
        return env

    if os.path.exists(CONFIG_PATH):
        try:
            cfg = json.load(open(CONFIG_PATH, encoding="utf-8"))
            p = cfg.get("vivado_settings")
            if p and os.path.exists(p):
                return p
        except Exception:
            pass

    if IS_WINDOWS:
        patterns = [
            r"C:\Xilinx\Vivado\*\settings64.bat",
            r"D:\Xilinx\Vivado\*\settings64.bat",
            r"C:\Program Files\Xilinx\Vivado\*\settings64.bat",
            r"C:\Xilinx\*\Vivado\*\settings64.bat",
        ]
    else:
        patterns = [
            "/opt/Xilinx/Vivado/*/settings64.sh",
            "/tools/Xilinx/Vivado/*/settings64.sh",
            os.path.expanduser("~/Xilinx/Vivado/*/settings64.sh"),
        ]
    hits = []
    for pat in patterns:
        hits.extend(glob.glob(pat))
    if hits:
        # newest version number last
        hits.sort()
        return hits[-1]
    return None


def vivado_available_on_path():
    return shutil.which("xvhdl") is not None


# ----------------------------------------------------------------------------
# Running a simulation
# ----------------------------------------------------------------------------

def build_sim_script(entry, settings, gui=False, wave_tcl=None):
    """Build the shell script that compiles + elaborates + runs one exercise.

    wave_tcl, when given (GUI mode only), is a path to a small Tcl script
    that adds every signal to the wave window BEFORE running. Without this,
    xsim's own default GUI startup runs the simulation to completion first
    and only adds signals afterwards -- since xsim only logs data for
    signals that were already in a wave config while time was advancing,
    that leaves the wave window populated but blank. Sourcing our own
    add-then-run script up front fixes that on the very first run.
    """
    files = " ".join('"%s"' % os.path.join(ROOT, f) for f in entry["files"])
    top = entry["top"]
    snap = entry["snapshot"]
    run_flag = "-gui" if gui else "-runall"

    # Forward slashes, always. xsim takes the -t path and interpolates it
    # into a Tcl `source {...}` command, and Tcl eats backslashes as escape
    # sequences even inside braces-by-the-time-it-gets-there. A Windows path
    # like
    #     C:\Users\User\OneDrive\Documents\vhdl-dsp-academy\.sim_work\tmp.tcl
    # arrives at the simulator as
    #     C:UsersUserOneDriveDocumentshdl-dsp-academy.sim_work<TAB>mp.tcl
    # -- \t became a tab, \v ate the "v" of vhdl, \U started a unicode
    # escape. Tcl accepts forward slashes on Windows perfectly well, so
    # sidestep the whole escaping problem rather than trying to quote it.
    tcl_flag = ' -t "%s"' % wave_tcl.replace("\\", "/") if wave_tcl else ""

    if IS_WINDOWS:
        lines = ["@echo off"]
        if settings:
            lines.append('call "%s"' % settings)
        lines += [
            # xvhdl/xelab/xsim are themselves .bat wrappers on Windows.
            # Without "call", invoking one from inside this script hands
            # control to it permanently -- once it exits, this script just
            # ends right there, never reaching the next line. "call" is
            # what returns control so the following steps actually run.
            'call xvhdl --2008 %s' % files,
            "if errorlevel 1 exit /b 1",
            'call xelab --debug typical %s -s %s' % (top, snap),
            "if errorlevel 1 exit /b 1",
            'call xsim %s %s%s' % (snap, run_flag, tcl_flag),
        ]
        return "\r\n".join(lines) + "\r\n", ".bat"

    lines = ["#!/bin/sh", "set -e"]
    if settings:
        lines.append('. "%s"' % settings)
    lines += [
        "xvhdl --2008 %s" % files,
        "xelab --debug typical %s -s %s" % (top, snap),
        "xsim %s %s%s" % (snap, run_flag, tcl_flag),
    ]
    return "\n".join(lines) + "\n", ".sh"


PASS_RE = re.compile(r"\bPASS\b")
FAIL_RE = re.compile(r"\bFAIL\b|\bERROR\b|Fatal|\bError\b")
ALLPASS_RE = re.compile(r"ALL TESTS PASSED")


def summarise(transcript, returncode):
    """Turn a raw xsim transcript into a headline verdict."""
    passes = len(PASS_RE.findall(transcript))
    fails = len(FAIL_RE.findall(transcript))
    if ALLPASS_RE.search(transcript) and fails == 0:
        return {"verdict": "pass", "passes": passes, "fails": 0}
    if fails > 0:
        return {"verdict": "fail", "passes": passes, "fails": fails}
    if returncode != 0:
        return {"verdict": "error", "passes": passes, "fails": fails}
    if passes > 0:
        return {"verdict": "pass", "passes": passes, "fails": 0}
    return {"verdict": "unknown", "passes": passes, "fails": fails}


def run_exercise(entry, settings, gui=False):
    os.makedirs(WORK_DIR, exist_ok=True)

    # GUI mode: pre-populate the wave window before the sim runs (see the
    # docstring on build_sim_script for why this matters).
    wave_tcl_path = None
    if gui:
        wfd, wave_tcl_path = tempfile.mkstemp(suffix=".tcl", dir=WORK_DIR)
        with os.fdopen(wfd, "w") as wfh:
            wfh.write(
                "# Auto-generated by waveform_server.py.\n"
                "# Add every signal to the wave window first, THEN run --\n"
                "# xsim only logs waveform data for signals that were already\n"
                "# in a wave config while sim time was advancing. Adding them\n"
                "# after the run leaves the wave window populated but blank.\n"
                "add_wave -recursive /\n"
                "run all\n"
            )

    script, ext = build_sim_script(entry, settings, gui=gui, wave_tcl=wave_tcl_path)

    fd, path = tempfile.mkstemp(suffix=ext, dir=WORK_DIR)
    with os.fdopen(fd, "w", newline="") as fh:
        fh.write(script)
    if not IS_WINDOWS:
        os.chmod(path, 0o755)

    cmd = [path] if IS_WINDOWS else ["/bin/sh", path]
    started = time.time()
    try:
        proc = subprocess.run(
            cmd, cwd=WORK_DIR, capture_output=True, text=True,
            # GUI mode: no timeout. The user may leave the waveform window
            # open for as long as they like to inspect it; the request just
            # waits until they close Vivado. Headless runs still get the
            # safety-net timeout since nothing should be waiting on those.
            timeout=None if gui else SIM_TIMEOUT_SEC,
            shell=False,
        )
        transcript = (proc.stdout or "") + (proc.stderr or "")
        rc = proc.returncode
    except subprocess.TimeoutExpired:
        transcript = ("Simulation exceeded %ds and was stopped.\n"
                      "If this exercise is meant to run that long, raise SIM_TIMEOUT_SEC "
                      "in tools/waveform_server.py.\n" % SIM_TIMEOUT_SEC)
        rc = -1
    except FileNotFoundError as e:
        transcript = "Could not start the simulator: %s\n" % e
        rc = -1
    finally:
        try:
            os.remove(path)
        except OSError:
            pass
        if wave_tcl_path:
            try:
                os.remove(wave_tcl_path)
            except OSError:
                pass

    result = summarise(transcript, rc)
    result.update(
        transcript=transcript,
        returncode=rc,
        seconds=round(time.time() - started, 1),
        top=entry["top"],
        files=entry["files"],
    )
    return result


# ----------------------------------------------------------------------------
# HTTP
# ----------------------------------------------------------------------------

class Handler(BaseHTTPRequestHandler):
    server_version = "WaveformHelper/1.0"
    exercises = {}
    settings = None

    def log_message(self, fmt, *args):
        # Keep the console readable — only surface API activity, stay quiet
        # about every static asset fetch.
        # NB: this is also called by log_error(), whose first arg is an int
        # status code, so everything must be stringified defensively — an
        # exception raised in here kills the handler thread.
        try:
            first = str(args[0]) if args else ""
            if "/api/" in first:
                sys.stderr.write("  %s\n" % (fmt % args))
        except Exception:
            pass

    # -- helpers ----------------------------------------------------------
    def _send_json(self, obj, status=200):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _safe_path(self, url_path):
        """Map a URL path to a file inside ROOT, refusing traversal."""
        rel = url_path.split("?", 1)[0].lstrip("/")
        if rel == "":
            rel = "index.html"
        full = os.path.normpath(os.path.join(ROOT, rel))
        if not full.startswith(ROOT + os.sep) and full != ROOT:
            return None
        return full

    # -- routes -----------------------------------------------------------
    def do_GET(self):
        if self.path.startswith("/api/ping"):
            return self._send_json({
                "ok": True,
                "vivado": bool(self.settings) or vivado_available_on_path(),
                "settings": self.settings,
                "exercises": len(self.exercises),
            })

        if self.path.startswith("/api/exercises"):
            return self._send_json(self.exercises)

        full = self._safe_path(self.path)
        if not full or not os.path.isfile(full):
            self.send_error(404, "Not found")
            return
        ctype = {
            ".html": "text/html; charset=utf-8",
            ".js": "application/javascript; charset=utf-8",
            ".css": "text/css; charset=utf-8",
            ".json": "application/json; charset=utf-8",
            ".vhd": "text/plain; charset=utf-8",
            ".md": "text/plain; charset=utf-8",
        }.get(os.path.splitext(full)[1].lower(), "application/octet-stream")
        try:
            data = open(full, "rb").read()
        except OSError:
            self.send_error(404, "Not found")
            return
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        if not self.path.startswith("/api/run"):
            self.send_error(404, "Not found")
            return

        length = int(self.headers.get("Content-Length") or 0)
        try:
            payload = json.loads(self.rfile.read(length) or b"{}")
        except ValueError:
            return self._send_json({"error": "Malformed JSON body."}, 400)

        key = payload.get("key")
        gui = bool(payload.get("gui"))

        # THE allowlist check. Only a known key is ever accepted — never a
        # command, path or entity name supplied by the page.
        if not isinstance(key, str) or key not in self.exercises:
            return self._send_json(
                {"error": "Unknown exercise key. The helper only runs exercises "
                          "listed in exercises.json."}, 400)

        if not self.settings and not vivado_available_on_path():
            return self._send_json({
                "verdict": "error",
                "transcript":
                    "Vivado wasn't found on this machine.\n\n"
                    "Fix it in any one of these ways:\n"
                    "  * create waveform_config.json next to index.html containing:\n"
                    '      {"vivado_settings": "C:\\\\Xilinx\\\\Vivado\\\\2025.1\\\\settings64.bat"}\n'
                    "  * set the WAVEFORM_VIVADO_SETTINGS environment variable\n"
                    "  * start the helper from a shell that already has Vivado on PATH\n",
                "passes": 0, "fails": 0, "returncode": -1, "seconds": 0,
            })

        entry = self.exercises[key]
        sys.stderr.write("  running %s (top=%s)%s\n" % (key, entry["top"], " [GUI]" if gui else ""))
        result = run_exercise(entry, self.settings, gui=gui)
        result["key"] = key
        sys.stderr.write("    -> %s in %.1fs\n" % (result["verdict"], result["seconds"]))
        return self._send_json(result)


def main():
    ap = argparse.ArgumentParser(description="Local helper for the Waveform VHDL & DSP Academy app.")
    ap.add_argument("--port", type=int, default=8756)
    ap.add_argument("--no-browser", action="store_true")
    ap.add_argument("--vivado-settings", default=None)
    args = ap.parse_args()

    if not os.path.exists(EXERCISES_PATH):
        print("ERROR: exercises.json is missing. Run:  python tools/sync_exercises.py")
        return 1
    Handler.exercises = json.load(open(EXERCISES_PATH, encoding="utf-8"))
    Handler.settings = find_vivado_settings(args.vivado_settings)

    url = "http://127.0.0.1:%d/" % args.port
    print("=" * 66)
    print(" Waveform — VHDL & DSP Academy : local helper")
    print("=" * 66)
    print(" Serving   : %s" % ROOT)
    print(" URL       : %s" % url)
    print(" Exercises : %d runnable" % len(Handler.exercises))
    if Handler.settings:
        print(" Vivado    : %s" % Handler.settings)
    elif vivado_available_on_path():
        print(" Vivado    : found on PATH")
    else:
        print(" Vivado    : NOT FOUND — the app will still work, but RUN buttons")
        print("             will explain how to point it at your install.")
    print("-" * 66)
    print(" Leave this window open while you use the app. Ctrl+C to stop.")
    print("=" * 66)

    try:
        httpd = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    except OSError as e:
        print("\nCould not bind port %d: %s" % (args.port, e))
        print("Something else may already be using it — try:  --port 8757")
        return 1

    if not args.no_browser:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
