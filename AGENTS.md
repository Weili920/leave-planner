# AGENTS.md

Project notes for coding agents. The full notes (in Traditional Chinese) are in [CLAUDE.md](CLAUDE.md);
the shared rules for every project here are in the parent folder's `CLAUDE.md`, and the rules for
parallel Codex/Claude work in `../.automation/README.md`.

- A C++ Win32 + WebView2 app: `build.ps1` -> `out\leave-planner.exe`; `build.ps1 -Test` runs `tests/core_test.cpp`.
- `src/ui.html` is the whole window; its pure section is tested by `node tests/core.test.js`.
- `calendar.json` is Taiwan's office calendar, made by `tools/gen-calendar.mjs` from the DGPA's CSVs.
  `node tools/gen-calendar.mjs --write` copies it into `src/ui.html` (`BUILTIN_CALENDAR`); the tests
  fail if they differ. The app fetches `calendar.json` from this repo's main branch and uses it when
  newer, so a new year's calendar ships with a commit. Raise `schema` and `CAL_SCHEMA` together only
  for an incompatible format.
- Days are counted from 1970-01-01 (`dayNum` / `fromDayNum`), never through local-time `Date`s.
- Every word is in `WORDS.en` and `WORDS['zh-TW']` (page) and `kEnglish` / `kChinese` (main.cpp).
- UI language: English and Traditional Chinese, following Windows, switchable.
- Real-exe tests: `--data <folder>` (Copy writes `copied.txt`), `--cal-url <url>` for a local
  calendar server, remote debugging, started minimized without activation (see CLAUDE.md).
