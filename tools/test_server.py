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


def check(name, cond, detail=""):
    if cond:
        print("  ok    %s" % name)
    else:
        print("  FAIL  %s %s" % (name, detail))
        failures.append(name)


def make_mock_toolchain(path):
    os.makedirs(path, exist_ok=True)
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
    for name, body in tools.items():
        p = os.path.join(path, name)
        with open(p, "w", newline="\n") as fh:
            fh.write(body)
        os.chmod(p, 0o755)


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
    s.sendall(("GET %s HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n" % path).encode())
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


def main():
    if not os.path.exists(os.path.join(ROOT, "exercises.json")):
        print("exercises.json missing — run: python tools/sync_exercises.py")
        return 1

    mock = os.path.join(tempfile.gettempdir(), "waveform_mock_vivado")
    make_mock_toolchain(mock)

    env = dict(os.environ)
    env["PATH"] = mock + os.pathsep + env.get("PATH", "")
    env.pop("WAVEFORM_VIVADO_SETTINGS", None)

    print("Starting helper on port %d with a mock toolchain...\n" % PORT)
    proc = subprocess.Popen(
        [sys.executable, os.path.join(ROOT, "tools", "waveform_server.py"),
         "--port", str(PORT), "--no-browser"],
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
        for path in ["/", "/app.js", "/visuals.js", "/styles.css", "/exercises.json"]:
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
        r = post({"key": "coursework_m01",
                  "files": ["/etc/passwd"], "top": "$(whoami)", "cmd": "id"})
        check("top comes from registry", r.get("top") == "ripple_adder4_tb",
              "got %r" % r.get("top"))
        check("files come from registry",
              all("modules/" in f for f in (r.get("files") or ["x"])),
              "got %r" % r.get("files"))
        check("no leak in transcript", "passwd" not in (r.get("transcript") or ""))

        print("\n[5] verdict parsing")
        r = post({"key": "coursework_m01"})
        check("pass verdict", r.get("verdict") == "pass", "got %r" % r.get("verdict"))
        check("counts passes", r.get("passes", 0) >= 2, "got %r" % r.get("passes"))

        # restart the child with MOCK_MODE so xsim reports failures
        proc.terminate(); proc.wait(timeout=10)
        env["MOCK_MODE"] = "fail"
        proc = subprocess.Popen(
            [sys.executable, os.path.join(ROOT, "tools", "waveform_server.py"),
             "--port", str(PORT), "--no-browser"],
            cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        for _ in range(40):
            time.sleep(0.25)
            if get_status("/api/ping") == 200:
                break
        r = post({"key": "coursework_m01"})
        check("fail verdict", r.get("verdict") == "fail", "got %r" % r.get("verdict"))
        check("counts fails", r.get("fails", 0) >= 1, "got %r" % r.get("fails"))

        proc.terminate(); proc.wait(timeout=10)
        env["MOCK_MODE"] = "crash"
        proc = subprocess.Popen(
            [sys.executable, os.path.join(ROOT, "tools", "waveform_server.py"),
             "--port", str(PORT), "--no-browser"],
            cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        for _ in range(40):
            time.sleep(0.25)
            if get_status("/api/ping") == 200:
                break
        r = post({"key": "coursework_m01"})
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

    print("\n%s" % ("All server tests passed." if not failures
                    else "%d FAILURE(S): %s" % (len(failures), ", ".join(failures))))
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
