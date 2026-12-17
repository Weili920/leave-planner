// The office calendar (行政機關辦公日曆表) as calendar.json, from the CSV files the Directorate-General
// of Personnel Administration publishes every year at https://data.gov.tw/dataset/14718.
//
//   node tools/gen-calendar.mjs <csv>...   adds or replaces those years in calendar.json
//   node tools/gen-calendar.mjs --write    copies calendar.json into src/ui.html (BUILTIN_CALENDAR)
//   node tools/gen-calendar.mjs            prints the BUILTIN_CALENDAR line ui.html should have
//
// A CSV has the columns 西元日期,星期,是否放假,備註 (0: a workday, 2: a day off), in UTF-8 (with or
// without a BOM) or Big5. Only what differs from "Saturday and Sunday off" is kept, plus the name of
// every named day. A new 備註 the table below lacks stops the tool: add it to NOTES (and NAMES).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const calFile = path.join(root, 'calendar.json');
const uiFile = path.join(root, 'src', 'ui.html');
const LINE = 'const BUILTIN_CALENDAR = ';

// Every name a day can have: [Chinese, English, group]. A break is labelled by the groups of the
// days in it (a group is itself a name); an empty group means the name never labels a break.
const NAMES = {
  newYear: ['開國紀念日', "New Year's Day"],
  lunarEve2: ['小年夜', "Day before Lunar New Year's Eve", 'spring'],
  lunarEve: ['農曆除夕', "Lunar New Year's Eve", 'spring'],
  spring: ['春節', 'Lunar New Year'],
  peace: ['和平紀念日', 'Peace Memorial Day'],
  children: ['兒童節', "Children's Day", 'childrenTomb'],
  tomb: ['清明節', 'Tomb Sweeping Day', 'childrenTomb'],
  childrenTomb: ['兒童節及清明節', "Children's Day & Tomb Sweeping Day"],
  labor: ['勞動節', 'Labor Day'],
  dragonBoat: ['端午節', 'Dragon Boat Festival'],
  midAutumn: ['中秋節', 'Mid-Autumn Festival'],
  teachers: ['教師節', "Teachers' Day"],
  national: ['國慶日', 'National Day'],
  retrocession: ['光復節', 'Retrocession Day'],
  constitution: ['行憲紀念日', 'Constitution Day'],
  dayOff: ['補假', 'Day off in lieu', ''],
  adjusted: ['調整放假', 'Adjusted day off', ''],
  workday: ['補行上班', 'Make-up workday', ''],
};

// The CSV's 備註 → a NAMES key.
const NOTES = {
  開國紀念日: 'newYear', 中華民國開國紀念日: 'newYear', 元旦: 'newYear',
  小年夜: 'lunarEve2', 除夕前一日: 'lunarEve2', 農曆除夕: 'lunarEve', 除夕: 'lunarEve', 春節: 'spring',
  和平紀念日: 'peace',
  兒童節: 'children', 清明節: 'tomb', 民族掃墓節: 'tomb', 兒童節及民族掃墓節: 'childrenTomb', 兒童節及清明節: 'childrenTomb',
  勞動節: 'labor', 端午節: 'dragonBoat', 中秋節: 'midAutumn',
  孔子誕辰紀念日: 'teachers', '孔子誕辰紀念日/教師節': 'teachers', 教師節: 'teachers',
  國慶日: 'national', 臺灣光復暨金門古寧頭大捷紀念日: 'retrocession', 光復節: 'retrocession', 行憲紀念日: 'constitution',
  補假: 'dayOff', 調整放假: 'adjusted', 彈性放假: 'adjusted', 補行上班: 'workday', 補行上班日: 'workday',
};

const WEEK = '日一二三四五六';

function decode(buf) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^﻿/, '');
  } catch {
    return new TextDecoder('big5').decode(buf);
  }
}

// One CSV → [year, { off: { "MM-DD": key }, work: { "MM-DD": key } }].
function parseCsv(file) {
  const lines = decode(fs.readFileSync(file)).trim().split(/\r?\n/);
  if (!/西元日期/.test(lines[0])) throw new Error(`${file}: no 西元日期 header`);
  const off = {}, work = {};
  let year = 0, count = 0;
  for (const line of lines.slice(1)) {
    const [date, week, flag, note = ''] = line.split(',').map(s => s.trim());
    const m = /^(\d{4})(\d{2})(\d{2})$/.exec(date);
    if (!m) throw new Error(`${file}: bad date ${date}`);
    if (!year) year = Number(m[1]);
    if (Number(m[1]) !== year) throw new Error(`${file}: ${date} is not in ${year}`);
    const wd = new Date(Date.UTC(year, m[2] - 1, m[3])).getUTCDay();
    if (WEEK[wd] !== week) throw new Error(`${file}: ${date} is not a ${week}`);
    if (flag !== '0' && flag !== '2') throw new Error(`${file}: ${date} has 是否放假 ${flag}`);
    const isOff = flag === '2', weekend = wd === 0 || wd === 6, key = m[2] + '-' + m[3];  // MM-DD: not an integer key, so JSON keeps the order
    const name = note ? NOTES[note] : undefined;
    if (note && !name) throw new Error(`${file}: ${date} has a new 備註 "${note}": add it to NOTES in tools/gen-calendar.mjs`);
    if (isOff !== weekend && !name) throw new Error(`${file}: ${date} is ${isOff ? 'off' : 'a workday'} without a name`);
    if (isOff && name) off[key] = name;
    else if (!isOff && weekend) work[key] = name;
    else if (!isOff && name) throw new Error(`${file}: ${date} is a named workday on a weekday`);
    count++;
  }
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  if (count !== (leap ? 366 : 365)) throw new Error(`${file}: ${count} days in ${year}`);
  return [year, { off, work }];
}

function today() {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}

function readCal() {
  if (!fs.existsSync(calFile)) return { schema: 1, updated: '', source: 'https://data.gov.tw/dataset/14718', names: {}, years: {} };
  return JSON.parse(fs.readFileSync(calFile, 'utf8'));
}

// calendar.json: readable, one year per line.
function format(cal) {
  const years = Object.keys(cal.years).sort().map(y => `    ${JSON.stringify(y)}: ${JSON.stringify(cal.years[y])}`);
  const names = Object.keys(cal.names).map(k => `    ${JSON.stringify(k)}: ${JSON.stringify(cal.names[k])}`);
  return `{\n  "schema": ${cal.schema},\n  "updated": ${JSON.stringify(cal.updated)},\n  "source": ${JSON.stringify(cal.source)},\n` +
    `  "names": {\n${names.join(',\n')}\n  },\n  "years": {\n${years.join(',\n')}\n  }\n}\n`;
}

function builtinLine(cal) {
  const sorted = { ...cal, years: Object.fromEntries(Object.keys(cal.years).sort().map(y => [y, cal.years[y]])) };
  return LINE + JSON.stringify(sorted) + ';';
}

const args = process.argv.slice(2);
if (args[0] === '--write') {
  const html = fs.readFileSync(uiFile, 'utf8');
  const nl = html.includes('\r\n') ? '\r\n' : '\n';
  const lines = html.split(nl);
  const i = lines.findIndex(l => l.startsWith(LINE));
  if (i < 0) throw new Error('src/ui.html has no BUILTIN_CALENDAR line');
  lines[i] = builtinLine(readCal());
  fs.writeFileSync(uiFile, lines.join(nl));
  console.log('src/ui.html: BUILTIN_CALENDAR rewritten');
} else if (args.length) {
  const cal = readCal();
  const before = format(cal);
  for (const file of args) {
    const [year, data] = parseCsv(file);
    cal.years[String(year)] = data;
    console.log(`${year}: ${Object.keys(data.off).length} named days off, ${Object.keys(data.work).length} weekend workdays`);
  }
  cal.names = NAMES;
  if (format(cal) !== before) cal.updated = today();
  fs.writeFileSync(calFile, format(cal));
  console.log(`calendar.json: years ${Object.keys(cal.years).sort().join(', ')}, updated ${cal.updated}`);
  console.log('Then: node tools/gen-calendar.mjs --write');
} else {
  console.log(builtinLine(readCal()));
}
