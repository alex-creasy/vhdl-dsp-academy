#!/usr/bin/env python3
"""
verify_exercises.py — check the runnable-exercise manifest.

    python tools/verify_exercises.py

WHAT CHANGED
------------
exercises.json used to be GENERATED from a RUN_COMMANDS object inside
app.js, because that file was the source of truth for everything. With
app.js retired, exercises.json IS the source: it's already a clean,
readable manifest, it's what the Python helper allowlists against, and
generating it from somewhere else would only reintroduce a second copy
to drift.

So this validates rather than generates:

  1. every file an exercise lists actually exists
  2. every exercise key referenced by a `run` block in src/content
     exists in the manifest (a typo'd key would otherwise only show up
     as a broken button at runtime)
  3. every exercise is reachable — an entry nothing references is dead
     weight, usually a leftover from a renamed module
  4. top-level entity names look like they belong to the listed files
  5. run_test.bat, the no-Node fallback runner, still knows about every
     exercise
  6. testbench pass/fail tallies aren't silently collapsing (two signal
     increments in one process execution keep only the last, so "3
     checks passed" reports as 1/1)
  7. every .vhd is plain ASCII -- Vivado rejects non-graphic characters
     inside string literals
  8. no illegal VHDL identifiers -- a basic identifier may not end with
     an underline or contain two consecutive ones
  9. every testbench with a free-running clock has std.env.stop, or it
     passes its checks and then hangs forever
 10. exercises driving a generated stimulus file are tagged
     "kind": "stimulus", so the sweep judges them on whether they RAN
     rather than on a pass count they were never going to produce

Exit code 0 = all good.
"""

import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MANIFEST = os.path.join(ROOT, "exercises.json")

failures = []
warnings = []


def fail(msg):
    print("  FAIL: %s" % msg)
    failures.append(msg)


def warn(msg):
    print("  warn: %s" % msg)
    warnings.append(msg)


def ok(msg):
    print("  ok:   %s" % msg)


def will_hang(path):
    """A testbench with a free-running clock and no way to stop.

    `clk <= not clk after 5 ns;` schedules an event forever. When every
    process has finished and suspended on a bare `wait;`, the simulator
    still has that clock event queued -- so `run all` never returns. The
    testbench passes all its checks and then hangs, which from the
    outside is indistinguishable from a design that deadlocked.

    std.env.stop is the VHDL-2008 way to say "the test is over".

    Found by a sweep that sat on one exercise for ten minutes. Three of
    this course's testbenches had it, all in M11, and every one of them
    would have hung the app's RUN button too.
    """
    src = open(path, encoding="utf-8", errors="replace").read()
    code = "\n".join(l.split("--")[0] for l in src.split("\n"))
    clocked = re.search(r"<=\s*not\s+\w+\s+after\b", code)
    stops = "std.env.stop" in code or re.search(r"severity\s+failure", code)
    return bool(clocked) and not stops


def illegal_identifiers(path):
    """VHDL basic identifiers that the analyser will reject outright.

        ERROR: [VRFC 10-8491] illegal identifier 'label_'

    The rule (LRM 15.4) is that a basic identifier may not end with an
    underline and may not contain two consecutive underlines. `label_`
    reads perfectly naturally to anyone used to a language where a
    trailing underscore avoids a keyword clash -- which is exactly why I
    typed it -- and VHDL simply does not allow it.

    Same family as check [7]: a hard analyser error that no amount of
    reading the file catches, sitting in a testbench nobody had run.
    """
    hits = []
    for n, line in enumerate(open(path, encoding="utf-8", errors="replace"), 1):
        code = line.split("--")[0]
        for m in re.finditer(r"\b[A-Za-z][A-Za-z0-9_]*", code):
            w = m.group(0)
            if w.endswith("_") or "__" in w:
                hits.append((n, w))
    return hits


def non_ascii(path):
    """Bytes above 127 in a .vhd file, with line numbers.

    Vivado's analyser rejects a non-graphic character inside a string
    literal outright:

        ERROR: [VRFC 10-488] character with value 0x80 is not a graphic
        literal character

    0x80 is the middle byte of a UTF-8 em dash. An em dash in a COMMENT
    is tolerated -- which is precisely why this went unnoticed: 135 files
    contained one, most of them harmlessly, and the seventeen that had
    one inside a `report` string were a compile error waiting for
    somebody to run that particular exercise.

    So this refuses non-ASCII anywhere in a .vhd rather than trying to
    decide which positions are safe. There is nothing an em dash does in
    a hardware description that a hyphen does not.
    """
    hits = []
    with open(path, "rb") as fh:
        for n, line in enumerate(fh, 1):
            bad = sorted({b for b in line if b > 127})
            if bad:
                hits.append((n, " ".join("0x%02x" % b for b in bad)))
    return hits


_TOK = re.compile(
    r"(?P<open>\bif\b|\bcase\b)"
    r"|(?P<branch>\belsif\b|\belse\b|\bwhen\b)"
    r"|(?P<close>\bend\s+if\b|\bend\s+case\b)"
    r"|(?P<wait>\bwait\b)"
    r"|(?P<cnt>\b(pass_count|fail_count)\s*<=)"
)


_PROC = re.compile(
    r"\bprocedure\s+(\w+)\b(.*?)\bend\s+procedure\b", re.S | re.I
)


def _end_of_call(text, open_paren):
    """Index just past the ')' matching the '(' at `open_paren`."""
    depth, i, n = 0, open_paren, len(text)
    while i < n:
        c = text[i]
        if c == '"':                       # skip a string literal
            i += 1
            while i < n and text[i] != '"':
                i += 1
        elif c == "(":
            depth += 1
        elif c == ")":
            depth -= 1
            if depth == 0:
                return i + 1
        i += 1
    return -1


def _inline_tally_procedures(text):
    """Inline the body of any procedure that bumps a tally, at its calls.

    A procedure doing `pass_count <= pass_count + 1` appears ONCE in the
    file however many times it is called, so scanning for adjacent
    assignments finds nothing. That is how a testbench with twelve
    back-to-back check() calls sat here reporting 1/1.

    The body is substituted rather than a synthesised increment, and that
    detail matters twice over. Its `if`/`else` says the pass and fail
    tallies are mutually exclusive, so a single call isn't mistaken for a
    collapse. And any `wait` inside the body -- which several of this
    course's check procedures have, to let the DUT settle -- is what
    makes repeated calls safe. Dropping either produces false positives
    on correct testbenches, which is worse than the bug being hunted.
    """
    procs, waiters = {}, set()
    for m in _PROC.finditer(text):
        name, body = m.group(1), m.group(2)
        if re.search(r"\b(pass_count|fail_count)\s*<=", body):
            # Strip the parameter list; keep the statements after `is`.
            stmts = body.split(" is", 1)[-1]
            procs[name.lower()] = stmts.replace("\n", " ")
        elif re.search(r"\bwait\b", body):
            # No tally, but it suspends -- and a suspension between two
            # checks is exactly what makes them safe. Blanking it away
            # would invent collapses in correct testbenches.
            waiters.add(name.lower())
        text = text[: m.start()] + (" " * (m.end() - m.start())) + text[m.end():]

    if not procs:
        return text

    # Paren-less calls to a suspending procedure, e.g. `wait_for_done;`.
    for w in waiters:
        text = re.sub(r"(?<![\w.])%s\s*(\(|;)" % re.escape(w),
                      lambda m: " wait; " + (m.group(1) if m.group(1) == "(" else ";"),
                      text, flags=re.I)

    out, i = [], 0
    for m in re.finditer(r"(?<![\w.])(\w+)\s*\(", text):
        if m.start() < i:
            continue
        body = procs.get(m.group(1).lower())
        if body is None:
            continue
        end = _end_of_call(text, m.end() - 1)
        if end < 0:
            continue
        out.append(text[i:m.start()])
        out.append(body)
        i = end
    out.append(text[i:])
    return "".join(out)


def collapsing_tallies(path):
    """Find pass_count/fail_count SIGNAL assignments that silently collapse.

    Every testbench in this course ends with a tally: "ALL TESTS PASSED
    (3/3)". When the counters are signals and two increments run in the
    same process execution with no `wait` between them, VHDL keeps only
    the LAST assignment — both schedule the same value, since both read
    the same pre-update count. Three checks therefore report 1/1.

    The verdict stays correct (`fail_count = 0` is still false if
    anything failed), so this never turns a failure into a pass. It is
    purely a reporting bug — which is exactly why it survived seventeen
    files unnoticed. Use variables inside the process instead.

    Returns a list of line numbers where a collapse would happen.
    """
    text = "\n".join(
        line.split("--")[0]
        for line in open(path, encoding="utf-8", errors="replace").read().split("\n")
    )
    text = _inline_tally_procedures(text)
    stack, uid, events = [], 0, []
    for m in _TOK.finditer(text):
        kind = m.lastgroup
        if kind == "open":
            uid += 1
            stack.append([uid, 0])
        elif kind == "branch":
            if stack:
                stack[-1][1] += 1
        elif kind == "close":
            if stack:
                stack.pop()
        elif kind == "wait":
            events.append(("wait", None, None, None))
        else:
            events.append(("cnt", tuple(map(tuple, stack)), m.start(), m.group(2)))

    hits, last = [], {}
    for kind, branches, pos, sig in events:
        if kind == "wait":
            last.clear()
            continue
        if sig in last:
            prev = dict(last[sig][0])
            here = dict(branches)
            # Assignments in different arms of the same `if` can't both
            # run, so they're fine. Only flag ones that share every
            # enclosing decision.
            if all(prev[k] == here[k] for k in set(prev) & set(here)):
                hits.append(text[:pos].count("\n") + 1)
        last[sig] = (branches, pos)
    return hits


def referenced_keys():
    """Exercise keys used by `run` blocks across src/content.

    Read with a regex rather than by importing the modules: src/content
    pulls in zod for validation, and this script needs to work without an
    npm install (it's also what start_waveform.bat users have). The shape
    is fixed by the schema, so a regex is sufficient and has no
    dependencies.
    """
    keys = []
    content = os.path.join(ROOT, "src", "content")
    if not os.path.isdir(content):
        return keys
    for name in sorted(os.listdir(content)):
        if not name.endswith(".ts"):
            continue
        src = open(os.path.join(content, name), encoding="utf-8").read()
        # run, analysis and stimulus blocks all name an exercise. The
        # pattern used to match only "run", so adding a block kind that
        # references an exercise made this quietly under-report -- and
        # under-reporting here means an orphaned exercise looks fine.
        keys += re.findall(
            r'kind:\s*"(?:run|analysis|stimulus)"\s*,\s*exercise:\s*"([^"]+)"', src)
        # Multi-line blocks put `exercise:` on its own line.
        for m in re.finditer(r'kind:\s*"(?:run|analysis|stimulus)"\s*,', src):
            tail = src[m.end():m.end() + 400]
            found = re.search(r'exercise:\s*"([^"]+)"', tail)
            if found:
                keys.append(found.group(1))
    return keys


RUNNER_HEADER = r"""@echo off
REM ============================================================
REM  run_test.bat  --  run any exercise without starting the helper
REM
REM  GENERATED by tools/verify_exercises.py --write-runner
REM  from exercises.json. Don't hand-edit: regenerate instead.
REM
REM  Double-click for a menu, or pass a key directly:
REM     run_test.bat coursework_m07
REM
REM  This is the no-server fallback. For RUN buttons inside the app,
REM  use `npm run dev`.
REM ============================================================

cd /d "%~dp0"

REM ---- locate Vivado -------------------------------------------------
set VIVADO_SETTINGS=
where xvhdl >nul 2>&1
if %errorlevel%==0 goto have_vivado

for /d %%V in ("C:\Xilinx\Vivado\*") do set VIVADO_SETTINGS=%%V\settings64.bat
for /d %%V in ("D:\Xilinx\Vivado\*") do set VIVADO_SETTINGS=%%V\settings64.bat
for /d %%V in ("C:\Program Files\Xilinx\Vivado\*") do set VIVADO_SETTINGS=%%V\settings64.bat
for /d %%V in ("C:\AMDDesignTools\*\Vivado") do set VIVADO_SETTINGS=%%V\settings64.bat

if not defined VIVADO_SETTINGS (
  echo.
  echo   Could not find Vivado automatically.
  echo   Either run this from a shell that has already sourced settings64.bat,
  echo   or set VIVADO_SETTINGS below to its full path.
  echo.
  pause
  exit /b 1
)
call "%VIVADO_SETTINGS%"

:have_vivado
if not exist ".sim_work" mkdir ".sim_work"
if not "%~1"=="" ( set KEY=%~1& goto run )
"""


def write_runner(data):
    """Regenerate run_test.bat from the manifest.

    It used to be maintained by hand, which meant it silently missed all
    fifteen exercises added with modules 16-20. Generating it removes the
    third source of truth for what an exercise is.
    """
    keys = list(data)
    L = [RUNNER_HEADER, "", "echo.", "echo   Exercises:", "echo."]
    for i, k in enumerate(keys, 1):
        L.append("echo      %d^) %-36s %s" % (i, k, data[k]["top"]))
    L += ["echo.", 'set /p CHOICE="  Number (or blank to quit): "', ""]
    for i, k in enumerate(keys, 1):
        L.append('if "%%CHOICE%%"=="%d" set KEY=%s' % (i, k))
    L += ['if not defined KEY exit /b 0', "", ":run"]

    for k, e in data.items():
        files = " ".join('"%s"' % f.replace("/", "\\") for f in e["files"])
        L += [
            'if "%%KEY%%"=="%s" (' % k,
            # `call` is mandatory: xvhdl/xelab/xsim are .bat wrappers, and
            # without it control never returns to this script.
            "  call xvhdl --2008 %s" % files,
            "  call xelab --debug typical %s -s %s" % (e["top"], e["snapshot"]),
            "  call xsim %s -runall" % e["snapshot"],
            ")",
        ]
    L += ["", "echo.", "pause"]
    # Normalise the whole file to CRLF. RUNNER_HEADER is a triple-quoted
    # literal carrying bare \n, so joining with \r\n alone leaves it mixed —
    # and cmd.exe is unreliable with LF-only .bat files.
    text = "\r\n".join(L).replace("\r\n", "\n").replace("\n", "\r\n") + "\r\n"
    with open(os.path.join(ROOT, "run_test.bat"), "w", encoding="utf-8", newline="") as fh:
        fh.write(text)
    print("Wrote run_test.bat — %d exercises." % len(keys))


def main():
    if not os.path.exists(MANIFEST):
        print("ERROR: exercises.json is missing.")
        return 1
    data = json.load(open(MANIFEST, encoding="utf-8"))

    if "--write-runner" in sys.argv:
        write_runner(data)
        return 0

    print("Verifying exercises.json (%d exercises)\n" % len(data))

    # 1. files exist
    print("[1] referenced files exist")
    missing = [
        (k, f) for k, e in data.items() for f in e["files"]
        if not os.path.exists(os.path.join(ROOT, f))
    ]
    for k, f in missing:
        fail("%s -> %s" % (k, f))
    if not missing:
        ok("%d file references, all present" % sum(len(e["files"]) for e in data.values()))

    # 2/3. cross-reference against the content
    print("\n[2] every key used by content exists here")
    used = referenced_keys()
    unknown = sorted({k for k in used if k not in data})
    for k in unknown:
        fail("content references unknown exercise '%s'" % k)
    if not unknown:
        ok("%d references from content, all known" % len(used))

    print("\n[3] every exercise is referenced by some module")
    orphans = sorted(set(data) - set(used))
    if orphans:
        warn("not referenced by any module: %s" % ", ".join(orphans))
    else:
        ok("no orphaned entries")

    # 4. the top entity should be declared in one of the listed files
    print("\n[4] top-level entity is declared in the listed files")
    bad = 0
    for key, e in data.items():
        top = e["top"].lower()
        found = False
        for rel in e["files"]:
            p = os.path.join(ROOT, rel)
            if not os.path.exists(p):
                continue
            src = open(p, encoding="utf-8", errors="replace").read().lower()
            if re.search(r"\bentity\s+%s\b" % re.escape(top), src):
                found = True
                break
        if not found:
            fail("%s: no `entity %s` in %s" % (key, e["top"], ", ".join(e["files"])))
            bad += 1
    if not bad:
        ok("all %d top-level entities found in their own files" % len(data))

    # 5. the no-Node fallback runner
    print("\n[5] run_test.bat covers every exercise")
    bat = os.path.join(ROOT, "run_test.bat")
    if not os.path.exists(bat):
        warn("run_test.bat not found — skipping")
    else:
        text = open(bat, encoding="utf-8", errors="replace").read()
        absent = [k for k in data if k not in text]
        if absent:
            warn("run_test.bat doesn't mention: %s" % ", ".join(absent[:6])
                 + (" ..." if len(absent) > 6 else ""))
        else:
            ok("all %d exercises present" % len(data))

    # 6. testbench tallies that would under-report
    print("\n[6] testbench pass/fail tallies actually count")
    seen, broken = set(), 0
    for e in data.values():
        for rel in e["files"]:
            if rel in seen or not rel.endswith("_tb.vhd"):
                continue
            seen.add(rel)
            p = os.path.join(ROOT, rel)
            if not os.path.exists(p):
                continue
            for line in collapsing_tallies(p):
                fail("%s:%d — signal tally increment collapses; use a variable"
                     % (rel, line))
                broken += 1
    if not broken:
        ok("%d testbenches, no collapsing tallies" % len(seen))

    # 7. characters Vivado's analyser will not accept
    print("\n[7] every .vhd file is plain ASCII")
    vhd = []
    for root, _dirs, names in os.walk(os.path.join(ROOT, "modules")):
        for n in names:
            if n.endswith(".vhd"):
                vhd.append(os.path.join(root, n))
    common = os.path.join(ROOT, "common")
    if os.path.isdir(common):
        vhd += [os.path.join(common, n) for n in os.listdir(common) if n.endswith(".vhd")]

    dirty = 0
    for p in sorted(vhd):
        for n, bytes_ in non_ascii(p):
            fail("%s:%d contains %s — Vivado rejects these in string literals"
                 % (os.path.relpath(p, ROOT).replace("\\", "/"), n, bytes_))
            dirty += 1
    if not dirty:
        ok("%d files, all ASCII" % len(vhd))

    # 8. identifiers the analyser rejects
    print("\n[8] no illegal VHDL identifiers")
    illegal = 0
    for p in sorted(vhd):
        for n, word in illegal_identifiers(p):
            fail("%s:%d — '%s' is not a legal VHDL identifier (may not end "
                 "with '_' or contain '__')"
                 % (os.path.relpath(p, ROOT).replace("\\", "/"), n, word))
            illegal += 1
    if not illegal:
        ok("%d files, no trailing or doubled underscores" % len(vhd))

    # 9. testbenches that would run forever
    print("\n[9] every clocked testbench can stop")
    tbs = [p for p in vhd if p.endswith("_tb.vhd")]
    hangs = 0
    for p in sorted(tbs):
        if will_hang(p):
            fail("%s has a free-running clock and no std.env.stop — "
                 "`run all` will never return"
                 % os.path.relpath(p, ROOT).replace("\\", "/"))
            hangs += 1
    if not hangs:
        ok("%d testbenches, none will hang the simulator" % len(tbs))

    # 10. stimulus exercises must be tagged as such
    #
    # A generated stimulus testbench has no assertions on purpose, so it
    # produces no PASS lines and the sweep has nothing to count. Without
    # `"kind": "stimulus"` in the manifest the runner calls that "unknown"
    # and reports it as a failure — which is exactly what stim_m07 and
    # stim_m08 did on the first sweep that got far enough to reach them.
    # The tag is what tells the runner to ask "did it run" instead of
    # "did it pass", so a new stimulus exercise added without one would
    # quietly reintroduce the same false alarm.
    print("\n[10] generated stimulus exercises are tagged kind=stimulus")
    mistagged = 0
    for key, e in sorted(data.items()):
        generated = any("/generated/" in f for f in e["files"])
        tagged = e.get("kind") == "stimulus"
        if generated and not tagged:
            fail("%s drives a file in generated/ but has no "
                 '"kind": "stimulus" — the sweep will report it as a '
                 "failure" % key)
            mistagged += 1
        elif tagged and not generated:
            fail('%s is tagged "kind": "stimulus" but references no '
                 "generated/ file — real failures in it would be hidden"
                 % key)
            mistagged += 1
    if not mistagged:
        n_stim = sum(1 for e in data.values() if e.get("kind") == "stimulus")
        ok("%d stimulus exercise(s), all tagged; %d self-checking"
           % (n_stim, len(data) - n_stim))

    print("\n%s — %d failure(s), %d warning(s)."
          % ("PASS" if not failures else "FAIL", len(failures), len(warnings)))
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
