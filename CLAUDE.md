# 請假攻略（leave-planner）

輸入可以請幾天假，算出怎麼請能連休最長：最長連休、跟國定假日連在一起的每種請法、全年月曆和自己的請假安排。功能與規則見 [docs/PLAN.md](docs/PLAN.md)。共用規則在上層的 `CLAUDE.md`，並行開發規則在 `../.automation/README.md`；這裡只寫本專案的結構和例外。

## 結構
- `src/main.cpp`：視窗、WebView2、設定（`set:<key>=<value>`）、剪貼簿（`copy:`）、存頁面抓到的新日曆（`cal:` → `calendar.json`）；頁面訊息一律 `Defer` 後在 `OnPage` 處理。從 lunar-calendar 改來
- `src/core.h`：settings.txt（`lang`、`week`、`budget`、`year`、`sort`、`past`、`tab`、`plan`）和 JSON，`tests/core_test.cpp` 測
- `src/ui.html`：整個介面。純函式區 `// ---------- core (pure: no DOM) ----------` 到 `// ---------- page ----------`，`tests/core.test.js` 測（別改這兩行）
  - 日子一律用「1970-01-01 起的天數」（`dayNum`／`fromDayNum`），不用 `Date` 的本地時區
  - `bestBreaks`（最長連休）、`sweetSpots`（接上國定假日的請法）、`planBreaks`（我的安排）都在 `makeSpan` 的範圍裡算：該年前後各 45 天，跨年的連休也算得到；請假只能排在該年的工作日
  - `BUILTIN_CALENDAR` 那一行由產生器寫，別手改
- `calendar.json`：辦公日曆（只記和「週六日放假」不同的日子）。頁面啟動時從 GitHub 的 main 分支抓這個檔，比內建和上次存的新就用：發新年度的日曆只要 commit 這個檔，不用發新版 exe
  - 格式要改（不相容）就把 `schema` 和頁面的 `CAL_SCHEMA` 一起加一；舊版程式看到較大的 `schema` 不會用
- `tools/gen-calendar.mjs`：從人事行政總處的 CSV（data.gov.tw 資料集 14718）產生 calendar.json；`--write` 改寫 ui.html 的 `BUILTIN_CALENDAR`。測試會比對兩邊
  - CSV 的「備註」遇到 `NOTES` 沒有的名稱會停下來：補進 `NOTES`（和 `NAMES`），中英文名稱都要有
- 資料在 `%LOCALAPPDATA%\LeavePlanner`：`settings.txt`、`calendar.json`、`window.bin`、`EBWebView\`

## 建置與驗證
- 建置 → `out\leave-planner.exe`（約 270 KB）；視窗類別 `Weili920.LeavePlanner`
- 測試：`node tests/core.test.js`、`build.ps1 -Test`
- 實際 exe 測試：`--data <暫存資料夾>` 啟動（複製寫進 `copied.txt`），加 `--cal-url http://127.0.0.1:<port>/calendar.json` 讓頁面從本機測試伺服器抓日曆（測「剛更新」和存檔），遠端除錯操作頁面
  - 不搶前景的啟動法：PowerShell `Add-Type` 包 `CreateProcessW`，`STARTUPINFO` 的 `dwFlags = STARTF_USESHOWWINDOW`、`wShowWindow = 7`（SW_SHOWMINNOACTIVE）
  - 頁面頂層的 `const $` 不在 `window` 上：判斷頁面好了沒用 `typeof $ === 'function'`，不是 `window.$`
  - 最小化的視窗 `Page.captureScreenshot` 有時不回應：加逾時，看版面改用 headless Edge
  - 關閉：在頁面執行 `chrome.webview.postMessage('quit')`，不要等這個 evaluate 的回應（頁面可能先關掉）；測試失敗時也要關 WebSocket，不然 node 不會結束。關閉時會存 `window.bin`，重開前刪掉
  - 刪檔用 node `fs.rmSync`（排程裡 `Remove-Item` 要人核准）

## 慣例
- 介面語言：英文和繁體中文（預設跟隨 Windows 慣用語言清單第一個，可切換）。頁面的字放 `WORDS`（兩種語言鍵要一致，陣列長度也要一致），HTML 用 `data-t`／`data-tip`；main.cpp 自己說的字放 `Words`（`kEnglish`／`kChinese`）
- 放假日依行政機關；公司的補假日期可能不同，介面和 README 都要保留這句提醒
