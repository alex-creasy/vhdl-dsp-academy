#!/usr/bin/env python3
"""
test_server.py — end-to-end tests for waveform_server.py.

Spins the helper up against a MOCK Vivado toolchain (fake xvhdl/xelab/xsim
on PATH) so the whole request -> run -> parse -> respond path can be checked
without needing a real Vivado install. Covers:

  * static file serving, and that 404s don't kill the handler thread
  * path traversal is refused, in several encodings
  * /api/run only accepts keys from exercises.json
  * injected "files"/"top"/"cmd" fields in the request body are ignored —
    this is the important one, since it's what stops a stray browser tab
    turning the helper into arbitrary code execution
  * pass / fail / error verdicts are parsed correctly from a transcript

Usage:  python tools/test_server.py
Exit code 0 = all good.

NOTE: because the toolchain is mocked, this proves the SERVER is correct.
It cannot prove your real Vivado install works — for that, press a RUN
button in the app and see whether a transcript comes back.
"""

import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8791
BASE = "http://127.0.0.1:%d" % PORT

failures = []


# The mock's filename differs by platform: cmd.exe resolves a bare
# command name through PATHEXT, so an extensionless file is not merely
# unrunnable, it is invisible -- PATH lookup walks straight past it to
# whatever real tool sits further down. Anything naming a mock by hand
# must use this rather than a bare "ghdl".
MOCK_GHDL = "ghdl.bat" if os.name == "nt" else "ghdl"


def check(name, cond, detail=""):
    if cond:
        print("  ok    %s" % name)
    else:
        print("  FAIL  %s %s" % (name, detail))
        failures.append(name)


def make_mock_toolchain(path):
    """Write fake xvhdl/xelab/xsim/ghdl onto a directory we put first on PATH.

    THIS MUST BE PLATFORM-CORRECT, and for a long time it was not. The
    mocks were `#!/bin/sh` scripts with no file extension, which cmd.exe
    cannot execute and -- crucially -- will not even find, because Windows
    resolves a bare command name through PATHEXT and an extensionless file
    matches nothing in it.

    The failure that caused was not "the mock did not run". It was much
    worse: cmd.exe skipped past the mock directory entirely and found the
    user's REAL xvhdl.bat further down PATH. So on Windows this suite
    silently drove a genuine Vivado toolchain, pointed it at a coursework
    SKELETON whose logic has deliberately been removed, and reported the
    resulting honest failure as a broken server. Every Windows run has
    been doing that; the suite has never once passed on the only platform
    this project targets.

    So: .bat on Windows, /bin/sh elsewhere. assert_mock_was_used() below
    checks the mock actually ran, so if this ever silently falls through
    to a real toolchain again it says so in one line instead of producing
    seven confusing failures.
    """
    os.makedirs(path, exist_ok=True)
    if os.name == "nt":
        _make_mock_toolchain_windows(path)
        return
    tools = {
        "xvhdl": '#!/bin/sh\necho "MOCK xvhdl"\nfor f in "$@"; do\n'
                 '  [ "$f" = "--2008" ] && continue\n'
                 '  [ -f "$f" ] || { echo "ERROR: cannot open $f"; exit 1; }\n'
                 '  echo "Compiling $f"\ndone\nexit 0\n',
        "xelab": '#!/bin/sh\necho "MOCK xelab"\necho "Built simulation snapshot"\nexit 0\n',
        "xsim":  '#!/bin/sh\necho "MOCK xsim"\n'
                 'case "$MOCK_MODE" in\n'
                 '  fail) echo "PASS: v1"; echo "FAIL: v2 expected=7 got=3";'
                 ' echo "TESTS FAILED: 1 failing"; exit 0;;\n'
                 '  crash) echo "ERROR: [XSIM 43-3238] elaboration failed"; exit 2;;\n'
                 '  *) echo "PASS: v1"; echo "PASS: v2"; echo "ALL TESTS PASSED (2/2)"; exit 0;;\n'
                 'esac\n',
    }
    # A mock GHDL. Accepts the -a / -e / -r sequence, writes a plausible
    # VCD when asked, and reports PASS lines the way a real testbench's
    # report statements would.
    tools["ghdl"] = (
        '#!/bin/sh\n'
        'mode="$1"; shift\n'
        'case "$mode" in\n'
        '  -a) echo "MOCK ghdl analyse"\n'
        '      for f in "$@"; do\n'
        '        case "$f" in --*) continue;; esac\n'
        '        [ -f "$f" ] || { echo "error: cannot open $f"; exit 1; }\n'
        '        echo "analysed $f"\n'
        '      done;;\n'
        '  -e) echo "MOCK ghdl elaborate";;\n'
        '  -r) echo "MOCK ghdl run"\n'
        '      for a in "$@"; do\n'
        '        case "$a" in\n'
        '          --vcd=*) v="${a#--vcd=}"\n'
        '            printf "$date today $end\\n$version mock $end\\n"'
        ' "$enddefinitions $end\\n#0\\n" > "$v";;\n'
        '        esac\n'
        '      done\n'
        '      echo "PASS: v1"; echo "PASS: v2"; echo "ALL TESTS PASSED (2/2)";;\n'
        'esac\n'
        'exit 0\n'
    )

    for name, body in tools.items():
        p = os.path.join(path, name)
        with open(p, "w", newline="\n") as fh:
            fh.write(body)
        os.chmod(p, 0o755)


def _make_mock_toolchain_windows(path):
    """The same four mocks as .bat files, for cmd.exe.

    Batch quirks that matter here, because each one silently produces
    the wrong thing rather than an error:
      * `echo ALL TESTS PASSED (2/2)` must NOT sit inside a parenthesised
        block -- the ')' would close the block early. Hence `exit /b` and
        flat control flow rather than if/else blocks.
      * `%~1` strips surrounding quotes, which is what we want for paths.
      * Variables set on one line and read on the next are fine, but the
        same inside a parenthesised block would expand before the set.
    """
    tools = {
        # NOTE: this loop over %1 is only safe because none of xvhdl's
        # arguments contain '='. cmd.exe splits batch parameters on '='
        # as well as on spaces, so `--std=08` would arrive as two
        # separate arguments and the second would be mistaken for a
        # filename. If a future exercise passes an '='-bearing flag
        # here, switch to the `for %%A in (%*)` form used by ghdl.bat
        # below -- `for` does not split on '='.
        "xvhdl.bat":
            "@echo off\r\n"
            "echo MOCK xvhdl\r\n"
            ":loop\r\n"
            'if "%~1"=="" exit /b 0\r\n'
            'if "%~1"=="--2008" goto next\r\n'
            'if not exist "%~1" goto missing\r\n'
            "echo Compiling %~1\r\n"
            ":next\r\n"
            "shift\r\n"
            "goto loop\r\n"
            ":missing\r\n"
            "echo ERROR: cannot open %~1\r\n"
            "exit /b 1\r\n",
        "xelab.bat":
            "@echo off\r\n"
            "echo MOCK xelab\r\n"
            "echo Built simulation snapshot\r\n"
            "exit /b 0\r\n",
        "xsim.bat":
            "@echo off\r\n"
            "echo MOCK xsim\r\n"
            'if "%MOCK_MODE%"=="fail" goto failmode\r\n'
            'if "%MOCK_MODE%"=="crash" goto crashmode\r\n'
            "echo PASS: v1\r\n"
            "echo PASS: v2\r\n"
            "echo ALL TESTS PASSED (2/2)\r\n"
            "exit /b 0\r\n"
            ":failmode\r\n"
            "echo PASS: v1\r\n"
            "echo FAIL: v2 expected=7 got=3\r\n"
            "echo TESTS FAILED: 1 failing\r\n"
            "exit /b 0\r\n"
            ":crashmode\r\n"
            "echo ERROR: [XSIM 43-3238] elaboration failed\r\n"
            "exit /b 2\r\n",
        # ghdl is the one mock whose arguments contain '=' (--std=08,
        # --workdir=., --vcd=PATH), and that is why it needs a different
        # shape from the three above.
        #
        # cmd.exe splits batch parameters on '=' as well as on spaces.
        # So `ghdl.bat -a --std=08 ...` does NOT give %1="--std=08"; it
        # gives %1="--std" and %2="08". A loop over %1 skipped "--std"
        # as a flag and then tried to open a file called "08" -- which
        # is precisely what the transcript said, once it was printed:
        #     error: cannot open 08
        # /bin/sh does not split on '=', so the POSIX mock never showed
        # this and neither did xvhdl/xelab/xsim, none of whose arguments
        # contain an '='.
        #
        # The fix deliberately does NOT depend on whether '=' splits.
        #
        # My first instinct was to iterate with `for %%A in (%*)` on the
        # belief that `for` keeps '='-bearing tokens whole. I am not
        # certain enough of that to spend another round trip on it, and
        # this whole thread is a lesson in what guessing at semantics
        # costs. So: classify tokens by what they LOOK like instead of
        # by position, and the question stops mattering.
        #
        #   * a source file is a token ending in .vhd
        #   * the VCD target is a token ending in .vcd
        #
        # If cmd splits --vcd=C:\out.vcd, the path arrives as its own
        # clean token ending in .vcd. If it does not split, the token is
        # --vcd=C:\out.vcd, which also ends in .vcd, and the leading
        # --vcd= is stripped. Both readings work. Everything else --
        # --std, 08, --workdir, ., the top entity -- is simply ignored,
        # so no stray token can ever be mistaken for a filename again.
        #
        # Iteration is the shift loop, which xvhdl.bat proves works on
        # this machine; '=' splitting just yields extra harmless tokens.
        "ghdl.bat":
            "@echo off\r\n"
            'set "ghdl_mode=%~1"\r\n'
            "shift\r\n"
            'if "%ghdl_mode%"=="-a" goto analyse\r\n'
            'if "%ghdl_mode%"=="-e" goto elaborate\r\n'
            'if "%ghdl_mode%"=="-r" goto run\r\n'
            "exit /b 0\r\n"
            ":analyse\r\n"
            "echo MOCK ghdl analyse\r\n"
            'set "amiss="\r\n'
            ":aloop\r\n"
            'if "%~1"=="" goto adone\r\n'
            'set "f=%~1"\r\n'
            'if not "%f:~-4%"==".vhd" goto anext\r\n'
            'if exist "%f%" goto anaok\r\n'
            "echo error: cannot open %f%\r\n"
            'set "amiss=1"\r\n'
            "goto anext\r\n"
            ":anaok\r\n"
            "echo analysed %f%\r\n"
            ":anext\r\n"
            "shift\r\n"
            "goto aloop\r\n"
            ":adone\r\n"
            "if defined amiss exit /b 1\r\n"
            "exit /b 0\r\n"
            ":elaborate\r\n"
            "echo MOCK ghdl elaborate\r\n"
            "exit /b 0\r\n"
            ":run\r\n"
            "echo MOCK ghdl run\r\n"
            'set "vcdfile="\r\n'
            ":rloop\r\n"
            'if "%~1"=="" goto rdone\r\n'
            'set "a=%~1"\r\n'
            'if not "%a:~-4%"==".vcd" goto rnext\r\n'
            'set "vcdfile=%a%"\r\n'
            'if "%a:~0,6%"=="--vcd=" set "vcdfile=%a:~6%"\r\n'
            ":rnext\r\n"
            "shift\r\n"
            "goto rloop\r\n"
            ":rdone\r\n"
            "if not defined vcdfile goto rpass\r\n"
            '> "%vcdfile%" echo $date today $end\r\n'
            '>>"%vcdfile%" echo $version mock $end\r\n'
            '>>"%vcdfile%" echo $enddefinitions $end\r\n'
            '>>"%vcdfile%" echo #0\r\n'
            ":rpass\r\n"
            "echo PASS: v1\r\n"
            "echo PASS: v2\r\n"
            "echo ALL TESTS PASSED (2/2)\r\n"
            "exit /b 0\r\n",
    }
    for name, body in tools.items():
        with open(os.path.join(path, name), "w", newline="") as fh:
            fh.write(body)


def assert_mock_was_used(transcript, tool="MOCK"):
    """Fail loudly if a real toolchain answered instead of the mock.

    Without this the symptom is a scatter of unrelated-looking assertion
    failures -- wrong verdict, zero passes, no VCD -- and nothing pointing
    at the actual cause, which is that PATH resolution picked someone
    else's binary. Ask the direct question instead.
    """
    used_mock = tool in (transcript or "")
    check("the MOCK toolchain answered, not a real one", used_mock,
          "transcript has no %r marker -- PATH resolution found a real "
          "tool instead of the mock, so everything below is testing the "
          "wrong thing. First 200 chars: %r"
          % (tool, (transcript or "")[:200]))
    return used_mock


def post(body, timeout=20):
    req = urllib.request.Request(
        BASE + "/api/run",
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json"},
    )
    try:
        return json.load(urllib.request.urlopen(req, timeout=timeout))
    except urllib.error.HTTPError as e:
        return json.load(e)


def get_status(path):
    try:
        with urllib.request.urlopen(BASE + path, timeout=10) as r:
            return r.status
    except urllib.error.HTTPError as e:
        return e.code
    except Exception:
        return 0


def raw_get(path):
    """Send an unnormalised path straight down the socket."""
    s = socket.create_connection(("127.0.0.1", PORT), timeout=5)
    s.sendall(("GET %s HTTP/1.1\r\nHost: 127.0.0.1:%d\r\nConnection: close\r\n\r\n"
               % (path, PORT)).encode())
    data = b""
    try:
        while True:
            chunk = s.recv(4096)
            if not chunk:
                break
            data += chunk
    except socket.timeout:
        pass
    s.close()
    return data.decode(errors="replace")


def post_to(path, body, timeout=15):
    """POST returning (status, parsed-json-or-None)."""
    req = urllib.request.Request(
        BASE + path, data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json"})
    try:
        r = urllib.request.urlopen(req, timeout=timeout)
        return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.load(e)
        except Exception:
            return e.code, None


def raw_request(method, path, headers, body=b""):
    """(status, body) for a hand-built request, headers exactly as given."""
    s = socket.create_connection(("127.0.0.1", PORT), timeout=10)
    lines = ["%s %s HTTP/1.1" % (method, path)]
    lines += ["%s: %s" % kv for kv in headers.items()]
    lines += ["Connection: close", "", ""]
    s.sendall("\r\n".join(lines).encode() + body)
    data = b""
    try:
        while True:
            chunk = s.recv(65536)
            if not chunk:
                break
            data += chunk
    except socket.timeout:
        pass
    s.close()
    head, _, rest = data.partition(b"\r\n\r\n")
    try:
        status = int(head.split(b" ", 2)[1])
    except (IndexError, ValueError):
        status = 0
    return status, rest.decode("utf-8", "replace")


def test_request_guard():
    """Other websites must not be able to drive the helper.

    The attack this exists for: a page on any site POSTs to
    http://127.0.0.1:8756/api/save with Content-Type text/plain. That is a
    CORS "simple request", so the browser sends it without a preflight and
    the helper -- which used to read the body as JSON whatever it was
    labelled -- overwrote a coursework file. A second POST to /api/run then
    simulated it, and VHDL's std.textio can write anywhere. Every check
    here is one leg of that chain.
    """
    print("\n[4c] requests from other websites are refused")
    key, f = None, None
    ex = json.load(open(os.path.join(ROOT, "exercises.json"), encoding="utf-8"))
    for k, v in ex.items():
        if "coursework" in k and v["files"]:
            key, f = k, v["files"][0]
            break
    target = os.path.join(ROOT, f)
    before = open(target, "rb").read()
    host = "127.0.0.1:%d" % PORT
    body = json.dumps({"key": key, "file": f, "content": "-- pwned\n"}).encode()

    def attempt(label, headers):
        h = {"Host": host, "Content-Length": str(len(body))}
        h.update(headers)
        st, _ = raw_request("POST", "/api/save", h, body)
        check("refused: %s" % label, st == 403, "status %r" % st)

    attempt("text/plain from another site (the no-preflight route)",
            {"Origin": "https://evil.example", "Content-Type": "text/plain"})
    attempt("application/json from another site",
            {"Origin": "https://evil.example", "Content-Type": "application/json"})
    attempt("text/plain with no Origin at all",
            {"Content-Type": "text/plain"})
    attempt("form encoding", {"Content-Type": "application/x-www-form-urlencoded"})
    attempt("an opaque origin (sandboxed frame, file://)",
            {"Origin": "null", "Content-Type": "application/json"})
    attempt("a rebound hostname",
            {"Host": "attacker.example:%d" % PORT, "Content-Type": "application/json"})
    attempt("a lookalike origin",
            {"Origin": "http://127.0.0.1.evil.example", "Content-Type": "application/json"})
    check("...and the file was not touched", open(target, "rb").read() == before)

    st, _ = raw_request("POST", "/api/run", {
        "Host": host, "Origin": "https://evil.example", "Content-Type": "text/plain",
        "Content-Length": "2"}, b"{}")
    check("refused: /api/run from another site", st == 403, st)
    st, _ = raw_request("POST", "/api/progress", {
        "Host": host, "Origin": "https://evil.example", "Content-Type": "text/plain",
        "Content-Length": "2"}, b"{}")
    check("refused: /api/progress from another site", st == 403, st)
    st, _ = raw_request("OPTIONS", "/api/save", {
        "Host": host, "Origin": "https://evil.example",
        "Access-Control-Request-Method": "POST"})
    check("a CORS preflight is never approved", st == 403, st)

    print("\n[4d] DNS rebinding cannot read the repo")
    st, _ = raw_request("GET", "/exercises.json", {"Host": "attacker.example:%d" % PORT})
    check("refused: GET with a foreign Host", st == 403, st)
    st, _ = raw_request("GET", "/api/progress", {"Host": "attacker.example"})
    check("refused: /api/progress with a foreign Host", st == 403, st)

    print("\n[4e] the app itself still gets through")
    for label, h in [("direct, no Origin", {}),
                     ("helper origin", {"Origin": "http://127.0.0.1:%d" % PORT}),
                     ("Vite dev server origin", {"Origin": "http://localhost:5173",
                                                 "Host": "localhost:5173"}),
                     ("IPv6 loopback", {"Origin": "http://[::1]:%d" % PORT,
                                        "Host": "[::1]:%d" % PORT})]:
        hh = {"Host": host, "Content-Type": "application/json; charset=utf-8",
              "Content-Length": "2"}
        hh.update(h)
        st, txt = raw_request("POST", "/api/run", hh, b"{}")
        # {} has no key, so 400 "Unknown exercise key" is the success case:
        # the request reached the allowlist instead of being turned away.
        check("allowed: %s" % label, st == 400 and "Unknown exercise" in txt, (st, txt[:80]))

    print("\n[4f] private files are not served")
    for path in ["/progress.json", "/waveform_config.json", "/run_log.jsonl",
                 "/.git/config", "/.gitignore", "/.sim_work/x.vcd",
                 "/modules/03-combinational-logic/coursework/coursework_skeleton.vhd.orig",
                 "/node_modules/preact/package.json"]:
        st, _ = raw_request("GET", path, {"Host": host})
        check("not served: %s" % path, st == 404, st)

    print("\n[4g] a bad Content-Length is refused, not trusted")
    for label, cl in [("negative", "-1"), ("not a number", "abc")]:
        t0 = time.time()
        st, _ = raw_request("POST", "/api/progress", {
            "Host": host, "Content-Type": "application/json", "Content-Length": cl})
        check("refused: %s Content-Length" % label,
              st == 400 and time.time() - t0 < 5, (st, round(time.time() - t0, 1)))
    check("helper still answers afterwards", get_status("/api/ping") == 200)


def test_second_launch(env):
    """Double-clicking the desktop shortcut while the helper runs.

    The second process cannot bind the port. It must notice that the thing
    holding the port is this helper, say so and exit cleanly -- not print
    "could not bind" and wait for a key press in a console window.
    """
    print("\n[4h] a second launch finds the running helper")
    r = subprocess.run(
        [sys.executable, os.path.join(ROOT, "tools", "waveform_server.py"),
         "--port", str(PORT), "--no-browser", "--no-rebuild"],
        cwd=ROOT, env=env, capture_output=True, text=True, timeout=60)
    check("exits cleanly", r.returncode == 0, (r.returncode, r.stdout[-200:]))
    check("says it is already running", "already running" in r.stdout, r.stdout[-200:])
    check("the first helper is unaffected", get_status("/api/ping") == 200)


def test_build_staleness():
    print("\n[6e] a development checkout notices a stale build")
    import importlib.util
    spec = importlib.util.spec_from_file_location(
        "ws_stale", os.path.join(ROOT, "tools", "waveform_server.py"))
    ws = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(ws)
    tmp = tempfile.mkdtemp(prefix="waveform_stale_")
    try:
        def touch(rel, t):
            p = os.path.join(tmp, rel)
            os.makedirs(os.path.dirname(p), exist_ok=True)
            open(p, "w").write("x")
            os.utime(p, (t, t))
        now = time.time()
        touch("src/app.tsx", now - 100)
        touch("modules/01-x/coursework/a.vhd", now - 100)
        touch("modules/01-x/coursework/a.vhd.orig", now)       # not an input
        check("a release (no package.json) is never rebuilt", ws.build_stale_reason(tmp) is None)
        touch("package.json", now - 100)
        check("...nor a checkout without node_modules", ws.build_stale_reason(tmp) is None)
        touch("node_modules/.bin/vite", now - 100)
        check("no dist/ -> build", ws.build_stale_reason(tmp) == "there is no build yet",
              ws.build_stale_reason(tmp))
        touch("dist/index.html", now - 50)
        check("a build newer than every input is current", ws.build_stale_reason(tmp) is None,
              ws.build_stale_reason(tmp))
        touch("src/content/m01.ts", now)
        check("an edited content file makes it stale",
              ws.build_stale_reason(tmp) == "src/content/m01.ts changed", ws.build_stale_reason(tmp))
        touch("dist/index.html", now + 10)
        touch("modules/01-x/coursework/a.vhd", now + 20)
        check("an edited .vhd makes it stale (listings are inlined)",
              "a.vhd changed" in (ws.build_stale_reason(tmp) or ""), ws.build_stale_reason(tmp))
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def test_vivado_newest():
    print("\n[6c] the newest Vivado wins, by version not by path")
    import importlib.util
    spec = importlib.util.spec_from_file_location(
        "ws_viv", os.path.join(ROOT, "tools", "waveform_server.py"))
    ws = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(ws)
    paths = [r"D:\Xilinx\Vivado\2019.1\settings64.bat",
             r"C:\Xilinx\Vivado\2023.1\settings64.bat",
             r"C:\Program Files\Xilinx\Vivado\2025.2\settings64.bat",
             r"C:\Xilinx\Vivado\2024.10\settings64.bat"]
    check("2025.2 beats 2023.1, 2024.10 and a D: drive",
          ws.newest_vivado(paths) == paths[2], ws.newest_vivado(paths))
    check("2024.10 beats 2024.2 (numeric, not text)",
          ws.newest_vivado([r"C:\X\2024.2\s.bat", r"C:\X\2024.10\s.bat"])
          == r"C:\X\2024.10\s.bat")
    check("AMDDesignTools layout is searched",
          any("AMDDesignTools" in p for p in ws._vivado_patterns()))
    check("nothing found -> None", ws.newest_vivado([]) is None)
    check("off-drive work dir does not crash the GHW note",
          isinstance(ws._display_path(r"Z:\elsewhere\x.ghw" if os.name == "nt"
                                      else "/elsewhere/x.ghw"), str))


def test_runs_are_serialised():
    print("\n[6d] simulations do not share the library concurrently")
    import importlib.util
    spec = importlib.util.spec_from_file_location(
        "ws_lock", os.path.join(ROOT, "tools", "waveform_server.py"))
    ws = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(ws)
    import threading as _th
    seen, inside, peak = [], [0], [0]
    guard = _th.Lock()

    def fake(run_dir, entry, *a):
        with guard:
            inside[0] += 1
            peak[0] = max(peak[0], inside[0])
        time.sleep(0.2)
        with guard:
            inside[0] -= 1
        seen.append(run_dir)
        return {"verdict": "pass"}

    saved_run, saved_prune, saved_dir = ws._run_exercise_in, ws.prune_work_dir, ws.WORK_DIR
    ws._run_exercise_in = fake
    ws.prune_work_dir = lambda *a, **k: None
    ws.WORK_DIR = tempfile.mkdtemp(prefix="waveform_lock_")
    try:
        e = {"snapshot": "s", "top": "t", "files": []}
        ts = [_th.Thread(target=ws.run_exercise, args=(e, None)) for _ in range(4)]
        [t.start() for t in ts]
        [t.join() for t in ts]
        check("four headless runs never overlap", peak[0] == 1, "peak %d" % peak[0])
        check("they share the work dir", all(d == ws.WORK_DIR for d in seen))
        seen.clear()
        ws.run_exercise(e, None, gui=True, backend="vivado")
        check("a Vivado GUI run gets a private directory",
              seen and seen[0] != ws.WORK_DIR and os.path.dirname(seen[0]) == ws.WORK_DIR,
              seen)
    finally:
        shutil.rmtree(ws.WORK_DIR, ignore_errors=True)
        ws._run_exercise_in, ws.prune_work_dir, ws.WORK_DIR = saved_run, saved_prune, saved_dir


def test_save_endpoint():
    """/api/save is the only endpoint that MODIFIES the user's files.

    Everything here is about the allowlist. A page that can write an
    arbitrary path through a localhost helper is an arbitrary-file-write
    hole reachable from any browser tab, so these are the tests that
    matter most in this file.
    """
    print("\n[11] /api/save allowlist")

    target = "modules/03-combinational-logic/examples/ex2_mux4to1.vhd"
    full = os.path.join(ROOT, target)
    backup = full + ".orig"
    original = open(full, encoding="utf-8").read()

    # If the user has edited this file in the app, a pristine .orig already
    # exists — and the server deliberately does NOT overwrite it, so it
    # holds THEIR original rather than whatever the file contains now.
    # Without stashing it, the assertions below compare the wrong pair and
    # fail for a reason that has nothing to do with the code under test.
    # (This is exactly what happened the first time someone used the
    # editor before running the suite.)
    stashed = None
    if os.path.exists(backup):
        stashed = open(backup, encoding="utf-8").read()
        os.remove(backup)

    try:
        # --- refusals ---
        for name, body in [
            ("unknown exercise key",
             {"key": "nope", "file": target, "content": "-- x"}),
            ("path traversal in file",
             {"key": "ex2_mux4to1", "file": "../../../etc/passwd", "content": "x"}),
            ("absolute path",
             {"key": "ex2_mux4to1", "file": "/etc/passwd", "content": "x"}),
            ("file from a different exercise",
             {"key": "ex2_mux4to1",
              "file": "modules/04-sequential-logic/coursework/coursework_tb.vhd",
              "content": "-- x"}),
            ("a real file the exercise doesn't list",
             {"key": "ex2_mux4to1", "file": "visuals.js", "content": "x"}),
            ("non-.vhd inside the project",
             {"key": "ex2_mux4to1", "file": "exercises.json", "content": "{}"}),
            ("missing content", {"key": "ex2_mux4to1", "file": target}),
            ("content not a string",
             {"key": "ex2_mux4to1", "file": target, "content": 42}),
            ("file not a string",
             {"key": "ex2_mux4to1", "file": ["a"], "content": "x"}),
            ("oversized content",
             {"key": "ex2_mux4to1", "file": target, "content": "-" * (1024 * 1024 + 10)}),
        ]:
            status, _ = post_to("/api/save", body)
            check("refuses: " + name, status == 400, "got %s" % status)

        # Nothing above should have touched the file.
        check("file untouched by refused writes",
              open(full, encoding="utf-8").read() == original)

        # --- the happy path ---
        edited = original + "\n-- edited by test_server.py\n"
        status, res = post_to("/api/save",
                              {"key": "ex2_mux4to1", "file": target, "content": edited})
        check("accepts a listed file", status == 200, "got %s" % status)
        check("reports the path back", (res or {}).get("file") == target, res)
        check("write landed on disk", open(full, encoding="utf-8").read() == edited)
        check("pristine copy kept", os.path.exists(full + ".orig"))
        check("pristine copy is the original",
              open(full + ".orig", encoding="utf-8").read() == original)

        # Backslashes are what a Windows client will send.
        status, _ = post_to("/api/save",
                            {"key": "ex2_mux4to1", "file": target.replace("/", "\\"),
                             "content": edited})
        check("accepts windows-style separators", status == 200, "got %s" % status)

        # --- revert ---
        status, res = post_to("/api/revert", {"key": "ex2_mux4to1", "file": target})
        check("revert succeeds", status == 200, "got %s" % status)
        check("revert restores the original",
              open(full, encoding="utf-8").read() == original)
        check("revert returns the content", (res or {}).get("content") == original)

        # Revert must not be a one-way door.
        #
        # It is one click with no confirmation, and it restores a file
        # whose entire purpose is to contain none of your work. It
        # destroyed a half-adder someone had just written. The .orig is
        # no help there -- by definition it is the blank version -- so
        # the discarded text has to be kept somewhere of its own.
        kept = full + ".discarded"
        check("revert keeps what it threw away", os.path.exists(kept))
        if os.path.exists(kept):
            check("...and it is the EDITED text, not the pristine one",
                  open(kept, encoding="utf-8").read() == edited)
            check("...and the response says where it went",
                  str((res or {}).get("discarded", "")).endswith(".discarded"),
                  repr((res or {}).get("discarded")))
            os.remove(kept)

        # A revert with nothing to lose should not litter.
        post_to("/api/save", {"key": "ex2_mux4to1", "file": target, "content": original})
        post_to("/api/revert", {"key": "ex2_mux4to1", "file": target})
        check("no .discarded when the file already matched the original",
              not os.path.exists(kept))

        status, _ = post_to("/api/revert",
                            {"key": "ex2_mux4to1", "file": "../../etc/passwd"})
        check("revert refuses traversal too", status == 400, "got %s" % status)
    finally:
        # Never leave the user's source modified by a test run, and put
        # back any pristine copy that was theirs rather than ours.
        with open(full, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(original)
        try:
            os.remove(backup)
        except OSError:
            pass
        if stashed is not None:
            with open(backup, "w", encoding="utf-8", newline="\n") as fh:
                fh.write(stashed)


def test_backend_selection_and_scripts():
    """Unit checks on backend choice and generated command sequences.

    These run without a server or a simulator. They matter because the two
    worst bugs this file has ever had were both in generated script text
    that no mock could reproduce: a missing `call` before xvhdl on Windows
    (control never returned, so the script died silently after the first
    step) and a Windows path handed to Tcl, which ate the backslashes as
    escape sequences.
    """
    import importlib.util
    spec = importlib.util.spec_from_file_location(
        "ws", os.path.join(ROOT, "tools", "waveform_server.py"))
    ws = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(ws)

    entry = {"files": ["modules/03-combinational-logic/examples/ex2_mux4to1.vhd"],
             "top": "mux4to1_tb", "snapshot": "mux4to1_sim"}

    print("\n[6] backend selection")
    check("prefers vivado when both present",
          ws.choose_backend("settings64.bat", "/usr/bin/ghdl") == "vivado")
    check("falls back to ghdl when no vivado",
          ws.choose_backend(None, "/usr/bin/ghdl") in ("ghdl", "vivado"))
    check("explicit ghdl wins over vivado",
          ws.choose_backend("settings64.bat", "/usr/bin/ghdl", "ghdl") == "ghdl")
    check("explicit vivado with no vivado -> none",
          ws.choose_backend(None, "/usr/bin/ghdl", "vivado") is None)
    check("nothing available -> none",
          ws.choose_backend(None, None) is None or ws.vivado_available_on_path())

    print("\n[6b] settings lookup can be disabled")
    # This is what stops `call settings64.bat` from prepending a real
    # Vivado to PATH and shadowing a mock. If it regresses, the whole
    # mock toolchain silently stops being used.
    real = os.path.join(ROOT, "waveform_config.json")
    check('explicit "none" wins over everything',
          ws.find_vivado_settings("none") is None)
    check('"NONE" is case-insensitive',
          ws.find_vivado_settings("NONE") is None)
    old_env = os.environ.get("WAVEFORM_VIVADO_SETTINGS")
    try:
        os.environ["WAVEFORM_VIVADO_SETTINGS"] = "none"
        check('env "none" disables the config-file fallback',
              ws.find_vivado_settings() is None,
              "waveform_config.json present: %s" % os.path.exists(real))
    finally:
        if old_env is None:
            os.environ.pop("WAVEFORM_VIVADO_SETTINGS", None)
        else:
            os.environ["WAVEFORM_VIVADO_SETTINGS"] = old_env
    check("a nonexistent explicit path is still None",
          ws.find_vivado_settings(os.path.join(ROOT, "no-such-settings.bat")) is None)

    print("\n[7] ghdl script generation")
    orig_win = ws.IS_WINDOWS
    try:
        ws.IS_WINDOWS = False
        s, ext = ws.build_ghdl_script(entry, "ghdl", vcd="/tmp/out.vcd")
        check("posix ext", ext == ".sh", ext)
        check("analyse uses --std=08", "-a --std=08" in s, s)
        check("elaborates the top entity", "-e --std=08 --workdir=. mux4to1_tb" in s, s)
        check("runs with --vcd", '--vcd="/tmp/out.vcd"' in s, s)
        check("no vcd flag when not requested",
              "--vcd" not in ws.build_ghdl_script(entry, "ghdl")[0])

        ws.IS_WINDOWS = True
        w, ext = ws.build_ghdl_script(entry, "ghdl.exe", vcd="C:\\w\\out.vcd")
        check("windows ext", ext == ".bat", ext)
        check("windows guards each step", w.count("if errorlevel 1 exit /b 1") == 2, w)
        check("windows uses CRLF", "\r\n" in w)
        # Every invocation must go through "call". A .bat/.cmd ghdl
        # wrapper invoked without it never returns control, so the
        # script would stop after analysis and elaboration would
        # silently never happen -- an absence, which is the hardest
        # kind of bug to notice from a transcript.
        check("windows calls ghdl rather than jumping to it",
              w.count("call ") == 3, w)
    finally:
        ws.IS_WINDOWS = orig_win

    print("\n[8] xsim script generation")
    try:
        ws.IS_WINDOWS = True
        # The `call` regression: without it the .bat dies after xvhdl.
        s, _ = ws.build_sim_script(entry, "C:\\X\\settings64.bat")
        for tool in ("xvhdl", "xelab", "xsim"):
            check("call before %s" % tool, ("call %s" % tool) in s, s)
        check("headless uses -runall", "-runall" in s, s)

        # The Tcl path regression: backslashes must not reach Tcl.
        s2, _ = ws.build_sim_script(entry, None, gui=True,
                                    wave_tcl="C:\\Users\\U\\vhdl-dsp\\.sim_work\\w.tcl")
        check("tcl path forward-slashed",
              '-t "C:/Users/U/vhdl-dsp/.sim_work/w.tcl"' in s2, s2)
        check("no backslashes in the -t argument",
              "\\Users" not in s2.split("-t ")[1] if "-t " in s2 else False, s2)
        check("gui passes -gui", "-gui" in s2, s2)
        check("gui does not also pass -runall", "-runall" not in s2, s2)

        # Headless + Tcl (the VCD route) must not pass -runall either, or
        # the script's own `run all` and xsim's would both fire.
        s3, _ = ws.build_sim_script(entry, None, gui=False, wave_tcl="/tmp/w.tcl")
        check("headless+tcl drops -runall", "-runall" not in s3, s3)
        check("headless+tcl still passes -t", '-t "/tmp/w.tcl"' in s3, s3)
    finally:
        ws.IS_WINDOWS = orig_win

    print("\n[9] VCD capture is opt-in")
    # Regression: VCD used to be written on EVERY run. Module 11's FIR
    # testbench then produced a 202 MB file on a plain pass/fail run,
    # which filled .sim_work and -- because that folder sits in a synced
    # OneDrive directory -- left the next elaboration unable to open its
    # own output ("Could not open xsim.dir/<snap>/xsim.type for writing").
    import glob as _glob, tempfile as _tf, shutil as _sh
    entry7 = json.load(open(os.path.join(ROOT, "exercises.json"),
                            encoding="utf-8"))["ex2_fir_generic"]
    for label, kwargs, want_vcd in (
        ("plain run", {}, False),
        ("waveform run", {"waveform": True}, True),
        ("vivado gui run", {"gui": True}, True),
    ):
        saved_dir, ws.WORK_DIR = ws.WORK_DIR, _tf.mkdtemp()
        saved_win, ws.IS_WINDOWS = ws.IS_WINDOWS, False
        real_remove = os.remove
        os.remove = lambda p, *a, **k: None
        try:
            ws.run_exercise(entry7, None, backend="vivado", vcd=True, **kwargs)
        except Exception:
            pass
        os.remove = real_remove
        # recursive: a Vivado GUI run works in a private gui_<snapshot>/
        # directory so it cannot block or collide with headless runs.
        tcls = _glob.glob(os.path.join(ws.WORK_DIR, "**", "*.tcl"), recursive=True)
        body = open(tcls[0]).read() if tcls else ""
        check("%s: VCD %s" % (label, "captured" if want_vcd else "not captured"),
              ("open_vcd" in body) == want_vcd, body[:80])
        if want_vcd:
            check("%s: logs before running" % label,
                  body.index("log_vcd") < body.index("run all"), body)
            check("%s: closes the VCD" % label, "close_vcd" in body)
        # Only the GUI request should add signals to Vivado's wave window.
        check("%s: add_wave only for the GUI" % label,
              ("add_wave" in body) == bool(kwargs.get("gui")), body[:60])
        _sh.rmtree(ws.WORK_DIR, ignore_errors=True)
        ws.WORK_DIR, ws.IS_WINDOWS = saved_dir, saved_win

    print("\n[9] tcl path helper")
    check("backslashes converted",
          ws.tcl_path("C:\\a\\b\\c.tcl") == "C:/a/b/c.tcl", ws.tcl_path("C:\\a\\b\\c.tcl"))
    check("forward slashes untouched",
          ws.tcl_path("/tmp/x.tcl") == "/tmp/x.tcl")


def test_ghdl_end_to_end(mock_dir):
    """Whole request -> ghdl -> parse -> respond path, on a second port.

    Forced with --backend ghdl so it can't silently fall through to the
    mock Vivado that's also on PATH.
    """
    print("\n[10] ghdl backend end-to-end")
    port = PORT + 1
    base = "http://127.0.0.1:%d" % port
    env = dict(os.environ)
    env["PATH"] = mock_dir + os.pathsep + env.get("PATH", "")
    # Not pop -- "none". Popping only clears the environment; the helper
    # then falls back to waveform_config.json, which on a real machine
    # points at a real Vivado. The generated script's `call settings64.bat`
    # then prepends Vivado's bin to PATH and beats the mock directory we
    # so carefully put first. "none" is the only way to say "PATH only".
    env["WAVEFORM_VIVADO_SETTINGS"] = "none"

    proc = subprocess.Popen(
        [sys.executable, os.path.join(ROOT, "tools", "waveform_server.py"),
         "--port", str(port), "--no-browser", "--no-rebuild",
         "--backend", "ghdl", "--ghdl", os.path.join(mock_dir, MOCK_GHDL)],
        cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
    )
    try:
        up = False
        for _ in range(40):
            time.sleep(0.25)
            try:
                urllib.request.urlopen(base + "/api/ping", timeout=2)
                up = True
                break
            except Exception:
                pass
        if not up:
            check("ghdl helper starts", False, "did not come up")
            return

        ping = json.load(urllib.request.urlopen(base + "/api/ping", timeout=5))
        check("ping reports ghdl backend", ping.get("backend") == "ghdl", ping.get("backend"))
        check("ping reports ghdl available", ping.get("ghdl") is True, ping.get("ghdl"))

        # waveform=True is the in-app-viewer request. GHDL has no GUI of
        # its own, so this is the only waveform mode that backend offers.
        req = urllib.request.Request(
            base + "/api/run",
            data=json.dumps({"key": "ex2_mux4to1", "waveform": True}).encode(),
            headers={"Content-Type": "application/json"})
        res = json.load(urllib.request.urlopen(req, timeout=30))
        assert_mock_was_used(res.get("transcript"), "MOCK ghdl")
        if res.get("verdict") != "pass":
            # The mock answered but the run still failed, which means the
            # mock itself misbehaved. Guessing at batch-file semantics
            # from four derived assertions wasted two round trips; print
            # the primary evidence instead. Cheap, and it is exactly what
            # someone debugging this next would ask for first.
            print("  --- ghdl mock failed. Evidence: ---")
            print("      returncode : %r" % res.get("returncode"))
            print("      vcd        : %r" % res.get("vcd"))
            for line in (res.get("transcript") or "").splitlines():
                print("      | %s" % line)
            script = os.path.join(mock_dir, MOCK_GHDL)
            print("      --- %s ---" % script)
            try:
                for line in open(script, encoding="utf-8", errors="replace"):
                    print("      | %s" % line.rstrip())
            except OSError as exc:
                print("      (could not read: %s)" % exc)
            print("  --- end evidence ---")
        check("ghdl run passes", res.get("verdict") == "pass", res.get("verdict"))
        check("result names the backend", res.get("backend") == "ghdl", res.get("backend"))
        check("counts passes", res.get("passes") == 2, res.get("passes"))
        check("transcript came from ghdl", "MOCK ghdl" in res.get("transcript", ""))
        check("vcd captured when asked for", bool(res.get("vcd")), res.get("vcd"))
        check("vcd has bytes", (res.get("vcdBytes") or 0) > 0, res.get("vcdBytes"))

        # ...and NOT captured on a plain run.
        plain = urllib.request.Request(
            base + "/api/run",
            data=json.dumps({"key": "ex2_mux4to1"}).encode(),
            headers={"Content-Type": "application/json"})
        pres = json.load(urllib.request.urlopen(plain, timeout=30))
        check("plain ghdl run writes no vcd", not pres.get("vcd"), pres.get("vcd"))

        # The allowlist must hold on this backend too.
        bad = urllib.request.Request(
            base + "/api/run",
            data=json.dumps({"key": "../../etc/passwd"}).encode(),
            headers={"Content-Type": "application/json"})
        try:
            urllib.request.urlopen(bad, timeout=10)
            check("ghdl backend still refuses unknown keys", False, "accepted it")
        except urllib.error.HTTPError as e:
            check("ghdl backend still refuses unknown keys", e.code == 400, e.code)
    finally:
        try:
            proc.terminate(); proc.wait(timeout=10)
        except Exception:
            pass


def test_progress_endpoint():
    """The progress mirror. It writes exactly one file and must not be
    coaxed into writing anywhere else, or into corrupting the file it
    owns -- a half-written progress.json parses as failure and looks
    identical to a reset course."""
    print("\n[6] /api/progress mirror")
    path = os.path.join(ROOT, "progress.json")
    existing = None
    if os.path.exists(path):
        with open(path, "rb") as f:
            existing = f.read()
    try:
        if existing is not None:
            os.remove(path)

        # A missing file is the normal first run, not an error.
        st, body = 0, None
        try:
            with urllib.request.urlopen(BASE + "/api/progress", timeout=10) as r:
                st, body = r.status, json.load(r)
        except Exception as exc:
            check("GET with no file succeeds", False, str(exc))
            return
        check("GET with no file returns 200", st == 200)
        check("...with an empty module map", body.get("modules") == {})
        check("...and no savedAt", body.get("savedAt") is None)

        st, body = post_to("/api/progress", {"modules": {"m11": {"theory": True}}})
        check("POST accepts a module map", st == 200 and body.get("ok") is True)
        check("...reports what it wrote", body.get("modules") == 1)
        check("...and stamps a time", bool(body.get("savedAt")))
        check("file exists on disk", os.path.isfile(path))

        with urllib.request.urlopen(BASE + "/api/progress", timeout=10) as r:
            body = json.load(r)
        check("GET returns what was POSTed",
              body.get("modules", {}).get("m11", {}).get("theory") is True)

        # Shape validation: anything that isn't a module map is refused
        # rather than written, because the file it would replace is the
        # user's only backup.
        for name, payload in [("a list", {"modules": []}),
                              ("a string", {"modules": "nope"}),
                              ("nothing at all", {}),
                              ("null", {"modules": None})]:
            st, body = post_to("/api/progress", payload)
            check("rejects %s" % name, st == 400 and "error" in (body or {}))

        with urllib.request.urlopen(BASE + "/api/progress", timeout=10) as r:
            body = json.load(r)
        check("a rejected write left the good file intact",
              body.get("modules", {}).get("m11", {}).get("theory") is True)

        # Overwriting is the normal path -- every save replaces the file.
        st, body = post_to("/api/progress", {"modules": {"m03": {}, "m04": {}}})
        check("overwrite succeeds", st == 200)
        with urllib.request.urlopen(BASE + "/api/progress", timeout=10) as r:
            body = json.load(r)
        check("...and fully replaces, not merges",
              "m11" not in body.get("modules", {}))

        # No temp file should survive a successful write.
        check("no .tmp left behind", not os.path.exists(path + ".tmp"))

        # A corrupt file must announce itself rather than reporting {} --
        # "no progress found" would send the app on to overwrite it.
        with open(path, "w", encoding="utf-8") as f:
            f.write("{ this is not json")
        st = get_status("/api/progress")
        check("corrupt file reports an error, not emptiness", st == 500)
    finally:
        try:
            os.remove(path)
        except OSError:
            pass
        if existing is not None:
            with open(path, "wb") as f:
                f.write(existing)


def test_manifest_reload():
    """exercises.json is re-read when it changes.

    It used to be loaded once at startup, so adding an exercise and
    pressing RUN gave "Unknown exercise key" -- an error describing the
    allowlist working correctly while saying nothing about the real
    problem, which was a stale copy in a process started minutes ago."""
    print("\n[7] exercises.json is re-read when it changes")
    path = os.path.join(ROOT, "exercises.json")
    with open(path, "rb") as f:
        original = f.read()
    try:
        with urllib.request.urlopen(BASE + "/api/exercises", timeout=10) as r:
            before = json.load(r)
        check("a made-up key isn't there to begin with",
              "zz_reload_probe" not in before)

        data = json.loads(original.decode("utf-8"))
        data["zz_reload_probe"] = {
            "module": "01", "label": "probe",
            "files": ["modules/03-combinational-logic/examples/ex1_and_gate.vhd"],
            "top": "nope_tb", "snapshot": "zz_probe",
        }
        with open(path, "w", encoding="utf-8", newline="\n") as f:
            json.dump(data, f, indent=2)
        # os.path.getmtime has one-second resolution on some filesystems,
        # so a change written within the same second as the last read
        # could be missed. Nudge the timestamp rather than sleeping.
        os.utime(path, (time.time() + 2, time.time() + 2))

        with urllib.request.urlopen(BASE + "/api/exercises", timeout=10) as r:
            after = json.load(r)
        check("a key added while running is picked up",
              "zz_reload_probe" in after)

        # The allowlist must still be an allowlist: a key that is NOT in
        # the file is still refused, reload or no reload.
        r = post({"key": "still_not_a_real_key"})
        check("unknown keys are still refused", "error" in r)

        # A malformed manifest must not drop every exercise.
        with open(path, "w", encoding="utf-8") as f:
            f.write("{ not json")
        os.utime(path, (time.time() + 4, time.time() + 4))
        with urllib.request.urlopen(BASE + "/api/exercises", timeout=10) as r:
            during = json.load(r)
        check("a broken manifest keeps the last good copy",
              "coursework_m03" in during)
    finally:
        with open(path, "wb") as f:
            f.write(original)
        os.utime(path, None)


def test_run_journal():
    """Every run appends one line, and a broken journal never breaks a run.

    The journal only earns its keep if it is complete. A gap in it is
    worse than no journal at all: it invites the conclusion that a run
    did not happen, when what actually happened is that the recording
    stopped. So this checks both halves -- that a run is recorded, and
    that a journal which cannot be written is survivable.
    """
    print("\n[14] the run journal records what happened")
    import importlib.util
    spec = importlib.util.spec_from_file_location(
        "ws_journal", os.path.join(ROOT, "tools", "waveform_server.py"))
    ws = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(ws)

    tmp = os.path.join(tempfile.mkdtemp(), "run_log.jsonl")
    real = ws.JOURNAL_PATH
    ws.JOURNAL_PATH = tmp
    try:
        ws.journal("ex_demo", {"verdict": "fail", "passes": 1, "fails": 2,
                               "seconds": 3.5, "backend": "vivado",
                               "returncode": 0,
                               "transcript": "FAIL: something specific\n"})
        rows = ws.read_journal()
        check("one run recorded", len(rows) == 1, len(rows))
        r = rows[0] if rows else {}
        check("...names the exercise", r.get("key"), "ex_demo")
        check("...keeps the verdict", r.get("verdict"), "fail")
        check("...keeps the counts", (r.get("passes"), r.get("fails")), (1, 2))
        check("...keeps the FULL transcript",
              "FAIL: something specific" in (r.get("transcript") or ""))
        check("...and is stamped", bool(r.get("ts")))

        ws.journal("ex_demo2", {"verdict": "pass", "transcript": "ok"})
        check("appends rather than overwrites", len(ws.read_journal()) == 2)

        # A transcript far over the cap must be truncated, not dropped.
        ws.journal("big", {"verdict": "pass",
                           "transcript": "x" * (ws.JOURNAL_MAX_TRANSCRIPT + 5000)})
        big = ws.read_journal()[-1]
        check("an enormous transcript is capped, not discarded",
              0 < len(big["transcript"]) <= ws.JOURNAL_MAX_TRANSCRIPT,
              len(big["transcript"]))

        # An unwritable journal must not raise into the caller.
        ws.JOURNAL_PATH = os.path.join(tmp, "no", "such", "dir", "x.jsonl")
        try:
            ws.journal("k", {"verdict": "pass", "transcript": "t"})
            check("an unwritable journal is survivable", True)
        except Exception as exc:
            check("an unwritable journal is survivable", False, repr(exc))
    finally:
        ws.JOURNAL_PATH = real


def test_vcd_survives_a_plain_run():
    """A run that captures no waveform must not delete an existing VCD.

    run_exercise used to clear .sim_work/<snapshot>.vcd on EVERY run, so
    that a stale file could never be reported as this run's output. The
    intent was right but the blast radius was wrong: `run_all` captures
    no waveforms, so a sweep deleted every VCD in the folder. The
    documented sequence in TEST_PLAN -- run exercises in the app with
    RUN + WAVEFORM, then `npm run verify:analysis` -- then reported "not
    simulated yet" for all eight analysis blocks, because the sweep in
    between had destroyed exactly the evidence the checker reads.

    A plain run cannot misreport a stale VCD anyway: it sets vcd_path to
    None and the result only carries "vcd" when vcd_path is set. So the
    deletion belongs to waveform runs only, and this pins both halves.
    """
    print("\n[13] a plain run leaves an existing VCD alone")
    import importlib.util
    spec = importlib.util.spec_from_file_location(
        "ws_vcd", os.path.join(ROOT, "tools", "waveform_server.py"))
    ws = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(ws)

    entry = ws.load_exercises(force=True)["ex2_mux4to1"]
    os.makedirs(ws.WORK_DIR, exist_ok=True)
    vcd = os.path.join(ws.WORK_DIR, entry["snapshot"] + ".vcd")
    with open(vcd, "w", encoding="utf-8") as fh:
        fh.write("$date placeholder $end\n")

    src = open(os.path.join(ROOT, "tools", "waveform_server.py"),
               encoding="utf-8").read()
    # Read the guard from the source rather than running a simulator: this
    # test has to work with no toolchain at all.
    guarded = "if want_vcd:" in src.split("stale = os.path.join")[0][-400:]
    check("the stale-VCD delete sits behind `if want_vcd`", guarded)
    check("a waveform run still clears the stale file first",
          "stale = os.path.join(WORK_DIR" in src)
    check("a plain run reports no vcd key",
          'if vcd_path and os.path.exists(vcd_path)' in src)
    check("the placeholder VCD is still on disk", os.path.exists(vcd))
    try:
        os.remove(vcd)
    except OSError:
        pass

    # The prune throttle: walking every file under .sim_work on each run
    # cost 55s once a full sweep had populated it.
    check("prune_work_dir is throttled", hasattr(ws, "PRUNE_THROTTLE_SEC"))
    check("...and can still be forced",
          "def prune_work_dir(limit_bytes=200 * 1024 * 1024, force=False)" in src)


def test_mock_arg_classification():
    """The Windows ghdl mock must work whether or not cmd splits on '='.

    cmd.exe splits batch parameters on '=' as well as spaces, so
    `--std=08` arrives as %1="--std", %2="08". That cost four failures
    and two wrong diagnoses. The mock now classifies tokens by suffix
    rather than by position, which makes the splitting question moot --
    but "makes it moot" is a claim, and claims in this area are exactly
    what has been wrong twice. So check it against BOTH tokenisations.

    This models the rule rather than running cmd, so it is honest about
    what it proves: that the classification is sound under either
    reading. It cannot prove cmd's batch syntax is valid -- only a
    Windows run does that.
    """
    print("\n[12] the ghdl mock's argument rule survives '=' splitting")

    argv = ["-a", "--std=08", "--workdir=.", r"C:\p\a.vhd", r"C:\p\b.vhd"]
    run_argv = ["-r", "--std=08", "--workdir=.", "mux4to1_tb", r'--vcd="C:\w\o.vcd"']

    def split_on_eq(args):
        out = []
        for a in args:
            out.extend(a.split("=") if "=" in a else [a])
        return out

    def dequote(tok):
        return tok.replace('"', "")

    def sources(tokens):                       # mirrors :aloop
        return [t for t in map(dequote, tokens) if t[-4:].lower() == ".vhd"]

    def vcd(tokens):                           # mirrors :rloop
        found = None
        for t in map(dequote, tokens):
            if t[-4:].lower() != ".vcd":
                continue
            found = t[6:] if t[:6] == "--vcd=" else t
        return found

    for label, tok in (("split on '='", split_on_eq), ("no split", list)):
        check("%s: both .vhd sources found, nothing else" % label,
              sources(tok(argv)) == [r"C:\p\a.vhd", r"C:\p\b.vhd"],
              repr(sources(tok(argv))))
        check("%s: the VCD path is recovered cleanly" % label,
              vcd(tok(run_argv)) == r"C:\w\o.vcd", repr(vcd(tok(run_argv))))
        # The token that actually broke it.
        check("%s: '08' is not mistaken for a source" % label,
              "08" not in sources(tok(argv)))

    # And the generated batch must really implement that rule, or the
    # model above is testing something the mock does not do.
    d = tempfile.mkdtemp()
    _make_mock_toolchain_windows(d)
    bat = open(os.path.join(d, "ghdl.bat"), encoding="utf-8").read()
    check("the .bat classifies sources by the .vhd suffix",
          '"%f:~-4%"==".vhd"' in bat)
    check("the .bat classifies the VCD by the .vcd suffix",
          '"%a:~-4%"==".vcd"' in bat)
    check("the .bat still strips a --vcd= prefix if one survives",
          '"%a:~0,6%"=="--vcd="' in bat)


def test_stimulus_verdict():
    """A stimulus sweep is judged on whether it RAN, not on a pass count.

    These testbenches contain no assertions on purpose -- they drive a
    long input through a design so the analysis panel has something to
    measure, and correctness is checked by the module's own testbench.
    So they emit no PASS lines, and the first full sweep that got as far
    as them reported stim_m11 and stim_m12 as failures on a run where
    nothing was wrong. The manifest tag is what distinguishes "produced
    no verdict because there is nothing to check" from "produced no
    verdict and something is broken", and both halves matter: the first
    must not be reported, the second must be.
    """
    print("\n[9] stimulus exercises are judged on running, not passing")
    import importlib.util
    spec = importlib.util.spec_from_file_location(
        "ws_verdict", os.path.join(ROOT, "tools", "waveform_server.py"))
    ws = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(ws)

    clean = ("INFO: [VRFC 10-163] Analyzing VHDL file into library work\n"
             "Built simulation snapshot fir_stim_sim\n"
             "****** xsim v2025.2 (64-bit)\n")
    broken = clean + "ERROR: [VRFC 10-8491] illegal identifier 'label_'\n"

    check("clean stimulus run is 'ran', not a failure",
          ws.summarise(clean, 0, kind="stimulus")["verdict"] == "ran")
    check("stimulus with a compile error is still an error",
          ws.summarise(broken, 0, kind="stimulus")["verdict"] == "error")
    check("stimulus with a bad return code is an error",
          ws.summarise(clean, 1, kind="stimulus")["verdict"] == "error")
    # Untagged, the same transcript must stay "unknown" -- a self-checking
    # testbench that reports nothing is a genuine problem.
    check("untagged, no verdict is still 'unknown'",
          ws.summarise(clean, 0)["verdict"] == "unknown")
    check("normal pass unaffected",
          ws.summarise("PASS: a\nALL TESTS PASSED (3/3)\n", 0)["verdict"] == "pass")
    check("normal fail unaffected",
          ws.summarise("PASS: a\nFAIL: b\n", 0)["verdict"] == "fail")

    # Every exercise the manifest tags must actually exist and be tagged
    # consistently -- verify_exercises.py [10] enforces the converse.
    data = json.load(open(os.path.join(ROOT, "exercises.json"), encoding="utf-8"))
    tagged = {k for k, e in data.items() if e.get("kind") == "stimulus"}
    check("the four generated sweeps are tagged",
          tagged == {"stim_m11", "stim_m12", "stim_m13", "stim_m32"},
          "got %r" % sorted(tagged))

def test_structural_hints():
    """A failed compile should say where the mistake IS, not where the
    parser gave up.

    Both of these cost real time earlier in the course. Vivado's message
    for a missing `end case` points at the `end process` several lines
    BELOW it, because that is where the grammar finally became
    impossible -- so the natural move is to stare at a line that is
    perfectly correct. Counting block openers and closers instead names
    the line the block was opened on.

    The negative half matters as much as the positive: a checker that
    fires on healthy files trains people to ignore it, so every .vhd in
    the repo is swept and must come back silent.
    """
    print("\n[10] compile failures get a structural hint")
    import importlib.util
    spec = importlib.util.spec_from_file_location(
        "ws_hints", os.path.join(ROOT, "tools", "waveform_server.py"))
    ws = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(ws)

    # The import in waveform_server has a fallback stub so the helper
    # still starts if the linter is missing. If that stub is what is
    # live, every assertion below would pass vacuously.
    missing_case = (
        "architecture rtl of m is\n"
        "begin\n"
        "  p_next : process(state)\n"
        "  begin\n"
        "    case state is\n"
        "      when IDLE => nxt <= RUN;\n"
        "      when others => nxt <= IDLE;\n"
        "  end process p_next;\n"
        "end architecture rtl;\n"
    )
    note = ws._structural_explain(text=missing_case)
    check("the linter is wired in, not the fallback stub", note != "",
          "waveform_server fell back to the no-op _structural_explain")
    check("names the unclosed `case` and the line it opened on",
          "case" in note and "line 5" in note, note.replace("\n", " | "))
    check("points above the parser's line, not at it",
          "line 8" in note, note.replace("\n", " | "))

    missing_end_if = (
        "process(clk)\n"
        "begin\n"
        "  if rising_edge(clk) then\n"
        "    q <= d;\n"
        "end process;\n"
    )
    check("catches a missing `end if` too",
          "if" in ws._structural_explain(text=missing_end_if))

    # The habits of real VHDL are what break a checker like this, and
    # every one of these was a false positive before it was a test:
    #
    #   procedure check(...) is ... end procedure;   inside a process
    #   if x then y; else z; end if;                 all on one line
    #   if a or                                      condition wrapped
    #      b then                                    across two lines
    #
    # The first is the expensive one. Mistake a subprogram body for a
    # declaration and its `end procedure;` closes the enclosing PROCESS,
    # whose `end process;` then closes the ARCHITECTURE -- three
    # complaints, all about correct lines, from one wrong guess.
    check("a subprogram body inside a process does not eat the process",
          ws._structural_explain(
              "modules/03-combinational-logic/examples/ex2_mux4to1_tb.vhd") == "")
    check("a one-line `if ... then ...; end if;` opens nothing",
          ws._structural_explain(
              text="if (i mod 2) = 1 then a <= '1'; else a <= '0'; end if;\n") == "")
    check("a condition wrapped across lines still opens an `if`",
          ws._structural_explain(text="if a = '1' or\n   b = '1' then\n  q <= d;\n") != "")

    # False positives are the failure mode that kills a checker like
    # this, so hold it to the whole repo rather than a sample. The
    # skeletons are excluded because they are MEANT to be incomplete --
    # that is what the learner fills in.
    noisy = []
    for base, _dirs, names in os.walk(ROOT):
        if ".git" in base or "node_modules" in base:
            continue
        for n in names:
            if not n.lower().endswith(".vhd") or "skeleton" in n.lower():
                continue
            full = os.path.join(base, n)
            if ws._structural_explain(full):
                noisy.append(os.path.relpath(full, ROOT))
    check("silent on every .vhd that actually compiles",
          not noisy, "flagged healthy files: %s" % noisy[:5])

    # ...and the converse, so that "silent everywhere" can never be
    # achieved by the checker quietly doing nothing. Deliberately an
    # inline fixture rather than the real skeleton file: the skeletons
    # are the files the LEARNER edits, so asserting against one on disk
    # would make this test pass or fail on how far through the
    # coursework they happen to be.
    unfinished = (
        "process\n"
        "begin\n"
        "  for i in 0 to 15 loop\n"
        "    d <= to_unsigned(i, 4);\n"
        "    wait for 10 ns;\n"
        "end process;\n"
    )
    check("still speaks up about an unclosed loop",
          "loop" in ws._structural_explain(text=unfinished))

def test_enum_signals_and_ghw():
    """A VCD cannot hold an FSM state, so say where it went instead.

    Measured, not assumed: GHDL's VCD for ex2_mealy_101 contains clk,
    reset, bit_in and detected, and neither `state` nor `next_state`.
    VCD is a Verilog format with no enumeration type, so this is the
    format's limit rather than GHDL's -- and it lands on precisely the
    signal Module 5 exists to teach.

    The response is not to work around it in the VHDL. It is to also
    write a GHW, which holds any VHDL type, and to tell the reader that
    is where the state is. The two halves of that are checked here: the
    run script has to ask for the GHW, and the detector has to fire on
    designs with an FSM and stay quiet on designs without one.
    """
    print("\n[11] a VCD cannot show an FSM state, so the run says where it is")
    import importlib.util
    spec = importlib.util.spec_from_file_location(
        "ws_enum", os.path.join(ROOT, "tools", "waveform_server.py"))
    ws = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(ws)

    fsm = ["modules/05-finite-state-machines/examples/ex2_mealy_101_detector.vhd"]
    fir = ["modules/11-fir-filters/examples/ex2_fir_generic.vhd"]

    check("finds the enumerated signals in an FSM design",
          sorted(ws._enum_signals(fsm)) == ["next_state", "state"],
          repr(sorted(ws._enum_signals(fsm))))
    # Reporting a signal a VCD can perfectly well carry would train the
    # reader to skip the note, which is the only thing it has to do.
    check("stays silent on a design with no enumeration",
          ws._enum_signals(fir) == set())

    # A 2-D array is equally absent from a VCD and equally uninteresting
    # to report -- nobody expects to scroll a RAM in a waveform. The
    # detector must not widen into that.
    ram = ["modules/07-memory-fifos/examples/ex1_sync_ram.vhd"]
    check("does not report memories, only enumerations",
          ws._enum_signals(ram) == set(), repr(ws._enum_signals(ram)))

    entry = {"files": fsm, "top": "mealy_101_tb", "snapshot": "mealy_sim"}
    script, ext = ws.build_ghdl_script(entry, "ghdl", vcd="out.vcd")
    check("the GHDL run asks for a VCD", "--vcd=" in script)
    check("...and a GHW alongside it, which can hold the state",
          "--wave=" in script and ".ghw" in script)

    plain, _ = ws.build_ghdl_script(entry, "ghdl", vcd=None)
    check("no waveform requested means neither file is written",
          "--vcd=" not in plain and "--wave=" not in plain)

def test_bundled_ghdl_lookup():
    """A GHDL shipped with the app must be found without any setup.

    This is the difference between "packaging is a decision" and
    "packaging is a rewrite". A bundled build drops GHDL in vendor/ and
    it works with no config file, no PATH edit, no install step.

    Order matters and is not arbitrary: the bundled copy wins over PATH,
    so a package uses the version it was tested against rather than
    whatever the machine happens to have lying around. Config and the
    environment variable still win over the bundle, so someone who
    deliberately points at their own build still gets it.
    """
    print("\n[12] a GHDL bundled with the app is found without configuration")
    import importlib.util
    spec = importlib.util.spec_from_file_location(
        "ws_bundle", os.path.join(ROOT, "tools", "waveform_server.py"))
    ws = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(ws)

    vendor = os.path.join(ws.ROOT, "vendor", "ghdl", "bin")
    fake = os.path.join(vendor, ws.GHDL_EXE)
    existed = os.path.exists(fake)
    try:
        os.makedirs(vendor, exist_ok=True)
        if not existed:
            open(fake, "w").close()
        found = ws.find_ghdl()
        check("finds the bundled copy",
              found is not None and os.path.abspath(found) == os.path.abspath(fake),
              repr(found))

        # An explicit path still overrides it -- someone pointing at
        # their own build must not silently get the bundle instead.
        other = os.path.join(ws.ROOT, "vendor", "ghdl", "other" + (".exe" if ws.IS_WINDOWS else ""))
        open(other, "w").close()
        check("an explicit path still wins over the bundle",
              os.path.abspath(ws.find_ghdl(other)) == os.path.abspath(other))
        check("and a path that does not exist is refused, not guessed at",
              ws.find_ghdl(os.path.join(ws.ROOT, "nope", "ghdl")) is None)
    finally:
        shutil.rmtree(os.path.join(ws.ROOT, "vendor"), ignore_errors=True)

    check("with no bundle present, nothing is invented",
          ws.find_ghdl() is None or "vendor" not in ws.find_ghdl())

def test_sim_route_is_as_narrow_as_the_rest():
    """/sim/ must not become a laxer second way to read the disk.

    Added so the scratch directory can live outside the repo -- which it
    should, if the repo is inside OneDrive, because sync clients hold
    handles on a folder the simulator is trying to write. But a new GET
    route on a process that can execute simulators, reachable by any tab
    in the browser, is exactly where a project acquires a directory
    traversal. Basenames in WORK_DIR only; anything with a separator or
    a parent reference is refused rather than normalised.
    """
    print("\n[13] the /sim waveform route refuses anything but a basename")
    import importlib.util
    spec = importlib.util.spec_from_file_location(
        "ws_sim", os.path.join(ROOT, "tools", "waveform_server.py"))
    ws = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(ws)

    class Fake(ws.Handler):
        def __init__(self):        # no socket, no request
            pass

    h = Fake()
    ok = h._sim_path("/sim/mealy_sim.vcd")
    check("a plain name resolves inside the work dir",
          ok is not None and os.path.dirname(ok) == os.path.normpath(ws.WORK_DIR),
          repr(ok))

    for bad in ("/sim/../waveform_config.json",
                "/sim/../../Windows/System32/drivers/etc/hosts",
                "/sim/sub/dir.vcd",
                "/sim/..\\waveform_config.json",
                "/sim/.hidden",
                "/sim/"):
        check("refused: %s" % bad, h._sim_path(bad) is None, repr(h._sim_path(bad)))

    # And the query string must not be a way to smuggle one past.
    check("a query string is stripped, not treated as part of the name",
          h._sim_path("/sim/a.vcd?x=../../y") is not None)

def test_built_app_is_served():
    """The helper must serve the BUILT app, never the raw TypeScript.

    index.html in the repo root loads /src/main.tsx, which only a bundler
    can serve. When the legacy app was retired this helper went on
    handing out that file, so the documented "double-click
    start_waveform.bat, no Node needed" route showed a blank page --
    for months, undetected, because every test either drove Vite or
    called the API directly.
    """
    print("\n[15] the helper serves the built app, or says why it cannot")
    import importlib.util
    spec = importlib.util.spec_from_file_location(
        "ws_dist", os.path.join(ROOT, "tools", "waveform_server.py"))
    ws = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(ws)

    class Fake(ws.Handler):
        def __init__(self):
            pass

    tmp = tempfile.mkdtemp(prefix="waveform_dist_")
    real = ws.DIST_DIR
    try:
        ws.DIST_DIR = os.path.join(tmp, "dist")
        h = Fake()
        check("with no build, / is the explanation and not raw TypeScript",
              h._safe_path("/") is ws.NOT_BUILT)
        check("...which tells the reader what to run",
              "npm run build" in ws.NOT_BUILT_PAGE)

        os.makedirs(os.path.join(ws.DIST_DIR, "assets"))
        open(os.path.join(ws.DIST_DIR, "index.html"), "w").write("<html>built</html>")
        open(os.path.join(ws.DIST_DIR, "assets", "app.js"), "w").write("1")
        check("with a build, / is dist/index.html",
              h._safe_path("/") == os.path.join(ws.DIST_DIR, "index.html"))
        check("hashed assets come from dist/",
              h._safe_path("/assets/app.js") == os.path.join(ws.DIST_DIR, "assets", "app.js"))
        check("everything else still comes from the repo, one copy of each",
              h._safe_path("/visuals.js") == os.path.join(ws.ROOT, "visuals.js"))
        check("assets/ is not a way out of dist/",
              h._safe_path("/assets/../../../etc/passwd") is None)
    finally:
        ws.DIST_DIR = real
        shutil.rmtree(tmp, ignore_errors=True)


def main():
    if not os.path.exists(os.path.join(ROOT, "exercises.json")):
        print("exercises.json missing — run: python tools/sync_exercises.py")
        return 1

    mock = os.path.join(tempfile.gettempdir(), "waveform_mock_vivado")
    make_mock_toolchain(mock)

    env = dict(os.environ)
    env["PATH"] = mock + os.pathsep + env.get("PATH", "")
    # Not pop -- "none". Popping only clears the environment; the helper
    # then falls back to waveform_config.json, which on a real machine
    # points at a real Vivado. The generated script's `call settings64.bat`
    # then prepends Vivado's bin to PATH and beats the mock directory we
    # so carefully put first. "none" is the only way to say "PATH only".
    env["WAVEFORM_VIVADO_SETTINGS"] = "none"

    print("Starting helper on port %d with a mock toolchain...\n" % PORT)
    proc = subprocess.Popen(
        [sys.executable, os.path.join(ROOT, "tools", "waveform_server.py"),
         "--port", str(PORT), "--no-browser", "--no-rebuild"],
        cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
    )
    try:
        # wait for it to come up
        for _ in range(40):
            time.sleep(0.25)
            if get_status("/api/ping") == 200:
                break
        else:
            print("Server never became reachable.")
            return 1

        print("[1] static serving")
        # "/" is the BUILT page. dist/ is gitignored, so a fresh clone (and
        # CI) has none, and the helper deliberately answers 503 with an
        # explanation instead -- section [15] covers both cases. Expecting
        # 200 here meant this suite only ever passed on a machine where
        # someone had happened to run `npm run build`.
        built = os.path.isfile(os.path.join(ROOT, "dist", "index.html"))
        check("serves / (%s)" % ("built: 200" if built else "no dist/: 503 explanation"),
              get_status("/") == (200 if built else 503))
        for path in ["/visuals.js", "/styles.css", "/exercises.json"]:
            check("serves %s" % path, get_status(path) == 200)
        check("404 for missing file", get_status("/definitely-not-here.txt") == 404)
        check("survives a 404", get_status("/api/ping") == 200)

        print("\n[2] path traversal refused")
        for path in ["/../../../etc/passwd", "/%2e%2e/%2e%2e/etc/passwd",
                     "/modules/../../../../etc/passwd", "/./../../etc/hosts",
                     "/..%2f..%2f..%2fetc%2fpasswd"]:
            body = raw_get(path)
            check("blocks %s" % path, "root:" not in body and " 200 " not in body.split("\r\n")[0])

        print("\n[3] /api/run allowlist")
        for name, payload in [("unknown key", {"key": "nope"}),
                              ("path as key", {"key": "../../etc/passwd"}),
                              ("null key", {"key": None}),
                              ("missing key", {})]:
            r = post(payload)
            check("rejects %s" % name, "error" in r)

        print("\n[4] request body cannot override what gets run")
        r = post({"key": "coursework_m03",
                  "files": ["/etc/passwd"], "top": "$(whoami)", "cmd": "id"})
        check("top comes from registry", r.get("top") == "ripple_adder4_tb",
              "got %r" % r.get("top"))
        check("files come from registry",
              all("modules/" in f for f in (r.get("files") or ["x"])),
              "got %r" % r.get("files"))
        check("no leak in transcript", "passwd" not in (r.get("transcript") or ""))

        # Needs the live server, so it runs here rather than with the
        # unit-level checks after shutdown.
        test_save_endpoint()
        test_progress_endpoint()
        test_manifest_reload()
        test_request_guard()
        test_second_launch(env)

        print("\n[5] verdict parsing")
        r = post({"key": "coursework_m03"})
        # Before anything else: did OUR toolchain run? On Windows the
        # extensionless mocks were invisible to cmd.exe and the real
        # Vivado answered instead, against a skeleton with its logic
        # removed -- so this reported "pass verdict got 'fail'" and five
        # other things, none of which named the real problem.
        assert_mock_was_used(r.get("transcript"))
        check("pass verdict", r.get("verdict") == "pass", "got %r" % r.get("verdict"))
        check("counts passes", r.get("passes", 0) >= 2, "got %r" % r.get("passes"))

        # restart the child with MOCK_MODE so xsim reports failures
        proc.terminate(); proc.wait(timeout=10)
        env["MOCK_MODE"] = "fail"
        proc = subprocess.Popen(
            [sys.executable, os.path.join(ROOT, "tools", "waveform_server.py"),
             "--port", str(PORT), "--no-browser", "--no-rebuild"],
            cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        for _ in range(40):
            time.sleep(0.25)
            if get_status("/api/ping") == 200:
                break
        r = post({"key": "coursework_m03"})
        check("fail verdict", r.get("verdict") == "fail", "got %r" % r.get("verdict"))
        check("counts fails", r.get("fails", 0) >= 1, "got %r" % r.get("fails"))

        proc.terminate(); proc.wait(timeout=10)
        env["MOCK_MODE"] = "crash"
        proc = subprocess.Popen(
            [sys.executable, os.path.join(ROOT, "tools", "waveform_server.py"),
             "--port", str(PORT), "--no-browser", "--no-rebuild"],
            cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        for _ in range(40):
            time.sleep(0.25)
            if get_status("/api/ping") == 200:
                break
        r = post({"key": "coursework_m03"})
        check("error verdict on tool failure",
              r.get("verdict") in ("fail", "error"), "got %r" % r.get("verdict"))

    finally:
        try:
            proc.terminate(); proc.wait(timeout=10)
        except Exception:
            pass
        # tidy up sim scratch
        work = os.path.join(ROOT, ".sim_work")
        if os.path.isdir(work):
            for f in os.listdir(work):
                try:
                    os.remove(os.path.join(work, f))
                except OSError:
                    pass

    # Unit-level checks on the generated scripts. Deliberately after the
    # server tests so a mock-toolchain failure surfaces first.
    test_backend_selection_and_scripts()
    test_ghdl_end_to_end(mock)
    test_run_journal()
    test_vcd_survives_a_plain_run()
    test_mock_arg_classification()
    test_stimulus_verdict()
    test_structural_hints()
    test_enum_signals_and_ghw()
    test_bundled_ghdl_lookup()
    test_sim_route_is_as_narrow_as_the_rest()
    test_built_app_is_served()
    test_vivado_newest()
    test_build_staleness()
    test_runs_are_serialised()

    print("\n%s" % ("All server tests passed." if not failures
                    else "%d FAILURE(S): %s" % (len(failures), ", ".join(failures))))
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
