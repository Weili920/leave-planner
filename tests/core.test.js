// Checks the pure functions of src/ui.html: the code between its "core" and "page" marker lines.
// Run: node tests/core.test.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');
const assert = require('assert/strict');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'src', 'ui.html'), 'utf8').replace(/\r\n/g, '\n');  // CRLF on a Windows checkout
const from = html.indexOf('// ---------- core (pure: no DOM) ----------');
const to = html.indexOf('// ---------- page ----------');
assert.ok(from > 0 && to > from, 'marker lines not found in src/ui.html');
const ctx = vm.createContext({});
vm.runInContext(html.slice(from, to), ctx);
const get = name => vm.runInContext(name, ctx);

let failed = 0, passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
  } catch (e) {
    failed++;
    console.log(`FAIL ${name}\n  ${e.message.split('\n').join('\n  ')}`);
  }
}

const WORDS = get('WORDS'), setLanguage = get('setLanguage'), tr = get('tr'), days = get('days');
const dayNum = get('dayNum'), fromDayNum = get('fromDayNum'), weekday = get('weekday'), monthLength = get('monthLength');
const dayKey = get('dayKey'), keyDay = get('keyDay');
const CAL = get('BUILTIN_CALENDAR'), CAL_SCHEMA = get('CAL_SCHEMA');
const checkCalendar = get('checkCalendar'), usableCalendar = get('usableCalendar'), calYears = get('calYears');
const newerCalendar = get('newerCalendar'), pickCalendar = get('pickCalendar'), nameText = get('nameText'), groupOf = get('groupOf');
const dayInfo = get('dayInfo'), makeSpan = get('makeSpan'), canTake = get('canTake'), offRuns = get('offRuns');
const bestBreaks = get('bestBreaks'), sweetSpots = get('sweetSpots'), sortBreaks = get('sortBreaks');
const parsePlan = get('parsePlan'), planString = get('planString'), leaveIn = get('leaveIn'), planBreaks = get('planBreaks');
const autoYear = get('autoYear'), yearStats = get('yearStats');
const fmtDay = get('fmtDay'), fmtRange = get('fmtRange'), dayRanges = get('dayRanges'), fmtDays = get('fmtDays');
const labelText = get('labelText'), takeText = get('takeText'), ratioText = get('ratioText'), planText = get('planText'), dayTip = get('dayTip');

const D = s => { const [y, m, d] = s.split('-').map(Number); return dayNum(y, m, d); };
const iso = n => { const s = fromDayNum(n); return `${s.y}-${String(s.m).padStart(2, '0')}-${String(s.d).padStart(2, '0')}`; };
const brief = b => `${iso(b.start)}..${iso(b.end)} k${b.k} len${b.len}`;
const ALL = -Infinity;
const plain = v => JSON.parse(JSON.stringify(v));  // objects from the vm compare by value

test('both languages have the same words', () => {
  assert.deepEqual(Object.keys(WORDS['zh-TW']).sort(), Object.keys(WORDS.en).sort());
  for (const k of Object.keys(WORDS.en)) {
    if (Array.isArray(WORDS.en[k])) assert.equal(WORDS['zh-TW'][k].length, WORDS.en[k].length, k);
  }
});

test('every data-t and data-tip key exists', () => {
  for (const m of html.matchAll(/data-(?:t|tip)="([^"]+)"/g)) assert.ok(WORDS.en[m[1]] !== undefined, m[1]);
});

test('BUILTIN_CALENDAR is calendar.json (node tools/gen-calendar.mjs --write)', () => {
  const line = execFileSync(process.execPath, [path.join(root, 'tools', 'gen-calendar.mjs')], { encoding: 'utf8' }).trim();
  assert.ok(html.includes('\n' + line + '\n'), 'src/ui.html lacks the BUILTIN_CALENDAR line of calendar.json: run node tools/gen-calendar.mjs --write');
  assert.deepEqual(plain(CAL), JSON.parse(fs.readFileSync(path.join(root, 'calendar.json'), 'utf8')));
});

test('the calendar is whole', () => {
  assert.ok(usableCalendar(CAL));
  assert.equal(CAL.schema, CAL_SCHEMA);
  assert.deepEqual(plain(calYears(CAL)), [2025, 2026, 2027]);
  for (const [y, yr] of Object.entries(CAL.years)) {
    for (const [md, name] of [...Object.entries(yr.off), ...Object.entries(yr.work)]) {
      assert.ok(CAL.names[name], `${y}-${md}: no name ${name}`);
      const g = groupOf(CAL, name);
      assert.ok(g === null || CAL.names[g], `${name}: no group ${g}`);
    }
    for (const md of Object.keys(yr.work)) { const wd = weekday(D(`${y}-${md}`)); assert.ok(wd === 0 || wd === 6, `${y}-${md} is a weekend workday`); }
  }
  for (const v of Object.values(CAL.names)) assert.ok(v[0] && v[1], v.join());
});

test('the office calendars of 2025 to 2027 (DGPA)', () => {
  // Every day that isn't "Saturday and Sunday off", from the published CSV files.
  const offWeekdays = {
    2025: '01-01 01-27 01-28 01-29 01-30 01-31 02-28 04-03 04-04 05-30 09-29 10-06 10-10 10-24 12-25',
    2026: '01-01 02-16 02-17 02-18 02-19 02-20 02-27 04-03 04-06 05-01 06-19 09-25 09-28 10-09 10-26 12-25',
    2027: '01-01 02-04 02-05 02-08 02-09 02-10 03-01 04-05 04-06 04-30 06-09 09-15 09-28 10-11 10-25 12-24 12-31',
  };
  const workWeekends = { 2025: '02-08', 2026: '', 2027: '' };
  for (const y of [2025, 2026, 2027]) {
    const offs = [], works = [];
    for (let n = dayNum(y, 1, 1); n <= dayNum(y, 12, 31); n++) {
      const i = dayInfo(CAL, n), wd = weekday(n), weekend = wd === 0 || wd === 6;
      if (i.off && !weekend) offs.push(iso(n).slice(5));
      if (!i.off && weekend) works.push(iso(n).slice(5));
    }
    assert.equal(offs.join(' '), offWeekdays[y], `${y} weekdays off`);
    assert.equal(works.join(' '), workWeekends[y], `${y} weekend workdays`);
  }
  assert.deepEqual(plain(yearStats(CAL, 2025)), { off: 118, weekdays: 15 });
  assert.deepEqual(plain(yearStats(CAL, 2026)), { off: 120, weekdays: 16 });
  assert.deepEqual(plain(yearStats(CAL, 2027)), { off: 121, weekdays: 17 });
});

test('day numbers and weekdays', () => {
  assert.equal(dayNum(1970, 1, 1), 0);
  assert.deepEqual({ ...fromDayNum(D('2026-12-17')) }, { y: 2026, m: 12, d: 17 });
  assert.equal(weekday(D('2026-12-17')), 4);  // Thursday
  assert.equal(weekday(D('1969-12-31')), 3);
  assert.equal(monthLength(2028, 2), 29);
  assert.equal(monthLength(2027, 2), 28);
  assert.equal(monthLength(2027, 12), 31);
  assert.equal(dayKey(D('2027-02-01')), '20270201');
  assert.equal(keyDay('20270201'), D('2027-02-01'));
  assert.ok(Number.isNaN(keyDay('20270230')) && Number.isNaN(keyDay('2027021')) && Number.isNaN(keyDay('x')));
  for (let n = D('2026-12-25'); n < D('2027-03-10'); n++) assert.equal(D(iso(n)), n);
});

test('checking a calendar', () => {
  const good = { schema: 1, updated: '2027-01-01', names: { a: ['甲', 'A'] }, years: { 2028: { off: { '01-03': 'a' }, work: {} } } };
  assert.ok(checkCalendar(good) && usableCalendar(good));
  const bad = [
    null, [], 'x', { ...good, schema: 0 }, { ...good, schema: '1' }, { ...good, updated: '2027-1-1' }, { ...good, names: null },
    { ...good, names: { a: ['甲'] } }, { ...good, names: { a: ['甲', 2] } }, { ...good, years: {} }, { ...good, years: { 28: {} } },
    { ...good, years: { 2028: { off: { '0103': 'a' } } } }, { ...good, years: { 2028: { off: { '02-30': 'a' } } } },
    { ...good, years: { 2028: { off: { '01-03': 1 } } } }, { ...good, years: { 2028: { off: [] } } }, { ...good, years: { 2028: null } },
  ];
  for (const c of bad) assert.ok(!checkCalendar(c), JSON.stringify(c));
  const future = { ...good, schema: CAL_SCHEMA + 1 };
  assert.ok(checkCalendar(future) && !usableCalendar(future));
});

test('choosing between calendars', () => {
  const later = { ...plain(CAL), updated: '2099-01-01' };
  const more = { ...plain(CAL), years: { ...plain(CAL.years), 2028: { off: {}, work: {} } } };
  assert.ok(newerCalendar(later, CAL) && !newerCalendar(CAL, later));
  assert.ok(newerCalendar(more, CAL) && !newerCalendar(CAL, more) && !newerCalendar(CAL, CAL));
  assert.equal(pickCalendar([CAL, null, 'junk']), CAL);
  assert.equal(pickCalendar([CAL, later]), later);
  assert.equal(pickCalendar([later, CAL]), later);
  assert.equal(pickCalendar([CAL, { ...later, schema: CAL_SCHEMA + 1 }]), CAL);
  assert.equal(pickCalendar([]), null);
});

test('what a day is', () => {
  assert.deepEqual(plain(dayInfo(CAL, D('2025-02-08'))), { off: false, kind: 'makeup', name: 'workday', known: true });
  assert.deepEqual(plain(dayInfo(CAL, D('2027-02-05'))), { off: true, kind: 'holiday', name: 'lunarEve', known: true });
  assert.deepEqual(plain(dayInfo(CAL, D('2026-02-28'))), { off: true, kind: 'holiday', name: 'peace', known: true });  // a Saturday
  assert.deepEqual(plain(dayInfo(CAL, D('2027-02-13'))), { off: true, kind: 'weekend', name: null, known: true });
  assert.deepEqual(plain(dayInfo(CAL, D('2027-02-11'))), { off: false, kind: 'work', name: null, known: true });
  assert.deepEqual(plain(dayInfo(CAL, D('2030-01-01'))), { off: false, kind: 'work', name: null, known: false });
  assert.deepEqual(plain(dayInfo(CAL, D('2030-01-05'))), { off: true, kind: 'weekend', name: null, known: false });
  assert.equal(groupOf(CAL, 'lunarEve2'), 'spring');
  assert.equal(groupOf(CAL, 'dayOff'), null);
  assert.equal(groupOf(CAL, 'national'), 'national');
  assert.equal(groupOf(CAL, 'unheardOf'), 'unheardOf');
  setLanguage('zh-TW');
  assert.equal(nameText(CAL, 'childrenTomb'), '兒童節及清明節');
  setLanguage('en');
  assert.equal(nameText(CAL, 'spring'), 'Lunar New Year');
  assert.equal(nameText(CAL, 'unheardOf'), 'unheardOf');
});

test('runs of days off', () => {
  const sp = makeSpan(CAL, 2027);
  const runs = offRuns(sp).filter(r => r.s >= D('2027-01-30') && r.e <= D('2027-02-21')).map(r => `${iso(r.s)}..${iso(r.e)}`);
  assert.deepEqual(plain(runs), ['2027-01-30..2027-01-31', '2027-02-04..2027-02-10', '2027-02-13..2027-02-14', '2027-02-20..2027-02-21']);
  const joined = offRuns(sp, new Set([D('2027-02-11'), D('2027-02-12')])).find(r => r.s === D('2027-02-04'));
  assert.equal(iso(joined.e), '2027-02-14');
  assert.ok(canTake(sp, D('2027-02-11'), ALL) && !canTake(sp, D('2027-02-13'), ALL) && !canTake(sp, D('2026-12-31'), ALL));
  assert.ok(!canTake(sp, D('2027-02-11'), D('2027-02-12')));
});

// The longest break by brute force: every span of days whose workdays are all takeable and few enough.
function longest(year, budget, minDay) {
  const sp = makeSpan(CAL, year);
  let best = 0;
  for (let s = sp.from + 1; s < sp.to; s++) {
    let k = 0;
    for (let e = s; e < sp.to; e++) {
      if (!sp.at(e).off) { if (!canTake(sp, e, minDay)) break; k++; }
      if (k > budget) break;
      const inYear = k > 0 || (fromDayNum(s).y === year && e >= minDay);
      if (inYear && e - s + 1 > best && (k > 0 || sp.at(s).off)) best = e - s + 1;
    }
  }
  return best;
}

test('the longest break', () => {
  const b = bestBreaks(CAL, 2027, 7, ALL);
  assert.equal(brief(b[0]), '2027-01-28..2027-02-14 k7 len18');
  assert.deepEqual(plain(b[0].leave.map(iso)), ['2027-01-28', '2027-01-29', '2027-02-01', '2027-02-02', '2027-02-03', '2027-02-11', '2027-02-12']);
  assert.deepEqual(plain(b[0].labels), ['spring']);
  assert.equal(b.length, 3);
  for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) assert.ok(b[i].end < b[j].start || b[j].end < b[i].start, 'overlap');
  assert.ok(b[1].len <= b[0].len && b[2].len <= b[1].len);
  assert.equal(brief(bestBreaks(CAL, 2027, 0, ALL)[0]), '2027-02-04..2027-02-10 k0 len7');
  assert.equal(brief(bestBreaks(CAL, 2027, 2, ALL)[0]), '2027-02-04..2027-02-14 k2 len11');
  assert.equal(brief(bestBreaks(CAL, 2026, 7, D('2026-12-17'))[0]), '2026-12-22..2027-01-03 k7 len13');
  assert.deepEqual(plain(bestBreaks(CAL, 2026, 7, D('2026-12-17'))[0].labels), ['constitution', 'newYear']);
  assert.equal(bestBreaks(CAL, 2026, 7, D('2027-01-01')).length, 0);
  for (const y of [2025, 2026, 2027]) {
    for (const budget of [0, 1, 2, 3, 4, 5, 7, 10, 14, 20]) {
      for (const md of [ALL, D(`${y}-06-15`)]) {
        const got = bestBreaks(CAL, y, budget, md)[0];
        assert.equal(got ? got.len : 0, longest(y, budget, md), `${y} budget ${budget} from ${md === ALL ? 'start' : iso(md)}`);
        if (got && got.k) assert.ok(got.leave.every(n => canTake(makeSpan(CAL, y), n, md)));
      }
    }
  }
});

test('leave that joins holidays', () => {
  const all = sweetSpots(CAL, 2027, 10, ALL), sp = makeSpan(CAL, 2027);
  assert.ok(all.length > 10);
  for (const b of all) {
    assert.ok(sp.at(b.start).off && sp.at(b.end).off && !sp.at(b.start - 1).off && !sp.at(b.end + 1).off, brief(b));
    const work = [];
    for (let n = b.start; n <= b.end; n++) if (!sp.at(n).off) work.push(n);
    assert.deepEqual(plain(work), plain(b.leave), brief(b));
    assert.ok(b.k >= 1 && b.k <= 10 && b.leave.every(n => canTake(sp, n, ALL)), brief(b));
    assert.ok(b.labels.length, brief(b));
  }
  const has = (list, s) => list.some(b => brief(b) === s);
  const three = sweetSpots(CAL, 2027, 3, ALL);
  assert.ok(has(three, '2027-02-04..2027-02-14 k2 len11'), 'Lunar New Year, Thursday and Friday after');
  assert.ok(has(three, '2027-01-30..2027-02-10 k3 len12'), 'Lunar New Year, Monday to Wednesday before');
  assert.ok(has(three, '2027-09-25..2027-09-28 k1 len4'), "Teachers' Day, the Monday");
  assert.ok(!has(three, '2027-01-30..2027-02-14 k5 len16'), 'more than 3 days');
  assert.ok(has(sweetSpots(CAL, 2027, 5, ALL), '2027-01-30..2027-02-14 k5 len16'));
  // A whole week to a plain weekend isn't a pick: Peace Memorial Day with the week before.
  assert.ok(!has(sweetSpots(CAL, 2027, 5, ALL), '2027-02-20..2027-03-01 k5 len10'));
  assert.ok(has(sweetSpots(CAL, 2027, 5, ALL), '2027-02-27..2027-03-07 k4 len9'));
  // From today on: what is left of 2026, over New Year.
  const rest = sweetSpots(CAL, 2026, 7, D('2026-12-17'));
  assert.deepEqual(plain(rest.map(brief)), ['2026-12-19..2026-12-27 k4 len9', '2026-12-25..2027-01-03 k4 len10']);
  assert.deepEqual(plain(rest[1].labels), ['constitution', 'newYear']);
  assert.equal(sweetSpots(CAL, 2026, 0, ALL).length, 0);
  assert.equal(sweetSpots(CAL, 2026, 7, D('2027-01-01')).length, 0);
});

test('sorting the picks', () => {
  const all = sweetSpots(CAL, 2027, 7, ALL);
  const r = sortBreaks(all, 'ratio'), d = sortBreaks(all, 'date'), l = sortBreaks(all, 'length');
  assert.equal(brief(r[0]), '2027-02-04..2027-02-14 k2 len11');
  for (let i = 1; i < all.length; i++) {
    assert.ok(r[i - 1].len / r[i - 1].k >= r[i].len / r[i].k);
    assert.ok(d[i - 1].start <= d[i].start);
    assert.ok(l[i - 1].len >= l[i].len);
  }
  assert.equal(sortBreaks(all, 'nonsense').length, all.length);
});

test('my plan', () => {
  const p = parsePlan('20270211,20270212, 20270230,junk,,20270211');
  assert.deepEqual(plain([...p].map(iso)), ['2027-02-11', '2027-02-12']);
  assert.equal(planString(new Set([D('2027-02-12'), D('2026-12-28')])), '20261228,20270212');
  assert.equal(planString(new Set()), '');
  assert.equal(parsePlan('').size, 0);
  assert.equal(parsePlan(undefined).size, 0);
  const picked = new Set([D('2027-02-11'), D('2027-02-12'), D('2027-02-13'), D('2026-12-28'), D('2027-10-01')]);
  assert.deepEqual(plain(leaveIn(CAL, 2027, picked).map(iso)), ['2027-02-11', '2027-02-12', '2027-10-01']);  // 02-13 is a Saturday
  const bs = planBreaks(CAL, 2027, picked);
  assert.deepEqual(plain(bs.map(brief)), ['2027-02-04..2027-02-14 k2 len11', '2027-10-01..2027-10-03 k1 len3']);
  assert.deepEqual(plain(bs[0].labels), ['spring']);
  assert.deepEqual(plain(planBreaks(CAL, 2026, picked).map(brief)), ['2026-12-25..2026-12-28 k1 len4']);
  assert.equal(planBreaks(CAL, 2025, picked).length, 0);
});

test('the year shown first', () => {
  assert.equal(autoYear(CAL, D('2026-12-17')), 2026);  // 10 workdays left
  assert.equal(autoYear(CAL, D('2026-12-18')), 2027);
  assert.equal(autoYear(CAL, D('2027-12-30')), 2027);  // no 2028 yet
  assert.equal(autoYear(CAL, D('2026-03-01')), 2026);
  assert.equal(autoYear(CAL, D('2020-05-05')), 2025);
  assert.equal(autoYear(CAL, D('2031-05-05')), 2027);
});

test('words in Chinese', () => {
  setLanguage('zh-TW');
  assert.equal(fmtDay(D('2027-02-04'), 2027), '2/4（四）');
  assert.equal(fmtDay(D('2028-01-02'), 2027), '2028/1/2（日）');
  assert.equal(fmtRange(D('2027-02-04'), D('2027-02-14'), 2027), '2/4（四） – 2/14（日）');
  assert.equal(fmtRange(D('2027-02-04'), D('2027-02-04'), 2027), '2/4（四）');
  assert.deepEqual(plain(dayRanges([D('2027-02-12'), D('2027-02-11'), D('2027-02-15')]).map(r => r.map(iso))),
    [['2027-02-11', '2027-02-12'], ['2027-02-15', '2027-02-15']]);
  assert.equal(fmtDays([D('2027-02-11'), D('2027-02-12'), D('2027-02-15')], 2027), '2/11（四） – 2/12（五）、2/15（一）');
  const b = bestBreaks(CAL, 2027, 2, ALL)[0];
  assert.equal(takeText(b), '請 2 休 11');
  assert.equal(ratioText(b), '×5.5');
  assert.equal(labelText(CAL, b), '春節');
  assert.equal(takeText(bestBreaks(CAL, 2027, 0, ALL)[0]), '不用請假，連休 7 天');
  assert.equal(labelText(CAL, { labels: [] }), '週末');
  assert.equal(days(1), '1 天');
  const picked = new Set([D('2027-02-11'), D('2027-02-12')]);
  assert.equal(planText(CAL, 2027, 7, picked), '2027 年請假安排（已排 2 天，可請 7 天）\n・春節：請 2 天（2/11（四） – 2/12（五）），連休 2/4（四） – 2/14（日），共 11 天');
  assert.equal(planText(CAL, 2026, 7, picked), '2026 年請假安排（已排 0 天，可請 7 天）\n（還沒有安排請假）');
  assert.equal(dayTip(CAL, D('2027-02-05'), picked), '2/5（五）・農曆除夕');
  assert.equal(dayTip(CAL, D('2027-02-11'), picked), '2/11（四）・請假（點一下取消）');
  assert.equal(dayTip(CAL, D('2027-02-15'), picked), '2/15（一）・點一下請假');
  assert.equal(dayTip(CAL, D('2027-02-13'), picked), '2/13（六）');
  assert.equal(dayTip(CAL, D('2030-02-13'), picked), '2/13（三）・這一年還沒有辦公日曆');
  assert.equal(tr('stats', 2027, days(121), days(17), 121, 17), '2027 年放假 121 天，其中 17 天是平日的國定假日或補假');
});

test('words in English', () => {
  setLanguage('en');
  assert.equal(fmtDay(D('2027-02-04'), 2027), 'Thu Feb 4');
  assert.equal(fmtDay(D('2028-01-02'), 2027), 'Sun Jan 2, 2028');
  const b = bestBreaks(CAL, 2027, 2, ALL)[0];
  assert.equal(takeText(b), 'Take 2, get 11 days off');
  assert.equal(takeText(bestBreaks(CAL, 2027, 0, ALL)[0]), 'No leave, 7 days off');
  assert.equal(takeText({ k: 1, len: 1, leave: [] }), 'Take 1, get 1 day off');
  assert.equal(labelText(CAL, sweetSpots(CAL, 2026, 7, D('2026-12-17'))[1]), "Constitution Day, New Year's Day");
  const picked = new Set([D('2027-02-11'), D('2027-02-12')]);
  assert.equal(planText(CAL, 2027, 7, picked),
    'Leave plan for 2027 (2 of 7 days)\n• Lunar New Year: 2 days of leave (Thu Feb 11 – Fri Feb 12); off Thu Feb 4 – Sun Feb 14, 11 days');
  assert.equal(tr('noPicks', days(1), 2027, 1), 'No leave of 1 day or fewer joins a holiday in 2027.');
  assert.equal(tr('stats', 2027, days(121), days(17), 121, 17), '2027: 121 days off, 17 of them holidays on weekdays');
});

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
