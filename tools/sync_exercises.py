#!/usr/bin/env python3
"""
sync_exercises.py — regenerate exercises.json from app.js's RUN_COMMANDS.

WHY THIS EXISTS
---------------
Two things need to know the file list for each exercise:

  1. app.js  — so the "COPY RUN COMMANDS" buttons work even when the app is
               opened straight off disk via file:// (no fetch available there,
               so the data has to be inline in the JS).
  2. waveform_server.py — so the local helper knows what it's allowed to run.

Rather than maintain that list twice in two languages and let them quietly
drift apart, app.js stays the single source of truth and this script projects
it into exercises.json. `node tools/lint_content.js` re-checks that the two
still agree, so a forgotten sync shows up as a lint failure rather than a
confusing "unknown exercise" error at run time.

Usage:
    python tools/sync_exercises.py           # rewrite exercises.json
    python tools/sync_exercises.py --check   # exit 1 if out of sync (no write)
"""

import collections
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP_JS = os.path.join(ROOT, "app.js")
OUT = os.path.join(ROOT, "exercises.json")


def extract_run_commands(src: str) -> dict:
    """Pull the RUN_COMMANDS object literal out of app.js and parse it as JSON."""
    start = src.index("const RUN_COMMANDS = {")
    i = src.index("{", start)
    depth = 0
    end = None
    for j in range(i, len(src)):
        if src[j] == "{":
            depth += 1
        elif src[j] == "}":
            depth -= 1
            if depth == 0:
                end = j + 1
                break
    if end is None:
        raise SystemExit("ERROR: could not find the end of the RUN_COMMANDS object in app.js")

    block = src[i:end]
    block = re.sub(r"//.*", "", block)                                  # strip line comments
    block = re.sub(r"([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:", r'\1"\2":', block)  # quote keys
    block = block.replace("\\\\", "/")                                  # windows sep -> posix
    block = re.sub(r",(\s*[}\]])", r"\1", block)                        # trailing commas
    return json.loads(block)


def module_of(entry: dict) -> str:
    m = re.match(r"modules/(\d\d)-", entry["files"][0])
    return m.group(1) if m else "??"


def label_of(key: str) -> str:
    if key.startswith("coursework_m"):
        return "Module %d coursework" % int(key[-2:])
    return key.replace("_", " ")


def build() -> "collections.OrderedDict":
    src = open(APP_JS, encoding="utf-8").read()
    raw = extract_run_commands(src)

    items = sorted(
        raw.items(),
        key=lambda kv: (module_of(kv[1]), 1 if kv[0].startswith("coursework") else 0, kv[0]),
    )
    out = collections.OrderedDict()
    for key, val in items:
        out[key] = collections.OrderedDict(
            module=module_of(val),
            label=label_of(key),
            files=val["files"],
            top=val["top"],
            snapshot=val["snapshot"],
        )
    return out


def verify_files_exist(data: dict) -> list:
    missing = []
    for key, entry in data.items():
        for rel in entry["files"]:
            if not os.path.exists(os.path.join(ROOT, rel)):
                missing.append((key, rel))
    return missing


def main() -> int:
    check_only = "--check" in sys.argv
    data = build()

    missing = verify_files_exist(data)
    if missing:
        print("ERROR: exercises reference files that don't exist on disk:")
        for key, rel in missing:
            print("  %s -> %s" % (key, rel))
        return 1

    text = json.dumps(data, indent=2) + "\n"

    if check_only:
        if not os.path.exists(OUT):
            print("FAIL: exercises.json is missing. Run: python tools/sync_exercises.py")
            return 1
        current = open(OUT, encoding="utf-8").read()
        if current != text:
            print("FAIL: exercises.json is out of sync with app.js's RUN_COMMANDS.")
            print("      Run: python tools/sync_exercises.py")
            return 1
        print("ok: exercises.json matches app.js (%d exercises, %d files, all present)"
              % (len(data), sum(len(e["files"]) for e in data.values())))
        return 0

    with open(OUT, "w", encoding="utf-8") as fh:
        fh.write(text)
    print("Wrote %s — %d exercises, %d file references, all verified present."
          % (os.path.relpath(OUT, ROOT), len(data), sum(len(e["files"]) for e in data.values())))
    return 0


if __name__ == "__main__":
    sys.exit(main())
