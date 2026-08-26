#!/usr/bin/env python3
"""Renumber every module so the taught order is 1..33.

WHY THIS IS A SCRIPT AND NOT A SERIES OF EDITS
----------------------------------------------
Every module moves, so renames collide: m01 -> m03 while m26 -> m01.
Anything done in the obvious order overwrites something. Filesystem
moves therefore go via a temporary name, and every text rewrite happens
in ONE regex pass per file with a mapping function, so a token can never
be rewritten twice -- "Module 7" -> "Module 11" -> "Module 22" is the
failure mode that would quietly corrupt 520 cross-references.

Two things this got wrong on the first attempt, both worth keeping:

  * Dispatch used m.lastgroup, which is the last NAMED GROUP IN THE
    MATCH ("headsub", "keynum"), never the branch label being tested.
    Only one branch's names coincided, so a dry run rewrote exactly one
    line per file and looked almost plausible.

  * progress.json is gitignored, so `git checkout` cannot undo a rewrite
    of it. Interrupt the script and re-run, and the tracked files start
    from clean while progress.json gets mapped a second time. User data
    is excluded here and migrated separately, once.

Run with --apply to write. Without it, reports and changes nothing.
"""
import json, os, re, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APPLY = "--apply" in sys.argv

def load_order():
    """old-id -> new-id, from the order the sidebar draws."""
    src = open(os.path.join(ROOT, "src/content/index.ts"), encoding="utf-8").read()
    groups = re.search(r"const GROUP_ORDER[^=]*=\s*\[(.*?)\];", src, re.S).group(1)
    order = [g.strip().strip('",') for g in re.findall(r'"([^"]+)"', groups)]
    mods = []
    for f in sorted(os.listdir(os.path.join(ROOT, "src/content"))):
        m = re.fullmatch(r"(m\d\d)\.ts", f)
        if not m:
            continue
        s = open(os.path.join(ROOT, "src/content", f), encoding="utf-8").read()
        g = re.search(r'group:\s*"([^"]+)"', s)
        mods.append((m.group(1), g.group(1) if g else "?"))
    seq = []
    for g in order:
        seq += [mid for mid, mg in mods if mg == g]
    return {old: "m%02d" % (i + 1) for i, old in enumerate(seq)}

MAP = load_order()
NUM = {int(o[1:]): int(n[1:]) for o, n in MAP.items()}
SLUG = {}
for d in os.listdir(os.path.join(ROOT, "modules")):
    m = re.fullmatch(r"(\d\d)-(.+)", d)
    if m:
        SLUG[int(m.group(1))] = m.group(2)

PATTERN = re.compile(
    r'"(?P<quoted_id>m\d\d)"'
    r'|\b(?P<keypfx>coursework2|coursework|stim)_m(?P<keynum>\d\d)\b'
    r'|modules/(?P<pathnum>\d\d)-'
    r'|\bModule (?P<modnum>\d{1,2})\b'
    r'|\bsection (?P<secnum>\d{1,2})\.(?P<secsub>\d+)'
    r'|\bM(?P<tagnum>\d\d)\b'
    r'|(?<=text: ")(?P<headnum>\d{1,2})\.(?P<headsub>\d+)'
    r'|index: (?P<idxnum>\d{1,2})\b'
)

def rewrite(text):
    def sub(m):
        g = m.groupdict()
        if g.get("quoted_id"):
            return '"%s"' % MAP.get(g["quoted_id"], g["quoted_id"])
        if g.get("keynum"):
            old = "m%02d" % int(g["keynum"])
            return "%s_%s" % (g["keypfx"], MAP.get(old, old))
        if g.get("pathnum"):
            n = int(g["pathnum"]); return "modules/%02d-" % NUM.get(n, n)
        if g.get("modnum"):
            n = int(g["modnum"]); return "Module %d" % NUM.get(n, n)
        if g.get("secnum"):
            n = int(g["secnum"])
            return "section %d.%s" % (NUM.get(n, n), g["secsub"])
        if g.get("tagnum"):
            n = int(g["tagnum"]); return "M%02d" % NUM.get(n, n)
        if g.get("headnum"):
            n = int(g["headnum"])
            return "%d.%s" % (NUM.get(n, n), g["headsub"])
        if g.get("idxnum"):
            n = int(g["idxnum"]); return "index: %d" % NUM.get(n, n)
        return m.group(0)
    return PATTERN.sub(sub, text)

SKIP = {"package-lock.json", "renumber.py", "progress.json", "run_log.jsonl"}
TEXT_FILES = []
for base, _d, files in os.walk(ROOT):
    if any(p in base for p in (".git", "node_modules", ".sim_work", "dist")):
        continue
    for f in files:
        if f.endswith((".ts", ".tsx", ".vhd", ".md", ".js", ".mjs", ".py", ".json", ".bat")) \
           and f not in SKIP:
            TEXT_FILES.append(os.path.join(base, f))

changed = 0
for p in sorted(TEXT_FILES):
    try:
        s = open(p, encoding="utf-8").read()
    except (OSError, UnicodeDecodeError):
        continue
    out = rewrite(s)
    if out != s:
        changed += 1
        if APPLY:
            open(p, "w", encoding="utf-8", newline="\n").write(out)
print("text files %s: %d" % ("rewritten" if APPLY else "that would change", changed))

def two_phase(pairs, label):
    if not APPLY:
        print("%s: %d rename(s)" % (label, len(pairs))); return
    for src, tmp, _dst in pairs:
        if os.path.exists(src):
            shutil.move(src, tmp)
    for _src, tmp, dst in pairs:
        if os.path.exists(tmp):
            shutil.move(tmp, dst)
    print("%s: %d renamed" % (label, len(pairs)))

cdir = os.path.join(ROOT, "src/content")
two_phase([(os.path.join(cdir, "%s.ts" % o), os.path.join(cdir, "__tmp_%s.ts" % o),
            os.path.join(cdir, "%s.ts" % n)) for o, n in MAP.items()], "content files")
mdir = os.path.join(ROOT, "modules")
two_phase([(os.path.join(mdir, "%02d-%s" % (o, SLUG[o])), os.path.join(mdir, "__tmp_%02d" % o),
            os.path.join(mdir, "%02d-%s" % (NUM[o], SLUG[o]))) for o in sorted(SLUG)],
          "module folders")

if APPLY:
    prog = os.path.join(ROOT, "progress.json")
    if os.path.exists(prog):
        s = open(prog, encoding="utf-8").read()
        out = re.sub(r'"(m\d\d)"', lambda m: '"%s"' % MAP.get(m.group(1), m.group(1)), s)
        open(prog, "w", encoding="utf-8", newline="\n").write(out)
        print("progress.json: migrated")
    print("\nDone. Verify before trusting: npm run check")
else:
    print("\nDry run. Nothing written. Re-run with --apply.")
