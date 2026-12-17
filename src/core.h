// Leave Planner's logic that needs no Windows: settings.txt and the JSON the page gets.
// tests/core_test.cpp checks it; keep anything testable here, away from main.cpp.
#pragma once
#include <cstdint>
#include <string>
#include <string_view>
#include <vector>

namespace core {

inline bool IsWs(char c) { return c == ' ' || c == '\t' || c == '\n' || c == '\r'; }
inline bool IsDigit(char c) { return c >= '0' && c <= '9'; }

inline std::string_view Trim(std::string_view s) {
  while (!s.empty() && IsWs(s.front())) s.remove_prefix(1);
  while (!s.empty() && IsWs(s.back())) s.remove_suffix(1);
  return s;
}

inline std::vector<std::string_view> Lines(std::string_view s) {
  std::vector<std::string_view> v;
  while (!s.empty()) {
    const size_t nl = s.find('\n');
    v.push_back(s.substr(0, nl));
    if (nl == std::string_view::npos) break;
    s.remove_prefix(nl + 1);
  }
  return v;
}

// Appends `s` as a JSON string. Bytes that aren't UTF-8 pass as they are; control characters
// are escaped.
inline void Json(std::string& o, std::string_view s) {
  static const char hex[] = "0123456789abcdef";
  o += '"';
  for (const char ch : s) {
    const unsigned char c = (unsigned char)ch;
    if (c == '"' || c == '\\') {
      o += '\\';
      o += ch;
    } else if (c == '\n') {
      o += "\\n";
    } else if (c == '\r') {
      o += "\\r";
    } else if (c == '\t') {
      o += "\\t";
    } else if (c < 0x20) {
      o += "\\u00";
      o += hex[c >> 4];
      o += hex[c & 15];
    } else {
      o += ch;
    }
  }
  o += '"';
}

// A whole number from `lo` to `hi` written in plain digits (no sign, at most 6 digits), or -1.
inline int ParseInt(std::string_view v, int lo, int hi) {
  if (v.empty() || v.size() > 6) return -1;
  int n = 0;
  for (const char c : v) {
    if (!IsDigit(c)) return -1;
    n = n * 10 + (c - '0');
  }
  return n >= lo && n <= hi ? n : -1;
}

// The plan: days of leave as YYYYMMDD, comma-separated (empty: none). The page checks the dates.
constexpr size_t kMaxPlan = 40000;  // about 4,400 days
inline bool IsPlan(std::string_view v) {
  if (v.size() > kMaxPlan) return false;
  size_t digits = 0;
  for (size_t i = 0; i <= v.size(); i++) {
    if (i == v.size() || v[i] == ',') {
      if (digits != 8) return v.empty();
      digits = 0;
    } else if (IsDigit(v[i])) {
      digits++;
    } else {
      return false;
    }
  }
  return true;
}

// settings.txt: key=value lines. Unknown keys are ignored, so an older app reads a newer file.
// A new setting: add it to Settings, SetValue, SaveSettings and SettingsJson (and the page).
struct Settings {
  std::string lang = "auto";    // auto (follow Windows), en or zh-TW
  int week = 0;                 // the first day of the week: 0 Sunday, 1 Monday
  int budget = 7;               // the days of leave a year, 0 to 60
  int year = 0;                 // the year shown; 0: chosen from today
  std::string sort = "ratio";   // the picks' order: ratio, date or length
  int past = 0;                 // 1: picks may use days already past
  std::string tab = "picks";    // the panel shown: picks or mine
  std::string plan;             // my days of leave (IsPlan)
};

// Sets one setting from its key and text; false (and nothing changed) if either isn't right.
inline bool SetValue(Settings& s, std::string_view k, std::string_view v) {
  k = Trim(k);
  v = Trim(v);
  if (k == "lang") {
    s.lang = v == "en" || v == "zh-TW" ? std::string(v) : "auto";
    return true;
  }
  if (k == "week" || k == "past") {
    if (v != "0" && v != "1") return false;
    (k == "week" ? s.week : s.past) = v == "1";
    return true;
  }
  if (k == "budget") {
    const int n = ParseInt(v, 0, 60);
    if (n < 0) return false;
    s.budget = n;
    return true;
  }
  if (k == "year") {
    const int n = ParseInt(v, 0, 9999);
    if (n < 0 || (n != 0 && (n < 1900 || n > 2200))) return false;
    s.year = n;
    return true;
  }
  if (k == "sort") {
    if (v != "ratio" && v != "date" && v != "length") return false;
    s.sort = std::string(v);
    return true;
  }
  if (k == "tab") {
    if (v != "picks" && v != "mine") return false;
    s.tab = std::string(v);
    return true;
  }
  if (k == "plan") {
    if (!IsPlan(v)) return false;
    s.plan = std::string(v);
    return true;
  }
  return false;
}

inline Settings LoadSettings(std::string_view text) {
  Settings s;
  for (auto line : Lines(text)) {
    const size_t eq = line.find('=');
    if (eq != std::string_view::npos) SetValue(s, line.substr(0, eq), line.substr(eq + 1));
  }
  return s;
}

inline std::string SaveSettings(const Settings& s) {
  return "lang=" + s.lang + "\nweek=" + std::to_string(s.week) + "\nbudget=" + std::to_string(s.budget) +
         "\nyear=" + std::to_string(s.year) + "\nsort=" + s.sort + "\npast=" + std::to_string(s.past) + "\ntab=" + s.tab +
         "\nplan=" + s.plan + "\n";
}

// The settings as the page gets them.
inline std::string SettingsJson(const Settings& s) {
  std::string o = "{\"lang\":";
  Json(o, s.lang);
  o += ",\"week\":" + std::to_string(s.week) + ",\"budget\":" + std::to_string(s.budget) + ",\"year\":" + std::to_string(s.year);
  o += ",\"sort\":";
  Json(o, s.sort);
  o += ",\"past\":" + std::to_string(s.past) + ",\"tab\":";
  Json(o, s.tab);
  o += ",\"plan\":";
  Json(o, s.plan);
  return o + "}";
}

// calendar.json as the page sends it to be kept (the page checks what is in it): one JSON object,
// under 1 MB, starting with '{' and ending with '}'.
constexpr size_t kMaxCalendar = 1 << 20;
inline bool LooksLikeCalendar(std::string_view s) {
  s = Trim(s);
  return s.size() >= 2 && s.size() <= kMaxCalendar && s.front() == '{' && s.back() == '}';
}

}  // namespace core
