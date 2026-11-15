#!/usr/bin/env python3
"""Build a zip that someone else can unpack and run.

    npm run build
    python tools/make_release.py

WHAT THE RECIPIENT NEEDS
------------------------
Python 3 and one VHDL simulator. Not Node, not npm, not a build step.
They unzip, double-click start_waveform.bat, and the helper serves the
app it was built into. GHDL is one command if they have no simulator:

    winget install ghdl.ghdl.ucrt64.mcode

WHY A ZIP AND NOT AN INSTALLER (YET)
------------------------------------
An installer earns its keep by removing prerequisites, and the only
ones left are Python and a simulator. Wrapping this in Tauri or
Electron would add a native shell around a page that already runs in
the browser the recipient has open, and would still have to solve
"where is Python" and "where is the simulator". That is the right next
step when there is a second user asking for it, not before.

WHAT IS LEFT OUT, AND WHY
-------------------------
  node_modules, src, tools/test_*    build inputs; dist/ is the output
  progress.json, run_log.jsonl       the AUTHOR'S progress and history
  waveform_config.json               the AUTHOR'S install paths
  *.orig, *.discarded, .sim_work     the author's in-progress coursework

The coursework skeletons are taken from GIT (`git show HEAD:path`), not
from the working tree. The author learns from this same folder, so the
skeleton files on disk are part-finished answers -- shipping those
would hand every recipient somebody else's half-done homework in place
of the exercise.
"""
import json
import os
import subprocess
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

RUNTIME_TOOLS = {"waveform_server.py", "vhdl_lint.py"}
TOP_LEVEL = [
    "visuals.js", "exercises.json", "README.md", "LICENSE", "THIRD_PARTY.md",
    "start_waveform.bat", "check_python.bat", "run_all.bat", "run_test.bat",
]
SKIP_SUFFIX = (".orig", ".discarded", ".pyc", ".log", ".jou", ".wdb", ".vcd", ".ghw")


def committed_modules():
    """Every file under modules/ as COMMITTED: {relative path: bytes}.

    One `git archive` rather than a `git show` per file. The per-file
    version took over two minutes on a OneDrive-backed folder, which is
    long enough that the first run of this script was killed by a
    timeout before it wrote anything.
    """
    import io
    import tarfile
    r = subprocess.run(["git", "archive", "--format=tar", "HEAD", "modules"],
                       cwd=ROOT, capture_output=True)
    if r.returncode != 0:
        sys.exit("git archive failed: " + r.stderr.decode("utf-8", "replace"))
    out = {}
    with tarfile.open(fileobj=io.BytesIO(r.stdout)) as tar:
        for m in tar.getmembers():
            if m.isfile():
                out[m.name] = tar.extractfile(m).read()
    return out


def collect():
    """(archive_name, bytes) for everything that ships."""
    out, notes = [], []
    dist = os.path.join(ROOT, "dist")
    if not os.path.isfile(os.path.join(dist, "index.html")):
        sys.exit("dist/ is missing -- run `npm run build` first.")
    for base, _dirs, names in os.walk(dist):
        for n in names:
            full = os.path.join(base, n)
            out.append((os.path.relpath(full, ROOT), open(full, "rb").read()))

    norm = lambda b: b.replace(b"\r\n", b"\n")
    for rel, data in sorted(committed_modules().items()):
        if rel.endswith(SKIP_SUFFIX):
            continue
        local = os.path.join(ROOT, rel)
        if os.path.isfile(local) and norm(open(local, "rb").read()) != norm(data):
            notes.append("edited locally, shipped as committed: " + rel)
        out.append((rel, data))

    for n in sorted(RUNTIME_TOOLS):
        out.append((os.path.join("tools", n), open(os.path.join(ROOT, "tools", n), "rb").read()))
    for n in TOP_LEVEL:
        full = os.path.join(ROOT, n)
        if os.path.isfile(full):
            out.append((n, open(full, "rb").read()))
        elif n in ("LICENSE",):
            notes.append("NO LICENSE FILE -- decide one before sharing this publicly")
    return out, notes


def main():
    version = json.load(open(os.path.join(ROOT, "package.json"), encoding="utf-8")).get("version", "0")
    name = "waveform-%s" % version
    files, notes = collect()
    target = os.path.join(ROOT, name + ".zip")
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as z:
        for rel, data in files:
            z.writestr(name + "/" + rel.replace("\\", "/"), data)
    size = os.path.getsize(target)
    print("%s  %d files  %.1f MB" % (os.path.basename(target), len(files), size / 1e6))
    for n in notes:
        print("  note:", n)
    return 0


if __name__ == "__main__":
    sys.exit(main())
