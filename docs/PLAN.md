# leave-planner — plan

Leave Planner (請假攻略) is a small Windows app for Taiwan's office calendar: given the days of
leave you can take, it finds the longest breaks and every way to join leave to the national
holidays, shows the year as a calendar, and keeps your own plan. The calendar is built in and
updates itself from this repo's `calendar.json`.

## v0.1 (2026-12-17)

### Window
- Opens centered at 1120×760 CSS px the first time, then where it was last closed (maximized
  too). Minimum 900×560. Starting it again shows the running copy's window.
- Browser behavior is off: no browser shortcut keys (F5, Ctrl+R/P/F/G/U) or zoom, no DevTools,
  dropped files are ignored, links never navigate the window, only text fields get a context
  menu.
- The top bar: the year (the years the calendar has), the first day of the week (Sunday or
  Monday) and the language.

### Days of leave
- "I can take N days of leave": − and + or typing, 0 to 60 (default 7). Every list and the plan's
  tally follow it at once.
- "Include days already past": off by default, so leave is only offered from today on (a year
  that is over shows a note instead of picks). On: the whole year counts, for looking back.
- Leave is only taken on workdays of the year shown; a break may still run into the next or the
  previous year (up to 45 days either side), e.g. a New Year break from 12/24 to 1/2.

### Best picks: the longest break
- The three longest breaks with at most N days of leave on consecutive workdays, none
  overlapping another: longest first, then less leave, then earlier. The first is highlighted.
- With 0 days of leave it lists the year's longest runs of days off.
- Each row: "Take 7, get 18 days off", the ratio (days off per day of leave, ×2.6), the holidays
  in it (春節; a break with only 補假 and weekends says "Weekend"), the dates, and the days of
  leave as ranges (1/28 – 1/29, 2/1 – 2/3, 2/11 – 2/12).

### Best picks: leave that joins holidays
- Every break that starts and ends with a run of days off, takes all the workdays between as
  leave (1 to N days) and has a holiday in it. A run at either end must be at least half as long
  as the workdays that reach it, so a plain weekend a whole week away isn't offered.
- Sorted by best value (days off per day of leave), date or longest (a switch, kept).
- With 0 days of leave the list asks for a number instead.

### Rows
- Pointing at a row previews it on the calendar (green: the days of leave filled, the break
  outlined); clicking it scrolls to its month.
- Add puts the row's days of leave in the plan; when they are all in already the button is
  Remove. A row that needs more than the leave left says so ("More than the 4 days you have
  left") but can still be added.
- A label cut short by the width shows in full on hover.

### My plan
- The tab shows a badge with the days of leave planned in the year (red when over N).
- "Planned 3 of 7 days · 4 days left" (or "… 2 days too many", in red), then one row per break
  the plan makes: every run of days off and leave with leave of the year in it.
- Click a workday on the calendar to take it as leave, or a day of leave to cancel it.
- Copy: the plan as text, e.g.
  `Leave plan for 2027 (3 of 7 days)` / `• Lunar New Year: 3 days of leave (Mon Feb 1 – Wed Feb 3); off Sat Jan 30 – Wed Feb 10, 12 days`.
- Clear 2027: removes the year's leave after a second click within 3 seconds.
- The plan is kept for every year at once (`plan` in settings.txt); a day that a newer calendar
  turns into a holiday stops counting as leave.

### Calendar
- Twelve months of the year in a grid that fits the window's width. Holidays (red fill, bold),
  weekends (light red), make-up workdays (orange outline), my leave (blue fill), the rest of my
  breaks (blue underline), today (outline), days already past (dimmed).
- Hovering a day: its date and what it is (`2/16（一）・農曆除夕`, `click to take leave`, …); a year
  the calendar doesn't have shows "no office calendar for this year", and only weekends are off.
- Above it: the year's days off and how many of them are weekdays ("2027: 121 days off, 17 of
  them holidays on weekdays") and the legend.
- The year shown first: this year, or next year once fewer than 10 workdays of this one are left;
  a year chosen earlier is kept while it isn't past.
- After midnight the page moves "today" on its own (checked every 30 seconds).

### The calendar data
- `calendar.json` in the repo: `schema` (1), `updated` (YYYY-MM-DD), `source`, `names`
  (key → [Chinese, English, group]) and `years` ("2027" → `off` and `work`, "MM-DD" → name key).
  Only days that differ from "Saturday and Sunday off" are listed: named holidays, 補假, 調整放假
  (`off`) and 補行上班 (`work`).
- A break is labelled by the groups of its days: 小年夜 and 除夕 are 春節, 兒童節 and 清明節 together
  are 兒童節及清明節; 補假, 調整放假 and 補行上班 label nothing.
- `tools/gen-calendar.mjs <csv>...` reads the DGPA's CSVs (data.gov.tw dataset 14718; UTF-8 or
  Big5) into calendar.json; a 備註 it doesn't know stops it. `--write` copies calendar.json into
  `src/ui.html` (`BUILTIN_CALENDAR`); the tests fail if the two differ.
- At start the page takes the newest of the built-in calendar and the copy saved last time, then
  fetches `https://raw.githubusercontent.com/Weili920/leave-planner/main/calendar.json`. A newer
  one (later `updated`, or the same day with more years) is used at once and saved. A calendar
  with a higher `schema` is never used ("a newer version of the app is needed").
- The footer: the version, the calendar's date and the update status (checking, up to date, just
  updated, couldn't check), and a note that employers may set days off in lieu differently.

### Language
- Same as Windows (the first of the preferred languages: Traditional Chinese for
  zh-Hant/TW/HK/MO, else English), English or 繁體中文, chosen at the top right.

### Files
- `%LOCALAPPDATA%\LeavePlanner`: `settings.txt` (`lang`, `week` 0/1, `budget` 0–60, `year` (0:
  from today), `sort` ratio/date/length, `past` 0/1, `tab` picks/mine, `plan` YYYYMMDD,…),
  `calendar.json` (the latest one fetched), `window.bin` (the window's place) and WebView2's
  cache. Nothing is written next to the exe.
- `--data <folder>` (for tests): everything goes there instead, Copy writes `copied.txt` rather
  than the clipboard, and it runs alongside a normal copy. With it, `--cal-url <url>` fetches the
  calendar from there instead of GitHub.

### Page ↔ app messages
- Page to app (strings): `ready`, `lang:<auto|en|zh-TW>`,
  `set:<week|budget|year|sort|past|tab|plan>=<value>`, `cal:<calendar.json text>` (a newer
  calendar the page fetched and checked), `copy:<text>`, `quit`.
- App to page (JSON, field `t`): `boot` (`ui` the language in use, `version`, `settings`
  {lang, week, budget, year, sort, past, tab, plan}, `cal` the saved calendar.json text or "",
  `calUrl` from `--cal-url` or "", `test` true under `--data`), `toast` (`key`: `copyFail`).
