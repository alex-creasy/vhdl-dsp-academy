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
  * Every request must carry a loopback Host, and any Origin must be
    loopback too; POSTs must be application/json, which forces a CORS
    preflight that is never approved. Without this, any website open in the
    browser could write a .vhd through /api/save and then RUN it -- and VHDL
    can write arbitrary files through std.textio. See request_allowed().
  * /api/run accepts an exercise KEY ONLY, checked against exercises.json.
    It never accepts a command, a file path, or a top-level entity name from
    the page.
  * Static file serving is confined to this folder, refuses path traversal,
    and never serves dotfiles, progress.json, waveform_config.json or the
    run journal.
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

# Structural hints for failed compiles. Imported defensively: a helper
# that refuses to start because a diagnostic aid is missing would be a
# poor trade.
sys.path.insert(0, os.path.join(ROOT, "tools"))
try:
    from vhdl_lint import explain as _structural_explain
except Exception:                                    # pragma: no cover
    def _structural_explain(path=None, text=None):
        return ""


# Where progress is mirrored. localStorage remains the live store -- it is
# synchronous and works with the helper switched off -- but a browser
# cache clear should not end a multi-month course, so every save is also
# written here. Gitignored: this is your progress, not the repo's.
PROGRESS_PATH = os.path.join(ROOT, "progress.json")


# exercises.json is re-read whenever it changes on disk.
#
# It used to be loaded once at startup, which meant adding an exercise
# and pressing RUN gave "Unknown exercise key" -- an error that describes
# the allowlist working correctly and says nothing about the actual
# problem, which is that the running helper has a stale copy. The manifest
# is a handful of KB and an mtime check is free next to launching a
# simulator, so there is no reason to make anyone restart.
#
# The allowlist is not weakened by this: keys still have to be in the
# file on disk, which is version-controlled. It just stops the answer
# being six minutes old.
_ex_cache = {"mtime": None, "data": {}}


def load_exercises(force=False):
    try:
        mtime = os.path.getmtime(EXERCISES_PATH)
    except OSError:
        return _ex_cache["data"]
    if force or mtime != _ex_cache["mtime"]:
        try:
            with open(EXERCISES_PATH, encoding="utf-8") as fh:
                _ex_cache["data"] = json.load(fh)
            _ex_cache["mtime"] = mtime
        except ValueError as exc:
            # Keep serving the last good copy rather than dropping every
            # exercise because the file is mid-save.
            sys.stderr.write("  exercises.json is not valid JSON (%s)\n" % exc)
    return _ex_cache["data"]
EXERCISES_PATH = os.path.join(ROOT, "exercises.json")
CONFIG_PATH = os.path.join(ROOT, "waveform_config.json")


def _resolve_work_dir():
    """Where simulator scratch goes. Default is inside the repo.

    Overridable because the default is actively bad in one common
    setup, and this repo is in it. A sweep writes hundreds of files per
    exercise -- xsim.dir alone is 78 directories and 1200+ files after a
    full run -- and then prune_work_dir deletes them again. Put that
    inside OneDrive, Dropbox or Google Drive and every one of those
    creations and deletions is a sync event.

    Three consequences, in rising order of seriousness. It burns cloud
    quota on files that are regenerated in seconds. It produces alarming
    "delete these 322 items?" prompts, which is the sync client
    correctly reporting that the app did exactly what it meant to do.
    And it holds file handles open on a directory the simulator is
    trying to write, so the NEXT elaboration can fail to open its own
    output -- a real failure, with a cause nothing in the transcript
    points at.

    Set `work_dir` in waveform_config.json, or WAVEFORM_WORK_DIR, to
    somewhere outside the synced tree. On Windows %LOCALAPPDATA% is the
    natural home.
    """
    def usable(raw):
        # A variable that does not exist on this machine is left in
        # place by expandvars, not removed. "%LOCALAPPDATA%\\waveform"
        # on Linux therefore became a directory literally named
        # %LOCALAPPDATA%\waveform inside the repo -- and got committed.
        # An unexpanded variable means the setting was written for a
        # different machine, so ignore it rather than obey it.
        p = os.path.expanduser(os.path.expandvars(raw))
        if "%" in p or "$" in p:
            return None
        return os.path.abspath(p)

    env = os.environ.get("WAVEFORM_WORK_DIR")
    if env and usable(env):
        return usable(env)
    if os.path.exists(CONFIG_PATH):
        try:
            cfg = json.load(open(CONFIG_PATH, encoding="utf-8"))
            p = cfg.get("work_dir")
            if p and usable(p):
                return usable(p)
        except Exception:
            pass
    return os.path.join(ROOT, ".sim_work")


WORK_DIR = _resolve_work_dir()

DIST_DIR = os.path.join(ROOT, "dist")
NOT_BUILT = object()
NOT_BUILT_PAGE = """<!doctype html><meta charset="utf-8"><title>Waveform - not built yet</title>
<body style="font:16px/1.6 system-ui;background:#0b0f12;color:#e6edf0;max-width:640px;margin:12vh auto;padding:0 24px">
<h1 style="font-size:20px;color:#ffb454">The app has not been built yet</h1>
<p>This helper is running, but there is no <code>dist/</code> folder for it to serve.
The page is written in TypeScript and has to be compiled once before a browser can run it.</p>
<p>In this folder, run:</p>
<pre style="background:#12181c;padding:14px;border-radius:6px">npm install
npm run build</pre>
<p>then reload. Or use <code>npm run dev</code>, which serves the app directly while you work on it.</p>
<p style="color:#7c8a91">The simulator side is fine: this page is being served by the helper that runs it.</p>
</body>"""

IS_WINDOWS = os.name == "nt"
SIM_TIMEOUT_SEC = 180
# Generous for a VHDL file, small enough that a runaway request can't
# exhaust memory before the JSON parser even sees it.
MAX_BODY_BYTES = 4 * 1024 * 1024
MAX_SOURCE_BYTES = 1024 * 1024


# ----------------------------------------------------------------------------
# Locating Vivado
# ----------------------------------------------------------------------------

def find_vivado_settings(explicit=None):
    """Return a path to settings64.bat, or None if we should just try PATH.

    "none" disables the search entirely and is not merely cosmetic. The
    generated script runs `call settings64.bat` first, and that PREPENDS
    Vivado's own bin to PATH -- which beats anything the caller put at
    the front of PATH beforehand. So a test that installs a mock
    toolchain on PATH still gets the real xvhdl, and popping
    WAVEFORM_VIVADO_SETTINGS from the environment does not help because
    waveform_config.json is consulted next and points at the real
    install. There has to be a way to say "use PATH and nothing else".
    """
    if explicit:
        if str(explicit).lower() == "none":
            return None
        return explicit if os.path.exists(explicit) else None

    env = os.environ.get("WAVEFORM_VIVADO_SETTINGS")
    if env and env.lower() == "none":
        return None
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

    hits = []
    for pat in _vivado_patterns():
        hits.extend(glob.glob(pat))
    return newest_vivado(hits)


def _vivado_patterns():
    if IS_WINDOWS:
        return [
            r"C:\Xilinx\Vivado\*\settings64.bat",
            r"D:\Xilinx\Vivado\*\settings64.bat",
            r"C:\Program Files\Xilinx\Vivado\*\settings64.bat",
            r"C:\Xilinx\*\Vivado\*\settings64.bat",
            # Newer AMD installers default to <root>\<version>\Vivado.
            r"C:\AMDDesignTools\*\Vivado\settings64.bat",
            r"D:\AMDDesignTools\*\Vivado\settings64.bat",
        ]
    return [
        "/opt/Xilinx/Vivado/*/settings64.sh",
        "/tools/Xilinx/Vivado/*/settings64.sh",
        os.path.expanduser("~/Xilinx/Vivado/*/settings64.sh"),
        "/opt/AMDDesignTools/*/Vivado/settings64.sh",
        "/tools/AMDDesignTools/*/Vivado/settings64.sh",
    ]


_VIVADO_VERSION_RE = re.compile(r"(?<!\d)(20\d\d)\.(\d+)(?!\d)")


def newest_vivado(paths):
    """The path with the highest Vivado version in it, or None.

    By VERSION, not by path. Sorting the paths as strings put D:\\ ahead
    of C:\\ whatever was installed there, and C:\\Xilinx\\Vivado\\2023.1
    ahead of C:\\Program Files\\Xilinx\\Vivado\\2025.2, because "X" sorts
    after "P". The comment said "newest version wins"; the code said
    "alphabetically last path wins".
    """
    def version(p):
        found = _VIVADO_VERSION_RE.findall(p)
        return tuple(int(x) for x in found[-1]) if found else (0, 0)
    paths = list(paths)
    if not paths:
        return None
    # Ties broken by path so the choice is deterministic.
    return max(paths, key=lambda p: (version(p), p))


def vivado_available_on_path():
    return shutil.which("xvhdl") is not None


# ----------------------------------------------------------------------------
# Locating GHDL
# ----------------------------------------------------------------------------

GHDL_EXE = "ghdl.exe" if IS_WINDOWS else "ghdl"


def find_ghdl(explicit=None):
    """Path to a ghdl executable, or None.

    GHDL is the second simulator backend. It exists for one reason: Vivado
    is a 100 GB install behind a vendor account, which is fine for the
    person who already has it and a hard stop for anyone they want to
    share this course with. GHDL is ~50 MB, free, cross-platform, and its
    VHDL-2008 support is good enough for everything in these modules.

    Vivado stays the authority where it's installed -- it's the tool the
    course actually targets, and its simulator is what the user will meet
    professionally. GHDL is the door in for everyone else.
    """
    if explicit:
        return explicit if os.path.exists(explicit) else None

    env = os.environ.get("WAVEFORM_GHDL")
    if env and os.path.exists(env):
        return env

    if os.path.exists(CONFIG_PATH):
        try:
            cfg = json.load(open(CONFIG_PATH, encoding="utf-8"))
            p = cfg.get("ghdl")
            if p and os.path.exists(p):
                return p
        except Exception:
            pass

    # A GHDL shipped alongside the app, before falling back to PATH.
    #
    # This is what makes packaging a choice rather than a rewrite. If a
    # bundled build drops GHDL in vendor/ghdl/, it is found with no
    # config file, no PATH edit and no install step -- and if it is not
    # there, nothing changes and the PATH lookup below runs as before.
    # Checked ahead of PATH deliberately: a bundle should use the
    # version it was tested against rather than whatever the machine
    # happens to have.
    #
    # GHDL is GPL-2.0, so a build that ships it also has to ship its
    # source or a written offer for it (GPLv2 section 3). Calling it as
    # a separate process is mere aggregation under section 2, so this
    # app's own licence is unaffected either way -- but the obligation
    # to carry the source is real, and it is the reason a bundle is a
    # decision rather than a default.
    for rel in (os.path.join("vendor", "ghdl", "bin", GHDL_EXE),
                os.path.join("vendor", "ghdl", GHDL_EXE),
                os.path.join("tools", "ghdl", "bin", GHDL_EXE)):
        cand = os.path.join(ROOT, rel)
        if os.path.exists(cand):
            return cand

    return shutil.which("ghdl")


def config_value(key, default=None):
    if not os.path.exists(CONFIG_PATH):
        return default
    try:
        return json.load(open(CONFIG_PATH, encoding="utf-8")).get(key, default)
    except Exception:
        return default


def choose_backend(settings, ghdl, preferred=None):
    """Which simulator to use. Returns "vivado", "ghdl" or None.

    Precedence: an explicit choice (CLI flag or waveform_config.json)
    wins; otherwise Vivado if it's available, then GHDL.
    """
    vivado_ok = bool(settings) or vivado_available_on_path()
    pref = preferred or config_value("backend")
    if pref == "vivado":
        return "vivado" if vivado_ok else None
    if pref == "ghdl":
        return "ghdl" if ghdl else None
    if vivado_ok:
        return "vivado"
    if ghdl:
        return "ghdl"
    return None


# ----------------------------------------------------------------------------
# Running a simulation
# ----------------------------------------------------------------------------

def tcl_path(p):
    """Forward slashes, always.

    xsim interpolates a -t path into a Tcl `source {...}` command, and Tcl
    eats backslashes as escape sequences on the way through. A Windows path
    like
        C:\\Users\\User\\OneDrive\\Documents\\vhdl-dsp-academy\\.sim_work\\x.tcl
    arrives at the simulator as
        C:UsersUserOneDriveDocumentshdl-dsp-academy.sim_work<TAB>.tcl
    -- \\t became a tab, \\v ate the "v" of vhdl, \\U opened a unicode
    escape. Tcl accepts forward slashes on Windows perfectly well, so
    sidestep the escaping problem rather than trying to quote around it.
    """
    return p.replace("\\", "/")


def build_ghdl_script(entry, ghdl, gui=False, vcd=None):
    """analyse -> elaborate -> run, VHDL-2008, artifacts kept in the work dir.

    GHDL has no GUI of its own; `gui` here means "the caller wanted
    waveforms", which for GHDL just means writing a VCD. GTKWave can open
    it afterwards, and Stage 3's in-app viewer will read it directly.
    """
    files = " ".join('"%s"' % os.path.join(ROOT, f) for f in entry["files"])
    top = entry["top"]
    g = '"%s"' % ghdl
    std = "--std=08 --workdir=."
    run_args = ""
    if vcd:
        # VCD for the in-app viewer, GHW alongside it for everything VCD
        # cannot hold.
        #
        # VCD is a Verilog format and has no enumeration type, so a VHDL
        # signal declared `state : state_t` simply does not appear in
        # one -- not GHDL being limited, the format being. Measured on
        # ex2_mealy_101: the VCD carries clk, reset, bit_in and
        # detected, and neither `state` nor `next_state`, which is the
        # one signal module 5 exists to teach.
        #
        # GHW is GHDL's own format and holds any VHDL type. GTKWave
        # reads it. It costs one flag and a small file, and it is the
        # difference between "that signal is unavailable" and "that
        # signal is in the other file".
        run_args = ' --vcd="%s" --wave="%s"' % (vcd, os.path.splitext(vcd)[0] + ".ghw")

    if IS_WINDOWS:
        # "call", for the same reason xvhdl needs it below: if ghdl is a
        # .bat or .cmd wrapper rather than a .exe, invoking it directly
        # from inside this script hands over control permanently and the
        # remaining lines never run -- so analysis would appear to
        # succeed and elaboration would silently never happen. A real
        # GHDL install ships ghdl.exe, where "call" is harmless, so this
        # costs nothing and removes a failure mode that is very hard to
        # read from the outside.
        return "\r\n".join([
            "@echo off",
            "call %s -a %s %s" % (g, std, files),
            "if errorlevel 1 exit /b 1",
            "call %s -e %s %s" % (g, std, top),
            "if errorlevel 1 exit /b 1",
            "call %s -r %s %s%s" % (g, std, top, run_args),
        ]) + "\r\n", ".bat"

    return "\n".join([
        "#!/bin/sh",
        # Stop at the first failing step, as the Windows script does with
        # `if errorlevel 1 exit /b 1`. Without it a failed analysis still
        # ran -e and -r, burying the real error under two more.
        "set -e",
        "%s -a %s %s" % (g, std, files),
        "%s -e %s %s" % (g, std, top),
        "%s -r %s %s%s" % (g, std, top, run_args),
    ]) + "\n", ".sh"


def build_sim_script(entry, settings, gui=False, wave_tcl=None):
    """Build the shell script that compiles + elaborates + runs one exercise
    under Vivado's xsim.

    wave_tcl is a path to a small Tcl script. In GUI mode it adds every
    signal to the wave window BEFORE running -- without that, xsim's own
    default startup runs the simulation to completion first and only adds
    signals afterwards, and since xsim only logs data for signals already
    in a wave config while time was advancing, the wave window comes up
    populated but blank. In headless mode the same mechanism is used to
    open a VCD, log to it, run, and close it.
    """
    files = " ".join('"%s"' % os.path.join(ROOT, f) for f in entry["files"])
    top = entry["top"]
    snap = entry["snapshot"]
    # With a Tcl script the script itself drives the run (it ends in
    # `run all`), so -runall would be redundant and -gui is still needed
    # to get a window.
    run_flag = "-gui" if gui else ("" if wave_tcl else "-runall")

    tcl_flag = ' -t "%s"' % tcl_path(wave_tcl) if wave_tcl else ""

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


ENUM_TYPE_RE = re.compile(r"^\s*type\s+(\w+)\s+is\s*\(", re.I | re.M)
SIGNAL_RE = re.compile(r"^\s*signal\s+([\w\s,]+?)\s*:\s*([\w\.]+)", re.I | re.M)


def _enum_signals(files):
    """Signals whose type is an enumeration, so a VCD cannot carry them.

    Deliberately narrow. Multidimensional arrays -- memories, tap lines --
    are equally absent from a VCD, and equally uninteresting to report:
    nobody expects to scroll a 16-entry RAM in a waveform, and saying so
    on every run would be noise. An FSM state is the opposite: it is the
    signal the reader came to look at.
    """
    found = set()
    for rel in files:
        path = os.path.join(ROOT, rel)
        if not path.lower().endswith(".vhd") or not os.path.exists(path):
            continue
        src = re.sub(r"--[^\n]*", "", open(path, encoding="utf-8", errors="replace").read())
        enums = set(m.group(1).lower() for m in ENUM_TYPE_RE.finditer(src))
        if not enums:
            continue
        for m in SIGNAL_RE.finditer(src):
            if m.group(2).lower().split(".")[-1] in enums:
                found.update(n.strip() for n in m.group(1).split(",") if n.strip())
    return found


def summarise(transcript, returncode, kind=None):
    """Turn a raw xsim transcript into a headline verdict.

    `kind` comes from the exercise manifest and changes what counts as a
    good outcome. A "stimulus" exercise contains NO assertions on purpose:
    it drives a long, interesting input through a design so the analysis
    panel has something substantial to measure, and correctness is checked
    by the module's own testbench elsewhere. So it produces no PASS lines,
    and judging it by pass count reports "unknown" on a run that did
    exactly what it was built to do -- which is how stim_m11 and stim_m12
    turned up as failures in a sweep where nothing was actually wrong.

    For those, the question is not "did it pass" but "did it run": a clean
    return code and no compiler or runtime error in the transcript.
    """
    passes = len(PASS_RE.findall(transcript))
    fails = len(FAIL_RE.findall(transcript))
    if kind == "stimulus":
        if fails > 0 or returncode != 0:
            return {"verdict": "error", "passes": passes, "fails": fails}
        return {"verdict": "ran", "passes": passes, "fails": 0}
    if ALLPASS_RE.search(transcript) and fails == 0:
        return {"verdict": "pass", "passes": passes, "fails": 0}
    if fails > 0:
        return {"verdict": "fail", "passes": passes, "fails": fails}
    if returncode != 0:
        return {"verdict": "error", "passes": passes, "fails": fails}
    if passes > 0:
        return {"verdict": "pass", "passes": passes, "fails": 0}
    return {"verdict": "unknown", "passes": passes, "fails": fails}


PRUNE_THROTTLE_SEC = 15 * 60
PRUNE_MARKER = ".last_prune"


def prune_work_dir(limit_bytes=200 * 1024 * 1024, force=False):
    """Keep .sim_work from growing without bound.

    Simulator artifacts (.vcd, .wdb, xsim.dir) are large and disposable,
    and this folder frequently sits inside a synced OneDrive directory
    where hundreds of megabytes of churn is actively harmful -- the sync
    holds file handles, and the next elaboration then fails to open its
    own output. Oldest-first until back under the limit.

    THROTTLED, because working out the total means walking every file
    under .sim_work, and that is paid on EVERY run whether or not
    anything needs deleting. After a full sweep this folder holds one
    xsim.dir snapshot per exercise -- 78 directories and 1200+ files
    here -- and the walk grows with it. Measured at 55 seconds against a
    OneDrive-backed mount, which is long enough to time out a request
    that had no work to do at all.

    A soft cap does not need checking that often: overshooting the
    budget briefly between prunes costs nothing, whereas re-measuring
    before every simulation costs time on every single RUN press. The
    marker file's mtime carries the last-checked time so the throttle
    survives a helper restart -- otherwise each run of the test suite,
    or each app launch, would pay the walk again.
    """
    if not os.path.isdir(WORK_DIR):
        return
    marker = os.path.join(WORK_DIR, PRUNE_MARKER)
    if not force:
        try:
            if time.time() - os.path.getmtime(marker) < PRUNE_THROTTLE_SEC:
                return
        except OSError:
            pass          # no marker yet: this is the first check, so do it
    try:
        with open(marker, "w") as fh:
            fh.write("")
    except OSError:
        pass
    entries = []
    total = 0
    for name in os.listdir(WORK_DIR):
        if name == PRUNE_MARKER:
            continue          # deleting our own throttle would defeat it
        p = os.path.join(WORK_DIR, name)
        with _ACTIVE_GUARD:
            if os.path.normpath(p) in _ACTIVE_DIRS:
                continue      # an open Vivado GUI is still using it
        try:
            size = (os.path.getsize(p) if os.path.isfile(p) else
                    sum(os.path.getsize(os.path.join(r, f))
                        for r, _, fs in os.walk(p) for f in fs))
            entries.append((os.path.getmtime(p), size, p))
            total += size
        except OSError:
            pass
    if total <= limit_bytes:
        return

    # Prune the bulk FIRST and the VCDs last.
    #
    # Oldest-first alone treats a 45 KB .vcd and a 60 MB xsim.dir snapshot
    # as equally disposable, so running a few exercises silently deleted
    # the waveform data every analysis panel reads -- each one reverting
    # to "run this exercise" for a run that had completed minutes ago.
    # The snapshots are what actually consume the budget and are rebuilt
    # automatically on the next run; the VCDs are the only artifact the
    # app itself consumes. Deleting a thousand VCDs would free less than
    # one snapshot.
    def bulk_first(e):
        return (e[2].lower().endswith(".vcd"), e[0])

    for _, size, p in sorted(entries, key=bulk_first):
        if total <= limit_bytes:
            break
        try:
            if os.path.isdir(p):
                shutil.rmtree(p, ignore_errors=True)
            else:
                os.remove(p)
            total -= size
            sys.stderr.write("  pruned %s (%.0f MB)\n" % (os.path.basename(p), size / 1e6))
        except OSError:
            pass


def _display_path(p):
    """p relative to the repo when it is inside it, otherwise absolute.

    os.path.relpath raises ValueError on Windows when the two paths are on
    different drives -- which is exactly where the docs suggest putting
    work_dir -- and an exception here would have killed the whole
    response for a run that had succeeded.
    """
    try:
        rel = os.path.relpath(p, ROOT)
    except ValueError:
        return p
    return p if rel.startswith("..") else rel.replace("\\", "/")


def _kill_tree(proc):
    """Kill a process and everything it spawned.

    proc.kill() only kills the direct child. Our direct child is a .bat
    wrapper whose real work happens in xsim.exe, so killing the wrapper
    leaves the simulator running and holding the output pipe.
    """
    if proc is None or proc.poll() is not None:
        return
    if IS_WINDOWS:
        try:
            subprocess.run(["taskkill", "/T", "/F", "/PID", str(proc.pid)],
                           capture_output=True, timeout=15)
            return
        except Exception:
            pass
    try:
        proc.kill()
    except Exception:
        pass


# One simulation at a time in the shared work directory.
#
# The helper is a ThreadingHTTPServer, and every run used to share one
# compiled library: GHDL's work-obj08.cf and xsim's xsim.dir/work both
# live in WORK_DIR. Two RUN presses in different panels or tabs -- or the
# app while a --run-all sweep is going -- analysed into the same library
# at once, and prune_work_dir could rmtree a snapshot another thread was
# still elaborating. Headless runs are short (SIM_TIMEOUT_SEC at worst),
# so they simply queue.
#
# A Vivado GUI run is the exception: it holds its process for as long as
# the window stays open, which would block every other RUN behind it. It
# gets a private directory of its own instead, so it shares nothing.
_RUN_LOCK = threading.Lock()
_ACTIVE_DIRS = set()
_ACTIVE_GUARD = threading.Lock()


def run_exercise(entry, settings, gui=False, waveform=False,
                 backend="vivado", ghdl=None, vcd=True, entry_key=None):
    os.makedirs(WORK_DIR, exist_ok=True)
    private = gui and backend != "ghdl"
    if private:
        run_dir = os.path.join(WORK_DIR, "gui_" + entry["snapshot"])
        os.makedirs(run_dir, exist_ok=True)
        with _ACTIVE_GUARD:
            _ACTIVE_DIRS.add(os.path.normpath(run_dir))
        try:
            with _RUN_LOCK:
                prune_work_dir()
            return _run_exercise_in(run_dir, entry, settings, gui, waveform,
                                    backend, ghdl, vcd, entry_key)
        finally:
            with _ACTIVE_GUARD:
                _ACTIVE_DIRS.discard(os.path.normpath(run_dir))
    with _RUN_LOCK:
        prune_work_dir()
        return _run_exercise_in(WORK_DIR, entry, settings, gui, waveform,
                                backend, ghdl, vcd, entry_key)


def _run_exercise_in(run_dir, entry, settings, gui, waveform,
                     backend, ghdl, vcd, entry_key):

    # Three distinct intentions, deliberately not two:
    #
    #   plain          just a verdict. Fast, and writes nothing extra.
    #   waveform=True  capture a VCD for the in-app viewer.
    #   gui=True       additionally launch Vivado's own GUI.
    #
    # These were briefly collapsed into one flag, which meant the only way
    # to get a waveform was to launch the 40-second IDE -- precisely what
    # the in-app viewer exists to avoid.
    #
    # Capture is off by default because it isn't free: Module 11's FIR
    # testbench logging every signal produced a 202 MB VCD, which filled
    # .sim_work and -- since that folder sits inside a synced OneDrive
    # directory -- left the sync holding handles long enough that the next
    # elaboration couldn't open its own output.
    want_vcd = vcd and (waveform or gui)

    vcd_path = os.path.join(WORK_DIR, entry["snapshot"] + ".vcd") if want_vcd else None

    # Clear the previous VCD, but ONLY when this run intends to write one.
    #
    # This used to delete unconditionally, reasoning that a stale file must
    # never be reported as belonging to this run. The reasoning was right;
    # the deletion was too broad. A run that captures no VCD sets vcd_path
    # to None, and the result only ever reports result["vcd"] when
    # vcd_path is set -- so a stale file could not have been misattributed
    # by a plain run anyway. The protection is needed only for a WAVEFORM
    # run whose simulation dies before writing anything.
    #
    # Deleting on every run meant `run_all`, which captures no waveforms,
    # wiped every VCD in .sim_work. So the documented sequence -- run the
    # exercises in the app with RUN + WAVEFORM, then `npm run
    # verify:analysis` -- reported "not simulated yet" for all eight
    # blocks if a sweep happened in between. The sweep silently destroyed
    # the evidence the analysis checker exists to read.
    if want_vcd:
        stale = os.path.join(WORK_DIR, entry["snapshot"] + ".vcd")
        if os.path.exists(stale):
            try:
                os.remove(stale)
            except OSError:
                pass

    # Elaboration writes into xsim.dir/<snapshot>/. If a previous run left
    # it behind and anything still holds a handle, xelab fails rather than
    # overwriting. Clearing it first makes runs independent of each other.
    snap_dir = os.path.join(run_dir, "xsim.dir", entry["snapshot"])
    if os.path.isdir(snap_dir):
        shutil.rmtree(snap_dir, ignore_errors=True)

    wave_tcl_path = None

    if backend == "ghdl":
        script, ext = build_ghdl_script(entry, ghdl, gui=gui, vcd=vcd_path)
    else:
        # xsim is driven by a Tcl script in both modes.
        if gui or vcd_path:
            wfd, wave_tcl_path = tempfile.mkstemp(suffix=".tcl", dir=run_dir)
            with os.fdopen(wfd, "w") as wfh:
                wfh.write("# Auto-generated by waveform_server.py.\n")
                if gui:
                    wfh.write(
                        "# Add every signal to the wave window first, THEN run --\n"
                        "# xsim only logs waveform data for signals that were already\n"
                        "# in a wave config while sim time was advancing. Adding them\n"
                        "# after the run leaves the wave window populated but blank.\n"
                        "add_wave -recursive /\n"
                    )
                if vcd_path:
                    # Same ordering rule: open and log BEFORE time advances,
                    # or the VCD comes out with headers and no transitions.
                    wfh.write('open_vcd "%s"\n' % tcl_path(vcd_path))
                    wfh.write("log_vcd /*\n")
                wfh.write("run all\n")
                if vcd_path:
                    wfh.write("close_vcd\n")
                if not gui:
                    # Headless: hand control back so the process exits.
                    wfh.write("quit\n")

        script, ext = build_sim_script(entry, settings, gui=gui, wave_tcl=wave_tcl_path)

    fd, path = tempfile.mkstemp(suffix=ext, dir=run_dir)
    with os.fdopen(fd, "w", newline="") as fh:
        fh.write(script)
    if not IS_WINDOWS:
        os.chmod(path, 0o755)

    cmd = [path] if IS_WINDOWS else ["/bin/sh", path]
    started = time.time()
    # Popen rather than subprocess.run, because run()'s timeout is not
    # enough on Windows.
    #
    # What we launch is a .bat wrapper, which launches xsim.exe. When
    # run()'s timeout fires it kills the DIRECT CHILD only -- the .bat --
    # and xsim.exe survives, still holding the stdout pipe open. run()
    # then blocks in communicate() waiting for a pipe that will never
    # close, and the timeout it just honoured achieves nothing.
    #
    # Observed as a sweep sitting on one exercise for ten minutes with a
    # 180-second timeout configured. Killing the whole process TREE is
    # the fix; on Windows that means taskkill /T.
    proc = None
    try:
        proc = subprocess.Popen(
            cmd, cwd=run_dir, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            text=True, shell=False,
        )
        # GUI mode: no timeout. The user may leave the waveform window
        # open for as long as they like to inspect it.
        out, err = proc.communicate(timeout=None if gui else SIM_TIMEOUT_SEC)
        transcript = (out or "") + (err or "")
        rc = proc.returncode
    except subprocess.TimeoutExpired:
        _kill_tree(proc)
        try:
            out, err = proc.communicate(timeout=10)
        except Exception:
            out, err = "", ""
        transcript = ((out or "") + (err or "") +
                      "\n*** Simulation exceeded %ds and was killed.\n"
                      "The usual cause is a testbench with a free-running clock and no\n"
                      "std.env.stop: the clock keeps generating events, so `run all`\n"
                      "never returns even though every process has finished.\n"
                      % SIM_TIMEOUT_SEC)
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

    result = summarise(transcript, rc, kind=entry.get("kind"))
    result.update(
        transcript=transcript,
        returncode=rc,
        seconds=round(time.time() - started, 1),
        top=entry["top"],
        files=entry["files"],
        backend=backend,
    )

    # The VCD is what Stage 3's in-app waveform viewer will render. Report
    # its size rather than its contents: these can reach megabytes, and the
    # viewer will fetch it separately when it wants it.
    if vcd_path and os.path.exists(vcd_path):
        # A route rather than a path relative to ROOT. WORK_DIR is now
        # allowed to live outside the repo, where a relative path would
        # come out as "../../AppData/..." and be both unservable and a
        # traversal attempt from the browser's point of view.
        result["vcd"] = "sim/" + os.path.basename(vcd_path)
        result["vcdBytes"] = os.path.getsize(vcd_path)

    if backend == "ghdl" and vcd_path and os.path.exists(vcd_path):
        ghw = os.path.splitext(vcd_path)[0] + ".ghw"
        hidden = _enum_signals(entry["files"])
        if hidden and os.path.exists(ghw):
            names = ", ".join(sorted(hidden)[:6])
            more = "" if len(hidden) <= 6 else " (+%d more)" % (len(hidden) - 6)
            result["notes"] = [
                "%d signal%s cannot appear in the waveform above: %s%s.\n"
                "VCD is a Verilog format with no enumeration type, so a VHDL "
                "signal of an enumerated type -- an FSM state -- has nowhere to "
                "go in one. This is the format's limit, not GHDL's.\n"
                "GHDL also wrote %s, which holds every VHDL type. Open it in "
                "GTKWave to see the state. Vivado's own viewer shows it directly."
                % (len(hidden), "" if len(hidden) == 1 else "s", names, more,
                   _display_path(ghw))
            ]

    # A parser reports where it gave up, which is below where the mistake
    # is. When the transcript is a syntax error rather than a failed
    # assertion, count the blocks and say what is actually unclosed.
    if result.get("verdict") == "error" or "VRFC" in transcript:
        hints = []
        for rel in entry["files"]:
            full_path = os.path.join(ROOT, rel)
            if not full_path.lower().endswith(".vhd"):
                continue
            if not os.path.exists(full_path):
                continue
            note = _structural_explain(full_path)
            if note:
                hints.append(rel.replace("\\", "/") + "\n" + note)
        if hints:
            result["hints"] = hints

    journal(entry_key or entry.get("top", "?"), result)
    return result


# ----------------------------------------------------------------------------
# HTTP
# ----------------------------------------------------------------------------

# ----------------------------------------------------------------------------
# Who may talk to the helper
# ----------------------------------------------------------------------------
#
# Binding to 127.0.0.1 keeps other MACHINES out. It does nothing about other
# WEBSITES: any page open in the browser can send a request to
# http://127.0.0.1:8756. A cross-origin POST whose Content-Type is text/plain
# is a CORS "simple request" -- the browser sends it without asking first and
# only hides the response -- so before these checks a page anywhere on the
# internet could overwrite a coursework .vhd file through /api/save, then
# press RUN on it through /api/run. VHDL's std.textio can write any file the
# user can, so "at worst it runs one of your own testbenches" was not true.
#
# Two independent rules close that:
#
#   1. Host must name a loopback address. Defeats DNS rebinding, where an
#      attacker's hostname is re-pointed at 127.0.0.1 so the page becomes
#      "same-origin" with the helper and can read anything it serves.
#   2. A browser-sent Origin, when present, must also be loopback; and a
#      POST must declare Content-Type: application/json. That type is not
#      CORS-safelisted, so a cross-origin page has to send a preflight
#      OPTIONS first -- which this server never approves.
#
# Any port is accepted on loopback, because the Vite dev server (5173, or
# the next free port) proxies to the helper and passes its own Host and
# Origin through unchanged.

LOOPBACK_HOSTS = {"127.0.0.1", "localhost", "[::1]"}


def _host_only(value):
    """'localhost:5173' -> 'localhost', '[::1]:80' -> '[::1]'."""
    v = (value or "").strip().lower()
    if v.startswith("["):
        return v[: v.find("]") + 1] if "]" in v else v
    return v.split(":", 1)[0]


def request_allowed(host, origin):
    """(ok, reason). host/origin are raw header values or None."""
    if _host_only(host) not in LOOPBACK_HOSTS:
        return False, "Host %r is not this machine" % (host,)
    if origin is not None:
        o = origin.strip().lower()
        if "://" not in o:
            # Includes "null": sandboxed frames and file:// pages.
            return False, "Origin %r is not this machine" % (origin,)
        if _host_only(o.split("://", 1)[1].split("/", 1)[0]) not in LOOPBACK_HOSTS:
            return False, "Origin %r is not this machine" % (origin,)
    return True, ""


# Files in the repo that are nobody's business but the owner's. The page
# reads progress through /api/progress, never as a static file; the rest
# are never fetched at all. Same-origin pages are trusted anyway, so this
# is belt and braces behind request_allowed -- but there is no reason to
# serve the helper's own config or the git database to anything.
PRIVATE_NAMES = {"progress.json", "progress.json.tmp", "waveform_config.json",
                 "run_log.jsonl", "run_log.jsonl.1", "node_modules"}


def _is_private(rel):
    parts = [p for p in rel.replace("\\", "/").split("/") if p]
    if any(p.startswith(".") for p in parts):
        return True                       # .git, .sim_work, .env, ...
    if any(p in PRIVATE_NAMES for p in parts):
        return True
    return any(p.endswith((".orig", ".discarded")) for p in parts)


_PROGRESS_LOCK = threading.Lock()


class Handler(BaseHTTPRequestHandler):
    server_version = "WaveformHelper/1.0"
    exercises = {}
    settings = None
    ghdl = None
    backend = None
    vcd = True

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

        # The BUILT app, when there is one.
        #
        # index.html in the repo root loads /src/main.tsx, which only a
        # bundler can serve. For as long as the legacy app existed that
        # did not matter; once it was retired, this helper went on
        # handing out the raw file, the browser received TypeScript it
        # could not run, and the documented "just double-click
        # start_waveform.bat, no Node needed" route showed a blank page.
        # Nothing tested it, because every test either drove Vite or
        # called the API directly.
        #
        # `npm run build` writes dist/. Serve the page and its hashed
        # assets from there when it exists; everything else -- the VHDL,
        # visuals.js, the waveforms -- still comes from the repo, so
        # there is one copy of each and the RUN button compiles what the
        # page shows.
        if rel == "index.html" or rel.startswith("assets/"):
            cand = os.path.normpath(os.path.join(DIST_DIR, rel))
            if cand.startswith(DIST_DIR + os.sep) and os.path.isfile(cand):
                return cand
            if rel == "index.html":
                return NOT_BUILT            # sentinel: explain, do not serve raw TS
        if _is_private(rel):
            return None
        full = os.path.normpath(os.path.join(ROOT, rel))
        if not full.startswith(ROOT + os.sep) and full != ROOT:
            return None
        return full

    def _guard(self, post=False):
        """True if the request may proceed; otherwise a 403 has been sent."""
        ok, why = request_allowed(self.headers.get("Host"), self.headers.get("Origin"))
        if ok and post:
            ctype = (self.headers.get("Content-Type") or "").split(";", 1)[0].strip().lower()
            if ctype != "application/json":
                ok, why = False, "POST bodies must be sent as application/json"
        if not ok:
            sys.stderr.write("  refused %s %s: %s\n" % (self.command, self.path, why))
            self._send_json({"error": "Refused: %s." % why}, 403)
        return ok

    def do_OPTIONS(self):
        # A preflight is only ever sent by a cross-origin page. Never
        # approve one: no Access-Control-Allow-* headers, ever.
        self._send_json({"error": "Cross-origin requests are not accepted."}, 403)

    def _sim_path(self, url_path):
        """Map /sim/<name> to a file in WORK_DIR. Basenames only.

        Held to the same rule as _safe_path and for the same reason:
        this process can execute simulators and is reachable by any tab
        in the browser. A leading component of "sim/" must not become a
        second, laxer way to read the disk, so anything with a separator
        or a parent reference is refused outright rather than
        normalised. Nothing legitimate needs one -- every artifact this
        serves sits directly in WORK_DIR.
        """
        rel = url_path.split("?", 1)[0]
        name = rel[len("/sim/"):]
        if not name or "/" in name or "\\" in name or name.startswith("."):
            return None
        full = os.path.normpath(os.path.join(WORK_DIR, name))
        if os.path.dirname(full) != os.path.normpath(WORK_DIR):
            return None
        return full

    # -- routes -----------------------------------------------------------
    def do_GET(self):
        if not self._guard():
            return
        if self.path.startswith("/api/ping"):
            return self._send_json({
                "ok": True,
                "vivado": bool(self.settings) or vivado_available_on_path(),
                "ghdl": bool(self.ghdl),
                "backend": self.backend,
                "settings": self.settings,
                "exercises": len(load_exercises()),
            })

        if self.path.startswith("/api/exercises"):
            return self._send_json(load_exercises())

        if self.path.startswith("/api/progress"):
            return self._do_progress_get()

        if self.path.startswith("/sim/"):
            full = self._sim_path(self.path)
        else:
            full = self._safe_path(self.path)
        if full is NOT_BUILT:
            body = NOT_BUILT_PAGE.encode("utf-8")
            self.send_response(503)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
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
            ".svg": "image/svg+xml",
            ".woff2": "font/woff2",
            # VCDs live in .sim_work/ and are fetched by the waveform viewer.
            ".vcd": "text/plain; charset=utf-8",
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

    def _do_save(self):
        """Write an edited VHDL file back to disk.

        THIS IS THE ONE ENDPOINT THAT MODIFIES THE USER'S FILES, so the
        allowlist is tighter than /api/run's, not looser. A path is never
        taken on trust: the request names an exercise key, and the file
        must be one of the files THAT EXERCISE ALREADY DECLARES in
        exercises.json. Anything else is refused.

        That means the set of writable paths is fixed by a generated
        manifest, not by the request. A page cannot invent a path,
        traverse out of the tree, or reach a file belonging to a
        different exercise -- the checks below are belt and braces on top
        of a membership test that has already settled it.
        """
        payload, err = self._read_payload()
        if err:
            return self._send_json({"error": err}, 400)

        content = payload.get("content")
        if not isinstance(content, str):
            return self._send_json({"error": "`content` must be a string."}, 400)
        if len(content.encode("utf-8")) > MAX_SOURCE_BYTES:
            return self._send_json(
                {"error": "File too large (limit %d KB)." % (MAX_SOURCE_BYTES // 1024)}, 400)

        full, want, bad = self._resolve_editable(payload)
        if bad:
            return self._send_json(bad, 400)
        if not os.path.isfile(full):
            return self._send_json({"error": "No such file: %s" % want}, 400)

        # Keep a one-time pristine copy the first time a file is edited, so
        # "revert to original" works even for someone not using git.
        backup = full + ".orig"
        try:
            if not os.path.exists(backup):
                shutil.copy2(full, backup)
            with open(full, "w", encoding="utf-8", newline="\n") as fh:
                fh.write(content)
        except OSError as e:
            return self._send_json({"error": "Could not write %s: %s" % (want, e)}, 500)

        sys.stderr.write("  saved %s (%d bytes)\n" % (want, len(content)))
        return self._send_json({
            "ok": True,
            "file": want.replace("\\", "/"),
            "bytes": len(content.encode("utf-8")),
            "hasBackup": os.path.exists(backup),
        })

    def _resolve_editable(self, payload):
        """Shared allowlist for the two endpoints that touch source files.

        Returns (full_path, rel_path, None) or (None, None, error_dict).
        """
        key = payload.get("key")
        rel = payload.get("file")
        exercises = load_exercises()
        if not isinstance(key, str) or key not in exercises:
            return None, None, {"error": "Unknown exercise key."}
        if not isinstance(rel, str):
            return None, None, {"error": "`file` must be a string."}

        allowed = {os.path.normpath(f) for f in exercises[key]["files"]}
        want = os.path.normpath(rel.replace("\\", "/"))
        if want not in allowed:
            return None, None, {
                "error": "That file is not part of exercise '%s'. Editable files: %s"
                         % (key, ", ".join(sorted(allowed)))}

        full = os.path.normpath(os.path.join(ROOT, want))
        if not full.startswith(ROOT + os.sep):
            return None, None, {"error": "Refusing to touch a file outside the project."}
        if os.path.splitext(full)[1].lower() != ".vhd":
            return None, None, {"error": "Only .vhd files are editable."}
        return full, want, None

    def _do_revert(self):
        """Restore the pristine copy taken before the first edit."""
        payload, err = self._read_payload()
        if err:
            return self._send_json({"error": err}, 400)
        full, want, bad = self._resolve_editable(payload)
        if bad:
            return self._send_json(bad, 400)

        backup = full + ".orig"
        if not os.path.exists(backup):
            return self._send_json(
                {"error": "No original on file for %s — it hasn't been edited here." % want}, 400)

        # Keep what is being thrown away.
        #
        # Revert is one click, has no confirmation, and restores a
        # skeleton whose whole purpose is to contain none of your work.
        # It destroyed a half-adder someone had just written -- they were
        # looking at the wrong file because of a UI bug, pressed discard
        # to clear it, and lost an answer that had nothing to do with the
        # file on screen. The .orig was no help: by definition it is the
        # blank version.
        #
        # A revert is now recoverable. The discarded text goes to
        # <file>.discarded, overwritten each time, which is enough to
        # undo the mistake anyone actually makes -- discarding once, then
        # realising. Gitignored, like the other local artefacts.
        discarded = None
        try:
            if os.path.exists(full):
                current = open(full, encoding="utf-8", errors="replace").read()
                pristine = open(backup, encoding="utf-8", errors="replace").read()
                if current.strip() and current != pristine:
                    with open(full + ".discarded", "w", encoding="utf-8",
                              newline="\n") as fh:
                        fh.write(current)
                    discarded = want.replace("\\", "/") + ".discarded"
        except OSError:
            # Never let the safety net stop the operation the user asked
            # for -- just report that there is no net this time.
            discarded = None

        try:
            shutil.copy2(backup, full)
            content = open(full, encoding="utf-8").read()
        except OSError as e:
            return self._send_json({"error": "Could not restore %s: %s" % (want, e)}, 500)

        sys.stderr.write("  reverted %s%s\n"
                         % (want, " (previous saved to .discarded)" if discarded else ""))
        return self._send_json({"ok": True, "file": want.replace("\\", "/"),
                                "content": content, "discarded": discarded})

    def _read_payload(self):
        # Validated before use: int("abc") raised inside the handler thread,
        # and a NEGATIVE length passed the size check and became
        # rfile.read(-1), which blocks until the client hangs up.
        raw = (self.headers.get("Content-Length") or "0").strip()
        if not raw.isdigit():
            return None, "Missing or invalid Content-Length."
        length = int(raw)
        if length > MAX_BODY_BYTES:
            return None, "Request body too large."
        try:
            return json.loads(self.rfile.read(length) or b"{}"), None
        except ValueError:
            return None, "Malformed JSON body."

    def _do_progress_get(self):
        try:
            with open(PROGRESS_PATH, "r", encoding="utf-8") as f:
                doc = json.load(f)
        except (IOError, OSError):
            # No file yet is the normal first-run case, not an error.
            return self._send_json({"version": 2, "savedAt": None, "modules": {}})
        except ValueError as exc:
            # Corrupt file: say so rather than returning {} and letting the
            # app quietly conclude there was no progress to restore.
            return self._send_json(
                {"error": "progress.json is not valid JSON (%s)" % exc}, 500)
        if not isinstance(doc, dict) or not isinstance(doc.get("modules"), dict):
            return self._send_json({"error": "progress.json has an unexpected shape"}, 500)
        return self._send_json(doc)

    def _do_progress_post(self):
        payload, err = self._read_payload()
        if err:
            return self._send_json({"error": err}, 400)
        modules = payload.get("modules")
        if not isinstance(modules, dict):
            return self._send_json({"error": "expected {\"modules\": {...}}"}, 400)

        doc = {
            "version": 2,
            "savedAt": time.strftime("%Y-%m-%dT%H:%M:%S"),
            "modules": modules,
        }
        # Write to a temp file and rename. A half-written progress.json is
        # worse than none: it would parse-fail on next load and look like
        # the course had been reset. os.replace is atomic on both POSIX and
        # Windows, which matters here because the folder is OneDrive-synced
        # and can be touched mid-write.
        # One writer at a time: two tabs saving together used to share this
        # temp file, and on Windows os.replace fails while the other thread
        # still has it open -- a lost write reported as a 500.
        tmp = PROGRESS_PATH + ".tmp"
        try:
            with _PROGRESS_LOCK:
                with open(tmp, "w", encoding="utf-8") as f:
                    json.dump(doc, f, indent=2)
                os.replace(tmp, PROGRESS_PATH)
        except (IOError, OSError) as exc:
            try:
                os.remove(tmp)
            except OSError:
                pass
            return self._send_json({"error": "could not write progress: %s" % exc}, 500)
        return self._send_json(
            {"ok": True, "savedAt": doc["savedAt"], "modules": len(modules)})

    def do_POST(self):
        if not self._guard(post=True):
            return
        if self.path.startswith("/api/progress"):
            return self._do_progress_post()
        if self.path.startswith("/api/save"):
            return self._do_save()
        if self.path.startswith("/api/revert"):
            return self._do_revert()
        if not self.path.startswith("/api/run"):
            self.send_error(404, "Not found")
            return

        payload, err = self._read_payload()
        if err:
            return self._send_json({"error": err}, 400)

        key = payload.get("key")
        gui = bool(payload.get("gui"))
        waveform = bool(payload.get("waveform"))

        # THE allowlist check. Only a known key is ever accepted — never a
        # command, path or entity name supplied by the page. Read through
        # load_exercises() so a manifest edited since startup is seen.
        exercises = load_exercises()
        if not isinstance(key, str) or key not in exercises:
            return self._send_json(
                {"error": "Unknown exercise key '%s'. The helper only runs "
                          "exercises listed in exercises.json, and it re-reads "
                          "that file when it changes — so if you just added "
                          "this one, check the key spelling." % key}, 400)

        if not self.backend:
            return self._send_json({
                "verdict": "error",
                "transcript":
                    "No VHDL simulator was found on this machine.\n\n"
                    "Install either one:\n\n"
                    "  Vivado (what this course targets; large, needs an AMD account)\n"
                    "    * create waveform_config.json next to index.html containing:\n"
                    '        {"vivado_settings": "C:\\\\Xilinx\\\\Vivado\\\\2025.1\\\\settings64.bat"}\n'
                    "    * or set WAVEFORM_VIVADO_SETTINGS\n"
                    "    * or start the helper from a shell that already has Vivado on PATH\n\n"
                    "  GHDL (free, ~30 MB; every exercise here is verified against it)\n"
                    "    * Windows : winget install ghdl.ghdl.ucrt64.mcode\n"
                    "                then open a NEW terminal -- winget adds it to PATH\n"
                    "                for shells started afterwards, not this one\n"
                    "    * macOS   : brew install ghdl\n"
                    "    * Linux   : apt install ghdl\n"
                    "    If it lands somewhere unusual, name it instead:\n"
                    '        {"ghdl": "C:\\\\path\\\\to\\\\ghdl.exe"} in waveform_config.json\n'
                    "    then restart this helper.\n",
                "passes": 0, "fails": 0, "returncode": -1, "seconds": 0,
            })

        entry = exercises[key]
        sys.stderr.write("  running %s (top=%s) [%s]%s%s\n"
                         % (key, entry["top"], self.backend,
                            " [GUI]" if gui else "", " [wave]" if waveform else ""))
        result = run_exercise(entry, self.settings, gui=gui, waveform=waveform,
                              backend=self.backend, ghdl=self.ghdl, vcd=self.vcd,
                              entry_key=key)
        result["key"] = key
        sys.stderr.write("    -> %s in %.1fs%s\n" % (
            result["verdict"], result["seconds"],
            "  (vcd %.0f kB)" % (result["vcdBytes"] / 1024.0) if result.get("vcdBytes") else ""))
        return self._send_json(result)


def _interesting(transcript, limit=30):
    """The lines of a transcript that say WHY it failed.

    The first 25 lines of an xsim run are always the same build banner,
    so printing them told us nothing at all about a design that compiled
    and then failed its checks -- which is most failures. This keeps the
    lines that carry a verdict, plus the tail, which is where the summary
    lives.
    """
    keep = re.compile(r"\bFAIL\b|\bERROR\b|\bError\b|Fatal|\bWarning\b"
                      r"|TESTS FAILED|ALL TESTS PASSED|note:")
    lines = [l.rstrip() for l in transcript.splitlines()]
    hits = [l for l in lines if keep.search(l)]
    if not hits:
        # Nothing matched: the run probably died early, so the head is
        # genuinely the useful part after all.
        return lines[:limit]
    out = hits[:limit]
    tail = [l for l in lines[-4:] if l and l not in out]
    return out + (["    ..."] + tail if tail else [])



# ----------------------------------------------------------------------------
# The run journal
# ----------------------------------------------------------------------------

JOURNAL_PATH = os.path.join(ROOT, "run_log.jsonl")
JOURNAL_MAX_BYTES = 20 * 1024 * 1024
JOURNAL_MAX_TRANSCRIPT = 64 * 1024


def journal(key, result):
    """Append one line per simulation: what ran, and what it said.

    Every diagnosis in this project has turned on a transcript. The SPI
    failure was only pinned from the exact failing cycle numbers; two
    wrong guesses about the GHDL mock evaporated the moment its output
    was printed. Until now those transcripts went to the browser and
    were discarded, so "M13 was doing something odd on Thursday" was a
    memory test rather than a question with an answer.

    Full transcripts are kept, not just the verdict lines. The line that
    explains a failure is regularly one nobody thought to keep: the
    m20 skeleton's real problem was a VRFC error four lines above the
    first FAIL, and the m25 testbench's nine errors were all downstream
    of the first.

    JSON Lines, so it stays appendable and readable without loading the
    whole file. Local and gitignored -- this is a record of your work,
    not the repo's.
    """
    try:
        rec = {
            "ts": time.strftime("%Y-%m-%dT%H:%M:%S"),
            "key": key,
            "verdict": result.get("verdict"),
            "passes": result.get("passes", 0),
            "fails": result.get("fails", 0),
            "seconds": result.get("seconds"),
            "backend": result.get("backend"),
            "returncode": result.get("returncode"),
            "transcript": (result.get("transcript") or "")[:JOURNAL_MAX_TRANSCRIPT],
        }
        # Rotate rather than grow without bound. One generation back is
        # plenty: the value here is recent history, and a stale journal
        # is worth less than the disk it sits on.
        try:
            if os.path.getsize(JOURNAL_PATH) > JOURNAL_MAX_BYTES:
                os.replace(JOURNAL_PATH, JOURNAL_PATH + ".1")
        except OSError:
            pass
        with open(JOURNAL_PATH, "a", encoding="utf-8") as fh:
            fh.write(json.dumps(rec) + "\n")
    except Exception:
        # A journal must never be able to break a run. If it cannot be
        # written -- read-only dir, disk full, sync lock -- the
        # simulation still happened and its result is still valid.
        pass


def read_journal(limit=None):
    out = []
    try:
        with open(JOURNAL_PATH, encoding="utf-8") as fh:
            for line in fh:
                line = line.strip()
                if not line:
                    continue
                try:
                    out.append(json.loads(line))
                except ValueError:
                    continue
    except OSError:
        return []
    return out[-limit:] if limit else out


def solution_for(path):
    """The reference solution that replaces a coursework skeleton.

    modules/NN-x/coursework/coursework_skeleton.vhd
      -> modules/NN-x/solutions/coursework_solution.vhd

    Mechanical for all 37 coursework exercises, checked.
    """
    return (path.replace("/coursework/", "/solutions/")
                .replace("\\coursework\\", "\\solutions\\")
                .replace("_skeleton.vhd", "_solution.vhd"))


def run_all(settings, ghdl, backend, only=None, include_skeletons=False,
            waveform=False, solutions=False):
    """Compile and run every exercise, and print a table of what happened.

    WHY THIS EXISTS
    ---------------
    `npm run check` verifies that every file, exercise, visual and
    checklist a module references actually resolves. It does not compile
    a single line of VHDL, because it has no simulator.

    That gap was not theoretical. Seventeen testbenches carried an em
    dash inside a `report` string -- a hard analyser error -- and sat in
    the tree for months, some of them since the original twenty modules,
    because nobody had happened to run those particular exercises. The
    ASCII check now catches that specific mistake. It cannot catch the
    next one.

    "It compiles" is a property of the files you have actually compiled,
    and there are 81 exercises here. This runs all of them.

    Coursework skeletons are SKIPPED by default: they are deliberately
    incomplete, so failing is their correct behaviour and including them
    would bury the real failures in expected ones. Pass --skeletons to
    include them anyway -- worth doing once, since a skeleton that fails
    to ELABORATE is a broken exercise rather than an unfinished one.
    """
    # Handler.exercises is only populated by the request path, so read the
    # manifest directly rather than relying on the server having started.
    exercises = load_exercises(force=True)
    keys = sorted(exercises)
    if only:
        # Comma-separated, so the exercises one tool needs can be named in
        # a single command. `npm run verify:analysis` reads eight VCDs
        # spread over four modules; capturing them by hand meant seven
        # visits through the app at ~50s each, and no way to script it.
        wanted = [s.strip() for s in only.split(",") if s.strip()]
        keys = [k for k in keys if any(w in k for w in wanted)]

    skipped = []
    if solutions:
        # Run each coursework testbench against the REFERENCE SOLUTION
        # instead of the skeleton, and expect it to pass.
        #
        # Nothing has ever compiled these. exercises.json names the
        # skeleton, because that is what the learner edits, so the 34
        # solution files are referenced by no exercise -- and
        # `npm run check` only verifies files that ARE referenced. They
        # are the answers a learner checks their own work against, which
        # makes a wrong one worse than a wrong exercise: it teaches the
        # mistake with authority.
        keys = [k for k in keys
                if any("skeleton" in f for f in exercises[k].get("files", []))]
    elif not include_skeletons:
        kept = []
        for k in keys:
            files = exercises[k].get("files", [])
            if any("coursework_skeleton" in f or "coursework2_skeleton" in f
                   for f in files):
                skipped.append(k)
            else:
                kept.append(k)
        keys = kept

    print("=" * 74)
    what = "coursework SOLUTION(s)" if solutions else "exercise(s)"
    print(" Running %d %s on the %s backend" % (len(keys), what, backend))
    if solutions:
        print(" Each coursework testbench, against its reference answer "
              "instead of the skeleton.")
        print(" These files are referenced by no exercise, so nothing else "
              "ever compiles them.")
    if skipped:
        print(" Skipping %d coursework skeleton(s) -- pass --skeletons to include"
              % len(skipped))
    print("=" * 74)

    results = []
    t_start = time.time()
    for i, key in enumerate(keys, 1):
        entry = exercises[key]
        if solutions:
            # Swap the skeleton for its solution. A copy, so the manifest
            # in memory is untouched and nothing is written to disk --
            # the learner's own edits to the skeleton are not involved.
            entry = dict(entry, files=[solution_for(f) if "skeleton" in f else f
                                       for f in entry["files"]])
        # Announce BEFORE running, and flush. The first version printed
        # only on completion, so an exercise that hung showed nothing at
        # all and looked like the whole sweep had frozen -- with no way
        # to tell which key was responsible.
        sys.stdout.write("     [%2d/%2d] %-34s running... " % (i, len(keys), key))
        sys.stdout.flush()
        t0 = time.time()
        try:
            out = run_exercise(entry, settings, gui=False, waveform=waveform,
                               backend=backend, ghdl=ghdl, vcd=waveform,
                               entry_key=key)
            verdict = out.get("verdict", "unknown")
            passes = out.get("passes", 0)
            fails = out.get("fails", 0)
            transcript = out.get("transcript", "")
        except Exception as exc:              # a broken entry shouldn't stop the sweep
            verdict, passes, fails = "error", 0, 0
            transcript = "helper raised: %r" % (exc,)
        dt = time.time() - t0

        mark = {"pass": "ok  ", "ran ": "ran ", "ran": "ran ",
                "fail": "FAIL", "error": "ERR ",
                "unknown": "?   "}.get(verdict, "?   ")
        # \r rewrites the "running..." line in place.
        if verdict == "ran":
            # No pass/fail columns for these -- there is nothing to count,
            # and printing "0 pass 0 fail" made a healthy run look broken.
            print("\r%s [%2d/%2d] %-34s %-20s %5.1fs"
                  % (mark, i, len(keys), key, "no assertions", dt))
        else:
            print("\r%s [%2d/%2d] %-34s %2d pass %2d fail  %5.1fs"
                  % (mark, i, len(keys), key, passes, fails, dt))
        sys.stdout.flush()
        results.append((key, verdict, passes, fails, transcript))

    bad = [r for r in results if r[1] not in ("pass", "ran")]
    ran = [r for r in results if r[1] == "ran"]
    print("-" * 74)
    print(" %d of %d passed in %.0fs" % (len(results) - len(bad), len(results),
                                         time.time() - t_start))
    if ran:
        print(" (%d of those are stimulus sweeps with no assertions by design:"
              " %s)" % (len(ran), ", ".join(r[0] for r in ran)))

    if bad:
        print("\n" + "=" * 74)
        print(" FAILURES -- the lines that carry a verdict (full text in the file)")
        print("=" * 74)
        for key, verdict, _p, _f, transcript in bad:
            print("\n--- %s (%s) " % (key, verdict) + "-" * (60 - len(key)))
            for line in _interesting(transcript):
                print("    " + line)
    if bad:
        log = os.path.join(ROOT, "run_all_failures.txt")
        try:
            with open(log, "w", encoding="utf-8") as fh:
                for key, verdict, p, f, transcript in bad:
                    fh.write("=" * 70 + "\n")
                    fh.write("%s  (%s, %d pass, %d fail)\n" % (key, verdict, p, f))
                    fh.write("=" * 70 + "\n")
                    fh.write(transcript.rstrip() + "\n\n")
            print("\n Full transcripts written to run_all_failures.txt")
        except OSError as exc:
            print("\n (could not write run_all_failures.txt: %s)" % exc)

    if skipped:
        print("\n Skeletons not run: " + ", ".join(skipped))

    return 1 if bad else 0



def show_journal(limit, want_key=None):
    """What has been run, and what it said.

    The point is not the list. It is the pattern the list makes visible:
    an exercise you have run eleven times is telling you something the
    eleventh transcript on its own cannot, and it is usually that the
    EXERCISE is unclear rather than that you are.
    """
    rows = read_journal(None if limit == 0 else limit)
    if not rows:
        print("No runs recorded yet. The journal fills up as you use the app;")
        print("every RUN SIMULATION press appends one line to run_log.jsonl.")
        return 0

    if want_key:
        hits = [r for r in rows if r.get("key") == want_key]
        if not hits:
            print("No run of %r in the journal." % want_key)
            return 1
        r = hits[-1]
        print("=" * 74)
        print(" %s   %s   %s" % (r["ts"], r["key"], r["verdict"]))
        print("=" * 74)
        print(r.get("transcript") or "(no transcript recorded)")
        return 0

    all_rows = read_journal(None)
    print("=" * 74)
    print(" Last %d of %d recorded runs" % (len(rows), len(all_rows)))
    print("=" * 74)
    mark = {"pass": "ok  ", "ran": "ran ", "fail": "FAIL",
            "error": "ERR ", "unknown": "?   "}
    for r in rows:
        print(" %s %s  %-28s %2d pass %2d fail  %5.1fs"
              % (mark.get(r.get("verdict"), "?   "), r["ts"], r.get("key", "?"),
                 r.get("passes", 0), r.get("fails", 0), r.get("seconds") or 0))

    # The bit worth having: where you are spending your time.
    from collections import Counter
    runs = Counter(r.get("key") for r in all_rows)
    fails = Counter(r.get("key") for r in all_rows
                    if r.get("verdict") in ("fail", "error"))
    stuck = [(k, runs[k], fails[k]) for k in fails
             if fails[k] >= 3 and runs[k] >= 3]
    stuck.sort(key=lambda t: -t[2])
    if stuck:
        print("-" * 74)
        print(" Run repeatedly without passing -- worth a look:")
        for k, n, f in stuck[:8]:
            last = [r for r in all_rows if r.get("key") == k][-1]
            print("   %-28s %2d runs, %2d failed   last: %s"
                  % (k, n, f, last["ts"]))
        print()
        print(" For the full text of one:")
        print("   python tools\\waveform_server.py --journal --journal-transcript %s"
              % stuck[0][0])
    return 0


# ----------------------------------------------------------------------------
# Keeping dist/ current in a development checkout
# ----------------------------------------------------------------------------
#
# This helper serves the BUILT page. In a release that is fixed. In the
# author's own checkout it goes stale: after a `git pull`, or after editing
# content, the desktop shortcut would keep opening yesterday's course, with
# nothing on screen to say so. So, when this is a development checkout (it
# has package.json and an installed vite) and any page source is newer than
# dist/index.html, rebuild once before serving. A release has neither, so
# nothing here runs there.

BUILD_INPUTS = ["src", "modules", "index.html", "visuals.js", "styles.css",
                "vite.config.ts", "package.json"]


def _vite_installed(root):
    bin_dir = os.path.join(root, "node_modules", ".bin")
    return any(os.path.exists(os.path.join(bin_dir, n)) for n in ("vite", "vite.cmd"))


def build_stale_reason(root=None):
    """Why dist/ needs rebuilding, or None if it does not (or cannot be)."""
    root = root or ROOT
    if not (os.path.isfile(os.path.join(root, "package.json")) and _vite_installed(root)):
        return None                                  # a release, or no npm install
    built = os.path.join(root, "dist", "index.html")
    if not os.path.isfile(built):
        return "there is no build yet"
    t = os.path.getmtime(built)
    for rel in BUILD_INPUTS:
        p = os.path.join(root, rel)
        if os.path.isfile(p):
            if os.path.getmtime(p) > t:
                return "%s changed" % rel
            continue
        for base, _dirs, names in os.walk(p):
            for n in names:
                if rel == "modules" and not n.endswith(".vhd"):
                    continue
                if os.path.getmtime(os.path.join(base, n)) > t:
                    return "%s changed" % os.path.relpath(os.path.join(base, n), root).replace("\\", "/")
    return None


def rebuild_if_stale():
    why = build_stale_reason()
    if not why:
        return
    npm = (shutil.which("npm.cmd") if IS_WINDOWS else None) or shutil.which("npm")
    if not npm:
        print(" The page sources are newer than dist/ (%s), but npm was not found;" % why)
        print(" serving the existing build. Run `npm run build` to update it.")
        return
    print(" Rebuilding the page first (%s) -- about 15 seconds..." % why)
    r = subprocess.run([npm, "run", "build", "--silent"], cwd=ROOT,
                       stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
    if r.returncode != 0:
        print(" The build FAILED, so the previous build is served. Last lines:")
        for line in (r.stderr or "").strip().splitlines()[-8:]:
            print("   " + line)
    else:
        print(" Rebuilt.")


class HelperServer(ThreadingHTTPServer):
    """ThreadingHTTPServer that refuses to share its port on Windows.

    http.server sets SO_REUSEADDR. On Linux that only lets a restart skip
    TIME_WAIT; on Windows it lets a SECOND process bind a port another is
    already listening on. Double-clicking the desktop shortcut twice
    therefore started two helpers on one port, each receiving some of the
    requests -- found by the test for exactly that case, which expected
    the second launch to fail to bind and it never did.
    """
    allow_reuse_address = not IS_WINDOWS
    daemon_threads = True


def _helper_already_running(port):
    """True if a Waveform helper (not some other program) answers on port."""
    import urllib.request
    try:
        with urllib.request.urlopen("http://127.0.0.1:%d/api/ping" % port, timeout=3) as r:
            return r.status == 200 and json.load(r).get("ok") is True \
                and "WaveformHelper" in (r.headers.get("Server") or "")
    except Exception:
        return False


def main():
    ap = argparse.ArgumentParser(description="Local helper for the Waveform VHDL & DSP Academy app.")
    ap.add_argument("--port", type=int, default=8756)
    ap.add_argument("--no-browser", action="store_true")
    ap.add_argument("--vivado-settings", default=None,
                    help='path to settings64.bat, or "none" to skip it and '
                         "use whatever is already on PATH")
    ap.add_argument("--ghdl", default=None, help="path to a ghdl executable")
    ap.add_argument("--backend", choices=["vivado", "ghdl"], default=None,
                    help="force a simulator instead of auto-detecting")
    ap.add_argument("--no-vcd", action="store_true",
                    help="skip VCD capture (use if the extra Tcl upsets your xsim)")
    ap.add_argument("--run-all", action="store_true",
                    help="compile and run every exercise, print a table, and exit")
    ap.add_argument("--only", default=None,
                    help="with --run-all, only keys containing this substring "
                         "(comma-separated for several)")
    ap.add_argument("--waveform", action="store_true",
                    help="with --run-all, capture a VCD for each exercise. "
                         "Slower, but it is what `npm run verify:analysis` "
                         "reads -- otherwise those have to be run one at a "
                         "time through the app")
    ap.add_argument("--journal", nargs="?", const=25, type=int, default=None,
                    metavar="N",
                    help="print the last N simulation runs and what they said, "
                         "then exit. Use --journal 0 for the whole history")
    ap.add_argument("--journal-transcript", default=None, metavar="KEY",
                    help="with --journal, print the FULL transcript of the most "
                         "recent run of KEY")
    ap.add_argument("--solutions", action="store_true",
                    help="run each coursework testbench against its reference "
                         "SOLUTION instead of the skeleton, and expect a pass. "
                         "Nothing else compiles those files")
    ap.add_argument("--skeletons", action="store_true",
                    help="with --run-all, include coursework skeletons (they are "
                         "meant to fail until you fill them in)")
    ap.add_argument("--no-rebuild", action="store_true",
                    help="in a development checkout, serve dist/ as it is even "
                         "if the sources are newer")
    args = ap.parse_args()

    if not os.path.exists(EXERCISES_PATH):
        print("ERROR: exercises.json is missing. Run:  python tools/sync_exercises.py")
        return 1
    load_exercises(force=True)
    Handler.settings = find_vivado_settings(args.vivado_settings)
    Handler.ghdl = find_ghdl(args.ghdl)
    Handler.backend = choose_backend(Handler.settings, Handler.ghdl, args.backend)
    Handler.vcd = not args.no_vcd and config_value("vcd", True) is not False

    if args.journal is not None:
        return show_journal(args.journal, args.journal_transcript)

    if args.run_all:
        if Handler.backend is None:
            print("ERROR: no simulator found. Install Vivado or pass --ghdl.")
            return 1
        return run_all(Handler.settings, Handler.ghdl, Handler.backend,
                       only=args.only, include_skeletons=args.skeletons,
                       waveform=args.waveform, solutions=args.solutions)

    url = "http://127.0.0.1:%d/" % args.port
    if not args.no_rebuild and not _helper_already_running(args.port):
        rebuild_if_stale()
    print("=" * 66)
    print(" Waveform — VHDL & DSP Academy : local helper")
    print("=" * 66)
    print(" Serving   : %s" % ROOT)
    print(" URL       : %s" % url)
    # load_exercises(), not Handler.exercises. The latter is a class
    # attribute that nothing ever assigns -- every request path calls
    # load_exercises() directly so it picks up a manifest edited since
    # startup -- so this banner read an empty dict and announced
    # "Exercises : 0 runnable" on every launch, while RUN buttons worked
    # perfectly. A startup line that contradicts the software's actual
    # behaviour is worse than no line at all.
    print(" Exercises : %d runnable" % len(load_exercises()))
    if Handler.settings:
        print(" Vivado    : %s" % Handler.settings)
    elif vivado_available_on_path():
        print(" Vivado    : found on PATH")
    else:
        print(" Vivado    : not found")
    print(" GHDL      : %s" % (Handler.ghdl or "not found"))
    if Handler.backend:
        print(" Simulator : %s%s" % (Handler.backend, "  (+VCD capture)" if Handler.vcd else ""))
    else:
        print(" Simulator : NONE FOUND — the app still works, but RUN buttons")
        print("             will explain how to install one.")
    print("-" * 66)
    print(" Leave this window open while you use the app. Ctrl+C to stop.")
    print("=" * 66)

    try:
        httpd = HelperServer(("127.0.0.1", args.port), Handler)
    except OSError as e:
        # The commonest cause by far is this helper, already running: the
        # desktop shortcut double-clicked twice, or a window left open
        # behind others. Then the right response is to open the app, not
        # to show an error and wait for a key press.
        if _helper_already_running(args.port):
            print("\nWaveform is already running on port %d -- opening it." % args.port)
            if not args.no_browser:
                webbrowser.open(url)
            return 0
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
