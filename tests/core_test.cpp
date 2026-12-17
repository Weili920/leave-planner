// Tests of src/core.h. Run from the repo root: powershell -ExecutionPolicy Bypass -File build.ps1 -Test
#include <cstdio>

#include "core.h"

static int g_fail = 0, g_pass = 0;

#define CHECK(...)                                                      \
  do {                                                                  \
    if (__VA_ARGS__) {                                                  \
      g_pass++;                                                         \
    } else {                                                            \
      g_fail++;                                                         \
      std::printf("FAIL %s:%d  %s\n", __FILE__, __LINE__, #__VA_ARGS__); \
    }                                                                   \
  } while (0)

using namespace core;

static std::string J(std::string_view s) {
  std::string o;
  Json(o, s);
  return o;
}

int main() {
  CHECK(J("a\"b\\c\n\x01") == "\"a\\\"b\\\\c\\n\\u0001\"");
  CHECK(J("請假") == "\"請假\"");
  CHECK(J("{\"schema\":1}") == "\"{\\\"schema\\\":1}\"");
  CHECK(Trim("  x \r\n") == "x");
  CHECK(Lines("a\nb").size() == 2 && Lines("").empty());

  CHECK(ParseInt("0", 0, 60) == 0 && ParseInt("60", 0, 60) == 60 && ParseInt("007", 0, 60) == 7);
  CHECK(ParseInt("61", 0, 60) == -1 && ParseInt("-1", 0, 60) == -1 && ParseInt("", 0, 60) == -1);
  CHECK(ParseInt("1e2", 0, 999) == -1 && ParseInt("1234567", 0, 9999999) == -1);

  CHECK(IsPlan("") && IsPlan("20270201") && IsPlan("20270201,20270202"));
  CHECK(!IsPlan(",") && !IsPlan("20270201,") && !IsPlan("2027021") && !IsPlan("202702011") && !IsPlan("2027-02-01"));
  CHECK(!IsPlan("20270201, 20270202") && !IsPlan(std::string(kMaxPlan + 1, '1')));

  const Settings d = LoadSettings("");
  CHECK(d.lang == "auto" && d.week == 0 && d.budget == 7 && d.year == 0 && d.sort == "ratio" && d.past == 0 && d.tab == "picks" && d.plan.empty());
  CHECK(LoadSettings("lang=zh-TW\r\n").lang == "zh-TW");
  CHECK(LoadSettings("lang=fr").lang == "auto");
  CHECK(LoadSettings("junk\nother=1\nlang = en").lang == "en");
  CHECK(LoadSettings("budget=14\r\nyear=2027\r\n").budget == 14 && LoadSettings("year=2027").year == 2027);
  CHECK(LoadSettings("budget=61").budget == 7 && LoadSettings("budget=x").budget == 7 && LoadSettings("budget=-2").budget == 7);
  CHECK(LoadSettings("year=0").year == 0 && LoadSettings("year=1899").year == 0 && LoadSettings("year=20270").year == 0);
  CHECK(LoadSettings("sort=date").sort == "date" && LoadSettings("sort=length").sort == "length" && LoadSettings("sort=x").sort == "ratio");
  CHECK(LoadSettings("past=1").past == 1 && LoadSettings("past=2").past == 0 && LoadSettings("week=1").week == 1);
  CHECK(LoadSettings("tab=mine").tab == "mine" && LoadSettings("tab=x").tab == "picks");
  CHECK(LoadSettings("plan=20270201,20270202\r\n").plan == "20270201,20270202" && LoadSettings("plan=junk").plan.empty());

  Settings s;
  s.lang = "en";
  s.week = 1;
  s.budget = 0;
  s.year = 2027;
  s.sort = "length";
  s.past = 1;
  s.tab = "mine";
  s.plan = "20270201,20270203";
  const Settings r = LoadSettings(SaveSettings(s));
  CHECK(r.lang == "en" && r.week == 1 && r.budget == 0 && r.year == 2027 && r.sort == "length" && r.past == 1 && r.tab == "mine" &&
        r.plan == "20270201,20270203");
  CHECK(SettingsJson(s) ==
        "{\"lang\":\"en\",\"week\":1,\"budget\":0,\"year\":2027,\"sort\":\"length\",\"past\":1,\"tab\":\"mine\",\"plan\":\"20270201,20270203\"}");
  CHECK(LoadSettings(SaveSettings(Settings{})).plan.empty());
  CHECK(!SetValue(s, "budget", "100") && s.budget == 0);
  CHECK(!SetValue(s, "plan", "x") && s.plan == "20270201,20270203");
  CHECK(SetValue(s, "plan", "") && s.plan.empty());
  CHECK(!SetValue(s, "colour", "red"));
  CHECK(SetValue(s, " budget ", " 30 ") && s.budget == 30);

  CHECK(LooksLikeCalendar("{\"schema\":1}") && LooksLikeCalendar(" {}\r\n"));
  CHECK(!LooksLikeCalendar("") && !LooksLikeCalendar("[]") && !LooksLikeCalendar("{") && !LooksLikeCalendar("null"));
  CHECK(!LooksLikeCalendar("{" + std::string(kMaxCalendar, ' ') + "}"));

  std::printf("%d passed, %d failed\n", g_pass, g_fail);
  return g_fail ? 1 : 0;
}
