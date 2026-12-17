# leave-planner

A small Windows app for Taiwan's office calendar: say how many days of leave you can take, and it
finds the longest breaks you can make by joining them to the national holidays and weekends. The
interface is in English or Traditional Chinese (請假攻略), following Windows.

- **One exe, nothing installed.** About 270 KB, using the WebView2 that ships with Windows 11. The
  office calendar is built in, so it works offline.
- **The longest break.** With N days of leave, the three longest breaks of the year, with the
  exact days to take.
- **Every way to join a holiday.** Each run of days off around a holiday, how much leave it takes
  and how many days off you get (Take 2, get 11 days off ×5.5), sorted by value, date or length.
- **A year at a glance.** Twelve months with holidays, weekends, make-up workdays, your leave and
  your breaks in their own colors; point at a pick to see it on the calendar.
- **Your plan.** Click workdays to take them as leave, or add a pick; it counts what you have left
  and copies the plan as text.
- **The official calendar.** 2025 to 2027 from the Directorate-General of Personnel
  Administration's office calendars (行政機關辦公日曆表). A newer year is picked up from this
  repo's `calendar.json` when the app is online; the exe doesn't need an update.

## Use

1. Download `leave-planner.exe` from [Releases](../../releases) and run it.
2. Set the days of leave you can take at the top left, and the year at the top right.
3. **Best picks** shows the longest breaks and every way to join a holiday; point at one to see it
   on the calendar, and click **Add** to put it in your plan.
4. **My plan** lists your breaks and how much leave is left. Click a workday on the calendar to
   take it as leave, or a day of leave to cancel it. **Copy** puts the plan on the clipboard.

Days off are those of government offices. An employer may give days off in lieu (補假) on other
dates, so check yours.

Windows SmartScreen may warn about an unknown publisher the first time, because the exe isn't
signed. Click "More info", then "Run anyway".

Settings, your plan and the latest calendar are kept in `%LOCALAPPDATA%\LeavePlanner`. To
uninstall, delete the exe and that folder.

**Requirements:** Windows 10 or 11 (x64) with the
[Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/).
Windows 11 already has it.

## How it works

`calendar.json` holds the days that differ from "Saturday and Sunday off": holidays, days off in
lieu and make-up workdays, by year. It is made by `tools/gen-calendar.mjs` from the CSV files
the DGPA publishes on [data.gov.tw](https://data.gov.tw/dataset/14718), and a copy is built into
the page. When the app starts it fetches the file from this repo and uses it if it is newer, so a
new year's calendar only needs a commit here. See [docs/PLAN.md](docs/PLAN.md) for the details.

## Build

You need Visual Studio 2022 or later, or just the Build Tools, with the
**Desktop development with C++** workload. Then run:

```powershell
powershell -ExecutionPolicy Bypass -File build.ps1        # out\leave-planner.exe
powershell -ExecutionPolicy Bypass -File build.ps1 -Test  # tests of src\core.h
node tests/core.test.js                                   # tests of the page's logic
```

The script downloads the WebView2 SDK from nuget.org into `third_party\` the first time. The icon
is drawn by `tools\make-icon.ps1`.

To add a year: download its CSV from data.gov.tw, then

```powershell
node tools/gen-calendar.mjs <file.csv>   # adds the year to calendar.json
node tools/gen-calendar.mjs --write      # copies calendar.json into src\ui.html
```

## Disclaimer

This is an unofficial tool, not made or endorsed by the Directorate-General of Personnel
Administration. The calendar data is the DGPA's office calendar from data.gov.tw, used under the
[Open Government Data License, version 1.0](https://data.gov.tw/license). Check your employer's
own calendar before you book anything.
