# Next steps — Waveform

*Written 15 Nov 2026, after a full validation pass. Supersedes the
August `ROADMAP_TO_COMPLETE.md`, most of which is now done.*

## Where it stands

33 modules, 58 visuals, 241 quiz questions, 147 glossary terms, 57
syntax entries. Everything below was run on real tools this session:

| check | result |
|---|---|
| Vivado 2025.2 — examples and worked exercises | 45 / 45 |
| Vivado 2025.2 — reference solutions | 37 / 37 |
| GHDL 6.0.0 — examples and worked exercises | 45 / 45 |
| GHDL 6.0.0 — reference solutions | 37 / 37 |
| Automated suites (`npm run check`) | all 18 green **on a clean checkout** (see below) |
| `tools/test_server.py` | all green, with or without `dist/` |
| Visual claims, default and driven | 110 assertions across 28 diagrams |
| Every module × tab in a real browser (132 pages) | no render errors, no overflow (author's run; no script in the repo) |
| Release zip, unpacked into an empty folder | serves, runs GHDL, refuses cross-site requests (re-checked 15 Nov) |

**Correction, 15 Nov (independent review, `REVIEW_CLAUDE_CODE.md`).** The
"all green" above was true only on this machine. On a clean checkout
`npm run check` and `test_server.py` both failed: the syntax card's
"first seen in" had been computed from an uncommitted coursework answer,
and the server test expected a `dist/` that git never has. Both are fixed,
and `npm run check` now runs every suite and reports every failure instead
of stopping at the first. The same review found, and this commit fixes: a
cross-site write hole in the helper, the release bundle leaking local
coursework edits, two quiz-progress bugs, and a flat pass mark. Details
are in the review's Resolution section.

## Do you need GitHub? Yes — as a backup first, everything else second

The decisive fact: **174 commits exist in exactly one place, and that
place is a OneDrive folder.** There is no remote. OneDrive and `.git`
are a known bad pairing — it syncs pack files mid-write and can leave a
repository that will not open. Three months of work has one copy.

1. **Move the repo out of OneDrive** — `C:\dev\vhdl-dsp-academy` or
   similar. This also ends the `node_modules` sync, which is worse than
   the simulator scratch that prompted the `work_dir` setting.
2. **Create a private GitHub repository and push.** Private repos are
   free. Three commands once it exists:
   ```
   git remote add origin https://github.com/<you>/vhdl-dsp-academy.git
   git branch -M main
   git push -u origin main
   ```
3. **Decide a licence before making it public.** There is no LICENSE
   file. Private needs none; public needs one, and the choice (MIT for
   the code, something like CC BY-NC for the course text, or all rights
   reserved) is yours.

What GitHub then gives you beyond backup, in order of value:

- **CI on a real simulator — done, 15 Nov.** `.github/workflows/ci.yml`
  runs on every push and pull request: `npm run check` and the helper
  tests (with and without `dist/`) on Linux, and the full GHDL sweep —
  45 examples, 37 reference solutions — on Linux (Ubuntu's GHDL 4.1) and
  on Windows through the `.bat` path with MSYS2's UCRT64 mcode GHDL 6.0,
  the same build used locally. Its first run was read step by step, not
  taken on the green tick: every suite and every sweep ran and passed.
  Vivado cannot run on a hosted runner, so it stays a local check.
- **Releases.** `npm run release` produces the zip; a GitHub release is
  somewhere to put it with a version number on it.
- **Issues**, for things you notice while studying. `UNTESTED.md` stays
  as the considered backlog; issues are for "the M12 diagram looked
  wrong at 2am".

You do not need: project boards, wikis, or branch protection. One
person, one branch.

## Packaging — where it is and what is left

**Done:** a release is a zip under 1 MB that needs Python 3 and a
simulator. No Node. `npm run release`.

**Next, and it is a prerequisite for the rest:** *your work and the
course are the same files.* You edit `coursework_skeleton.vhd` in place,
inside the repo. Consequences:

- the working tree is permanently dirty (five files today);
- anyone who receives an update would have it collide with their
  answers;
- the app cannot be installed anywhere read-only.

The fix is an overlay: learner edits are written to a per-user folder
(`%LOCALAPPDATA%\waveform\work\...`), and the helper resolves an
exercise's files there first, falling back to the pristine copy. SAVE,
REVERT, RUN and the editor's read path all go through the helper
already, so this is contained — perhaps a day, with a migration that
moves your five in-progress files across.

**Then, only if someone asks:**

- *Bundle Python.* The embeddable Windows build is about 10 MB and may
  be redistributed. With it, the only prerequisite left is a simulator.
- *Bundle GHDL.* Supported already (`vendor/ghdl/`), but GPL-2.0 means
  shipping its source or a written offer. See README §3.6.
- *A native window (Tauri).* Buys a taskbar icon and no visible console.
  It does not remove any prerequisite, so it is last.

## Still unverified

- **Whether each quiz answer is right.** Shape is machine-checked (no
  length or position tells). Truth needs reading — fold it into study.
  M05, M09 and M12 have been read and every question there now has an
  explanation; the other 210 questions have none yet. Correcting a key
  is now safe: scores are recomputed from the answers, not stored.
- **Vivado after the helper changes.** GHDL was re-run (45/45, 37/37);
  Vivado was not available to the reviewer. A Vivado GUI run now uses its
  own `gui_<snapshot>` folder in the work dir — worth one RUN + GUI press.
- **Your quiz scores for M01–M06 are cleared**, and the module counter
  reads 0 / 33 until they are retaken. The stored answers were option
  numbers, and the options were reordered in August; 31 of 36 had
  silently become wrong. See the commit for the detail.
- **The market review's competitor table** is three months old and its
  "no direct competitor" conclusion rests on it.

## If you only do one thing

Move the repo out of OneDrive and push it to a private GitHub
repository. Everything else here is improvement; that one is insurance.
