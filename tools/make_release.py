#!/usr/bin/env python3
"""Build a zip that someone else can unpack and run.

    npm run release            (or: python tools/make_release.py)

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

EVERYTHING COURSE-SHAPED COMES FROM GIT, NOT THE WORKING TREE
-------------------------------------------------------------
The author learns from this same folder, so the coursework skeletons on
disk are part-finished answers. Shipping those would hand every
recipient somebody else's half-done homework in place of the exercise.

That used to be true of the .vhd FILES only. The page is a Vite bundle,
and src/lib/vhdl.ts inlines every .vhd into it -- from the working tree.
So the listings in a release showed the half-done answers while the
files beside them were blank. This script now:

  * builds the page itself, with WAVEFORM_RELEASE=1, which makes the
    bundler read edited .vhd files from HEAD (see vite.config.ts);
  * takes modules/ AND exercises.json from HEAD, so the manifest can
    never name a file the zip does not contain;
  * checks both of those before writing anything, and refuses to
    produce a zip that fails either check.
"""
import io
import json
import os
import shutil
import subprocess
import sys
import tarfile
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

RUNTIME_TOOLS = {"waveform_server.py", "vhdl_lint.py", "make_shortcuts.ps1", "waveform.ico"}
TOP_LEVEL = [
    "START_HERE.txt", "visuals.js", "README.md", "LICENSE", "THIRD_PARTY.md",
    "start_waveform.bat", "make_desktop_shortcut.bat", "check_python.bat",
    "run_all.bat", "run_test.bat",
]
# Without these a recipient has no way in: refuse rather than ship a zip
# that opens to a folder of files and no instructions.
REQUIRED = ["START_HERE.txt", "start_waveform.bat", "make_desktop_shortcut.bat",
            "tools/waveform_server.py", "tools/make_shortcuts.ps1"]
# From git, like modules/: the manifest has to describe the shipped files.
COMMITTED_TREES = ["modules", "common", "exercises.json"]
SKIP_SUFFIX = (".orig", ".discarded", ".pyc", ".log", ".jou", ".wdb", ".vcd", ".ghw")


def git(*args):
    r = subprocess.run(["git"] + list(args), cwd=ROOT, capture_output=True)
    if r.returncode != 0:
        sys.exit("git %s failed: %s" % (" ".join(args), r.stderr.decode("utf-8", "replace")))
    return r.stdout


def committed(paths):
    """Every file under `paths` as COMMITTED: {relative path: bytes}.

    One `git archive` rather than a `git show` per file. The per-file
    version took over two minutes on a OneDrive-backed folder.
    """
    present = [p for p in paths if git("ls-tree", "--name-only", "HEAD", p).strip()]
    out = {}
    with tarfile.open(fileobj=io.BytesIO(git("archive", "--format=tar", "HEAD", *present))) as tar:
        for m in tar.getmembers():
            if m.isfile():
                out[m.name] = tar.extractfile(m).read()
    return out


def locally_edited():
    """Tracked files under modules/ whose working copy differs from HEAD."""
    return [l for l in git("ls-files", "-m", "--", "modules").decode().splitlines() if l]


def build():
    # npm.cmd first on Windows: a bare "npm" can resolve to the
    # extensionless POSIX shim npm ships beside it (Git Bash finds it),
    # which CreateProcess cannot run.
    npm = (shutil.which("npm.cmd") if os.name == "nt" else None) or shutil.which("npm")
    if not npm:
        sys.exit("npm not found -- a release needs the page built first.")
    env = dict(os.environ, WAVEFORM_RELEASE="1")
    print("building the page (WAVEFORM_RELEASE=1: VHDL as committed)...")
    r = subprocess.run([npm, "run", "build"], cwd=ROOT, env=env)
    if r.returncode != 0:
        sys.exit("npm run build failed.")


def check_bundle_is_committed(dist_files):
    """Refuse if any locally edited .vhd's OWN text reached the bundle.

    For each edited file, take the lines that exist only in the working
    copy -- the learner's additions -- and look for them in the built JS.
    Lines shorter than 16 characters are skipped: `end if;` proves
    nothing either way.
    """
    js = b"\n".join(data for rel, data in dist_files if rel.endswith(".js"))
    text = js.decode("utf-8", "replace")
    leaks = []
    for rel in locally_edited():
        if not rel.endswith(".vhd"):
            continue
        local = open(os.path.join(ROOT, rel), encoding="utf-8", errors="replace").read()
        head = git("show", "HEAD:" + rel).decode("utf-8", "replace")
        head_lines = set(l.strip() for l in head.splitlines())
        mine = [l.strip() for l in local.splitlines()
                if len(l.strip()) >= 16 and l.strip() not in head_lines]
        # JSON-escaped, since the bundle stores the file as a JS string.
        hits = [l for l in mine if json.dumps(l)[1:-1] in text or l in text]
        if hits:
            leaks.append("%s: %r" % (rel, hits[0]))
    return leaks


def check_manifest(shipped):
    missing = []
    manifest = json.loads(shipped["exercises.json"].decode("utf-8"))
    for key, entry in manifest.items():
        for f in entry.get("files", []):
            if f.replace("\\", "/") not in shipped:
                missing.append("%s -> %s" % (key, f))
    return missing


def collect():
    """(archive_name, bytes) for everything that ships, plus notes."""
    out, notes = [], []
    dist = os.path.join(ROOT, "dist")
    if not os.path.isfile(os.path.join(dist, "index.html")):
        sys.exit("dist/ is missing -- the build did not produce it.")
    dist_files = []
    for base, _dirs, names in os.walk(dist):
        for n in names:
            full = os.path.join(base, n)
            dist_files.append((os.path.relpath(full, ROOT).replace("\\", "/"),
                               open(full, "rb").read()))
    out += dist_files

    norm = lambda b: b.replace(b"\r\n", b"\n")
    shipped = {}
    for rel, data in sorted(committed(COMMITTED_TREES).items()):
        if rel.endswith(SKIP_SUFFIX):
            continue
        local = os.path.join(ROOT, rel)
        if os.path.isfile(local) and norm(open(local, "rb").read()) != norm(data):
            notes.append("edited locally, shipped as committed: " + rel)
        shipped[rel] = data
        out.append((rel, data))

    for n in sorted(RUNTIME_TOOLS):
        out.append(("tools/" + n, open(os.path.join(ROOT, "tools", n), "rb").read()))
    for n in TOP_LEVEL:
        full = os.path.join(ROOT, n)
        if os.path.isfile(full):
            out.append((n, open(full, "rb").read()))
        elif n == "LICENSE":
            notes.append("NO LICENSE FILE -- decide one before sharing this publicly")

    problems = ["bundle contains a locally edited listing: " + l
                for l in check_bundle_is_committed(dist_files)]
    problems += ["exercises.json names a file the zip lacks: " + m
                 for m in check_manifest(shipped)]
    names = {rel for rel, _ in out}
    problems += ["missing from the zip: " + r for r in REQUIRED if r not in names]
    return out, notes, problems


def main():
    if "--no-build" not in sys.argv:
        build()
    version = json.load(open(os.path.join(ROOT, "package.json"), encoding="utf-8")).get("version", "0")
    name = "waveform-%s" % version
    files, notes, problems = collect()
    if problems:
        for p in problems:
            print("  REFUSED:", p)
        print("No zip written. (A bundle built without WAVEFORM_RELEASE=1 is the usual cause:"
              " run this script, not `npm run build` followed by --no-build.)")
        return 1
    target = os.path.join(ROOT, name + ".zip")
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as z:
        for rel, data in files:
            z.writestr(name + "/" + rel, data)
    size = os.path.getsize(target)
    print("%s  %d files  %.1f MB" % (os.path.basename(target), len(files), size / 1e6))
    print("  checked: no locally edited listing in the bundle; every exercise file present")
    for n in notes:
        print("  note:", n)
    return 0


if __name__ == "__main__":
    sys.exit(main())
