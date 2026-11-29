'use strict';
// CR-FIN-P2 + R1~R3: 곡소리 시트 원본 보호 — 가짜 Spreadsheet/Lock/ScriptApp 합성 시험만(실제 시트·트리거·GAS 없음).
// 가짜 객체의 setValues는 원자적으로 모델링(실패 주입 시 0행 또는 지정 행까지만 씀). 실제 Sheets의 원자성은 미확인.
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs');
const Screen = require('../has/universe-screen.js');
const SRC = fs.readFileSync('gas/has-fear-sheet.gs', 'utf8');
const H = ['기록시각(KST)', '계산시각(UTC)', '세대', '시장', '순위', '티커', '하락률%', '가격', '통화', '가격기준일', '자료출처', '판단'];
const SRCNAME = 'yahoo-chart-v8-via-gas';
const T1 = '2026-11-27T21:00:00.000Z', T2 = '2026-11-28T21:00:00.000Z';

function sheet(name, log) {
  const g = [], fmt = {}, formulas = {};
  const lastRow = () => { for (let r = g.length - 1; r >= 0; r--) if (g[r] && g[r].some(v => v !== '' && v != null)) return r + 1; return 0; };
  const lastCol = () => { let m = 0; g.forEach(row => row && row.forEach((v, c) => { if (v !== '' && v != null) m = Math.max(m, c + 1); })); return m; };
  const s = {
    name, g, fmt, formulas, failSet: null,   // failSet: 'all' | {rows:k} | 'after'
    getName: () => name, getLastRow: lastRow, getLastColumn: lastCol,
    getRange(r, c, nr, nc) {
      if (typeof r === 'string') throw Error('a1-not-supported-in-fake:' + r);
      nr = nr || 1; nc = nc || 1;
      const each = f => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => f(r + i, c + j)));
      return {
        getValues: () => each((R, C) => ((g[R - 1] || [])[C - 1] ?? '')),
        getFormulas: () => each((R, C) => formulas[R + ',' + C] || ''),
        getNumberFormats: () => each((R, C) => fmt[R + ',' + C] || 'General'),
        setValues(v) {
          log.push(['setValues', name, r, c, nr, nc]);
          assert.equal(v.length, nr); v.forEach(row => assert.equal(row.length, nc));
          const f = s.failSet;
          if (f === 'all') throw Error('sheet-write-failed');
          const upto = f && f.rows != null ? f.rows : v.length;
          v.slice(0, upto).forEach((row, i) => { g[r - 1 + i] = g[r - 1 + i] || []; row.forEach((x, j) => { g[r - 1 + i][c - 1 + j] = x; }); });
          if (f && f.rows != null) throw Error('sheet-write-partial');
          if (f === 'after') { s.failSet = null; throw Error('response-lost-after-write'); }
        },
        setNumberFormat(x) { log.push(['format', name, r, c, nr, nc, x]); each((R, C) => { fmt[R + ',' + C] = x; }); },
      };
    },
    clearContents() { log.push(['clearContents', name]); g.length = 0; },
    appendRow(row) { log.push(['appendRow', name]); g[lastRow()] = row.slice(); },
  };
  return s;
}
function book(id, log, tabs) {
  const sheets = (tabs || ['Sheet1']).map(n => sheet(n, log));
  return {
    sheets, getId: () => id, getUrl: () => 'https://example.invalid/' + id, getSpreadsheetTimeZone: () => 'Asia/Seoul',
    getSheetByName: n => sheets.find(s => s.name === n) || null,
    getSheets: () => sheets.slice(),
    insertSheet(n) { log.push(['insertSheet', n]); const s = sheet(n, log); sheets.push(s); return s; },
    deleteSheet(s) { log.push(['deleteSheet', s.name]); sheets.splice(sheets.indexOf(s), 1); },
  };
}
const item = (market, ticker, dd, extra) => Object.assign({ scope: 'core', market, ticker, drawdownPct: dd, price: market === 'KR' ? 9000 : 100, currency: market === 'KR' ? 'KRW' : 'USD', asOf: '2026-11-27', source: SRCNAME, opinion: '판단 보류' }, extra || {});
function pubOf(gen, items, at) {
  return { generation: gen, generatedAt: at || T2, items: items || [
    item('KR', '006800', -30.123), item('US', 'NVDA', -12.5),
    { scope: 'extra', market: 'US', ticker: 'PRIV', drawdownPct: -50, price: 1, currency: 'USD', asOf: '2026-11-27', source: SRCNAME, opinion: '판단 보류' },
  ] };
}
function fmtDate(d, tz, pat) {   // 가짜 Utilities.formatDate (KST 고정)
  const k = new Date(d.getTime() + 9 * 3600e3).toISOString();
  return pat === 'yyyy-MM-dd' ? k.slice(0, 10) : k.slice(0, 10) + ' ' + k.slice(11, 16);
}
function env(opt) {
  opt = opt || {};
  const log = [], props = {}, books = {}, triggers = [];
  let lockHeld = false, nextId = 0;
  const c = {
    log, props, books, triggers, pub: null, openFails: false, lockAvailable: true, flushFails: false, triggerFails: false, propFails: false, onRead: null,
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { log.push(['setProperty', k]); if (c.propFails) throw Error('prop'); props[k] = v; } }) },
    SpreadsheetApp: {
      openById(id) { log.push(['openById', id]); if (c.openFails) throw Error('permission'); if (!books[id]) throw Error('missing'); return books[id]; },
      create(t) { log.push(['create', t]); const id = 'B' + (++nextId); books[id] = book(id, log); return books[id]; },
      flush() { log.push(['flush']); if (c.flushFails) throw Error('flush'); },
    },
    ScriptApp: {
      EventType: { CLOCK: 'CLOCK', ON_EDIT: 'ON_EDIT' },
      getProjectTriggers: () => { log.push(['getTriggers', lockHeld]); return triggers.slice(); },
      deleteTrigger(t) { log.push(['deleteTrigger']); triggers.splice(triggers.indexOf(t), 1); },
      newTrigger(fn) { const b = { timeBased: () => b, everyDays: () => b, atHour: () => b, nearMinute: () => b, inTimezone: () => b, create() { log.push(['newTrigger', fn]); if (c.triggerFails) throw Error('trigger-create'); const t = { getHandlerFunction: () => fn, getEventType: () => 'CLOCK' }; triggers.push(t); return t; } }; return b; },
    },
    LockService: { getScriptLock: () => ({ tryLock() { log.push(['tryLock']); if (!c.lockAvailable || lockHeld) return false; lockHeld = true; return true; }, releaseLock() { log.push(['releaseLock']); lockHeld = false; } }) },
    Utilities: { formatDate: fmtDate },
    Logger: { log: () => {} },
    HASUniverseScreen: opt.real ? Screen : { validateSummary(p) { if (!p || typeof p.generation !== 'string') throw Error('invalid-summary'); return p; }, rank: p => p.items.slice() },
    hasScreenRead_(slot) { log.push(['read', slot, lockHeld]); if (c.onRead) { const f = c.onRead; c.onRead = null; f(); } return c.pub; },
    Date, JSON, Math, String, Error, Object, isFinite,
  };
  vm.createContext(c);
  vm.runInContext(SRC, c);
  return c;
}
function setUpBook(c, tabs, noFmt) {
  const b = book('EXIST', c.log, tabs || ['Sheet1', 'latest', 'history']);
  c.books.EXIST = b; c.props.HAS_FEAR_SHEET_ID = 'EXIST';
  ['latest', 'history'].forEach(n => { const s = b.getSheetByName(n); if (s) s.g[0] = H.slice(); });
  const L = b.getSheetByName('latest');
  if (L && !noFmt) for (let r = 2; r <= 21; r++) [1, 2, 3, 4, 6, 9, 10, 11, 12].forEach(col => { L.fmt[r + ',' + col] = '@'; });
  return b;
}
const MUT = ['setValues', 'format', 'clearContents', 'appendRow', 'insertSheet', 'deleteSheet', 'create', 'setProperty', 'newTrigger', 'deleteTrigger'];
const mut = log => log.filter(x => MUT.includes(x[0]));
const snap = b => JSON.stringify(b.sheets.map(s => [s.name, s.g, s.fmt]));

// ---------- 설정 ----------
test('setup without stored ID creates once under lock, keeps default tab, formats latest area, one trigger kept on re-run', () => {
  const c = env(); c.pub = pubOf('g1');
  assert.equal(c.hasFearSheetSetup().status, 'ready');
  const b = c.books.B1;
  assert.deepEqual(b.sheets.map(s => s.name), ['Sheet1', 'latest', 'history']);
  assert.equal(c.props.HAS_FEAR_SHEET_ID, 'B1');
  assert.deepEqual(b.getSheetByName('latest').g, [H]);
  assert.deepEqual(b.getSheetByName('history').g, [H]);
  assert.equal(c.log.find(x => x[0] === 'getTriggers')[1], true, 'trigger pre-check under lock');
  assert.equal(c.log.filter(x => x[0] === 'read').length, 0, 'setup must not write data');
  assert.equal(b.getSheetByName('latest').fmt['21,6'], '@');
  assert.equal(b.getSheetByName('latest').fmt['1,6'], undefined, 'header row format untouched');
  assert.ok(c.log.map(x => x[0]).indexOf('flush') < c.log.map(x => x[0]).indexOf('releaseLock'));
  assert.equal(c.triggers.length, 1);
  const before = c.log.length;
  const r = c.hasFearSheetSetup();   // re-run: same book, trigger kept (no delete/recreate), formats already ok
  assert.equal(r.triggerCreated, false);
  assert.deepEqual(mut(c.log.slice(before)), [], 're-run of a healthy setup changes nothing');
  assert.equal(c.triggers.length, 1);
});

test('setup busy lock or concurrent setup changes nothing', () => {
  const c = env(); c.lockAvailable = false;
  assert.equal(c.hasFearSheetSetup().status, 'busy');
  assert.deepEqual(c.log.map(x => x[0]), ['tryLock']);
  const d = env(); setUpBook(d); d.pub = pubOf('g1');
  d.onRead = () => { assert.equal(d.hasFearSheetSetup().status, 'busy'); assert.equal(d.hasFearSheetWrite().status, 'busy'); };
  assert.equal(d.hasFearSheetWrite().status, 'written');
  assert.equal(d.log.filter(x => x[0] === 'setValues').length, 2, 'only the first run wrote (history + latest)');
});

test('setup with duplicate or unexpected triggers stops before any change; never deletes triggers', () => {
  const c = env(); setUpBook(c);
  const t = { getHandlerFunction: () => 'hasFearSheetWrite', getEventType: () => 'CLOCK' };
  c.triggers.push(t, Object.assign({}, t));
  assert.throws(() => c.hasFearSheetSetup(), /trigger-duplicates:2/);
  const d = env(); setUpBook(d); d.triggers.push({ getHandlerFunction: () => 'hasFearSheetWrite', getEventType: () => 'ON_EDIT' });
  assert.throws(() => d.hasFearSheetSetup(), /trigger-unexpected/);
  assert.deepEqual(mut(c.log).concat(mut(d.log)), []);
  assert.equal(c.triggers.length, 2);
});

test('trigger creation failure leaves sheet set up and nothing deleted; re-run creates exactly one', () => {
  const c = env(); c.triggerFails = true;
  assert.throws(() => c.hasFearSheetSetup(), /trigger-create/);
  assert.equal(c.props.HAS_FEAR_SHEET_ID, 'B1');
  assert.equal(c.log.filter(x => x[0] === 'deleteTrigger').length, 0);
  assert.equal(c.log.at(-1)[0], 'releaseLock');
  c.triggerFails = false; c.hasFearSheetSetup();
  assert.equal(c.triggers.length, 1);
  assert.equal(c.log.filter(x => x[0] === 'create').length, 1, 'no second sheet');
});

test('ID save failure after create reports the orphan sheet URL and stops', () => {
  const c = env(); c.propFails = true;
  assert.throws(() => c.hasFearSheetSetup(), /id-save-failed.*example\.invalid\/B1/);
  assert.equal(c.log.filter(x => x[0] === 'insertSheet' || x[0] === 'newTrigger').length, 0);
});

test('setup on existing sheet checks header/managed area before changing anything', () => {
  const c = env(); const b = setUpBook(c, null, true);
  b.getSheetByName('latest').g[29] = Array(12).fill('').map((_, i) => i === 0 ? '내 메모' : '');
  assert.throws(() => c.hasFearSheetSetup(), /outside-managed-area:latest/);
  assert.deepEqual(mut(c.log), []);
});

test('stored ID that fails to open stops setup and write; never creates or overwrites ID', () => {
  for (const fn of ['hasFearSheetSetup', 'hasFearSheetWrite']) {
    const c = env(); setUpBook(c); c.pub = pubOf('g1'); c.openFails = true;
    assert.throws(() => c[fn](), /fear-sheet-open-failed/);
    assert.equal(c.props.HAS_FEAR_SHEET_ID, 'EXIST');
    assert.deepEqual(mut(c.log), [], fn + ' must not mutate anything');
    assert.equal(c.log.at(-1)[0], 'releaseLock');
  }
});

// ---------- 쓰기: 사전 검사 ----------
test('write never sets up: no ID or missing tab stops without creating', () => {
  const c = env(); c.pub = pubOf('g1');
  assert.throws(() => c.hasFearSheetWrite(), /fear-sheet-not-setup/);
  const d = env(); setUpBook(d, ['Sheet1', 'latest']); d.pub = pubOf('g1');
  assert.throws(() => d.hasFearSheetWrite(), /fear-sheet-not-setup/);
  assert.deepEqual(mut(c.log).concat(mut(d.log)), []);
});

test('header mismatch, unexpected columns, header formula stop before any write', () => {
  const cases = [
    b => { b.getSheetByName('history').g[0][2] = '사용자 메모'; return /header-mismatch:history/; },
    b => { b.getSheetByName('latest').g[1] = Array(13).fill('').map((_, i) => i === 12 ? '메모' : ''); return /unexpected-columns:latest/; },
    b => { b.getSheetByName('history').formulas['1,3'] = '="세대"'; return /formula-in-managed-area:history/; },   // same displayed value
    b => { b.getSheetByName('latest').formulas['1,1'] = '="기록시각(KST)"'; return /formula-in-managed-area:latest/; },
  ];
  for (const k of cases) {
    const c = env(); const b = setUpBook(c); c.pub = pubOf('g1'); const re = k(b); const before = snap(b);
    assert.throws(() => c.hasFearSheetWrite(), re);
    assert.deepEqual(mut(c.log), []); assert.equal(snap(b), before);
  }
});

test('latest managed area: memo below A21, formula inside, or unmanaged format stop without changes', () => {
  const cases = [
    b => { b.getSheetByName('latest').g[29] = ['메모', '', '', '', '', '', '', '', '', '', '', '']; return /outside-managed-area:latest/; },   // A30
    b => { const L = b.getSheetByName('latest'); L.g[4] = ['t', T1, 'g0', 'US', 4, 'X', -1, 1, 'USD', 'd', SRCNAME, '판단 보류']; L.formulas['5,7'] = '=1+1'; return /formula-in-managed-area:latest/; },   // G5
    b => { b.getSheetByName('latest').fmt['3,6'] = 'General'; return /latest-format-not-managed/; },
  ];
  for (const k of cases) {
    const c = env(); const b = setUpBook(c); c.pub = pubOf('g1'); const re = k(b); const before = snap(b);
    assert.throws(() => c.hasFearSheetWrite(), re);
    assert.deepEqual(mut(c.log), []); assert.equal(snap(b), before);
  }
});

// ---------- 쓰기: 잠금·flush ----------
test('write holds lock across read and writes; flush after each tab before release; busy skips everything', () => {
  const c = env(); setUpBook(c); c.pub = pubOf('g1');
  const r = c.hasFearSheetWrite();
  assert.equal(r.status, 'written');
  assert.equal(c.log.find(x => x[0] === 'read')[2], true, 'PUBLIC read under lock');
  const seq = c.log.filter(x => ['setValues', 'flush', 'releaseLock'].includes(x[0])).map(x => x[0] + (x[1] ? ':' + x[1] : ''));
  assert.deepEqual(seq, ['setValues:history', 'flush', 'setValues:latest', 'flush', 'releaseLock']);
  const d = env(); setUpBook(d); d.pub = pubOf('g1'); d.lockAvailable = false;
  assert.equal(d.hasFearSheetWrite().status, 'busy');
  assert.deepEqual(d.log.map(x => x[0]), ['tryLock']);
});

test('history flush failure reports unconfirmed state, does not start latest, releases lock', () => {
  const c = env(); const b = setUpBook(c); c.pub = pubOf('g1'); c.flushFails = true;
  const L = JSON.stringify(b.getSheetByName('latest').g);
  assert.throws(() => c.hasFearSheetWrite(), /flush-failed:history.*미확인/);
  assert.equal(JSON.stringify(b.getSheetByName('latest').g), L);
  assert.equal(c.log.filter(x => x[0] === 'setValues' && x[1] === 'latest').length, 0);
  assert.equal(c.log.at(-1)[0], 'releaseLock');
});

// ---------- 쓰기: history 보존·완전성 ----------
test('existing history rows are preserved; only core rows appended; formats only on new cells below last row', () => {
  const c = env(); const b = setUpBook(c); c.pub = pubOf('g2');
  const h = b.getSheetByName('history');
  h.g[1] = ['2026-11-01 06:30', '2026-10-31T21:00:00.000Z', 'g0', 'KR', 1, 6800, -1, 1, 'KRW', '2026-11-01', 's', '판단 보류'];
  const before = JSON.stringify(h.g.slice(0, 2));
  c.hasFearSheetWrite();
  assert.equal(JSON.stringify(h.g.slice(0, 2)), before);
  assert.equal(h.g.length, 4);
  assert.deepEqual(h.g.slice(2).map(r => [r[2], r[3], r[5]]), [['g2', 'KR', '006800'], ['g2', 'US', 'NVDA']]);
  assert.ok(!h.g.some(r => r.includes('PRIV')), 'extra scope never written');
  assert.ok(Object.keys(h.fmt).every(k => +k.split(',')[0] >= 3), 'no format change on existing rows');
  assert.equal(h.fmt['3,6'], '@'); assert.equal(h.fmt['4,10'], '@'); assert.equal(h.fmt['3,7'], undefined, 'numeric column stays numeric');
  assert.equal(c.log.filter(x => x[0] === 'format' && x[1] === 'latest').length, 0, 'write never formats latest');
});

test('history with only part of a generation (KR row only) stops as incomplete without changes', () => {
  const c = env(); const b = setUpBook(c); c.pub = pubOf('g1');
  b.getSheetByName('history').g[1] = ['2026-11-29 06:30', T2, 'g1', 'KR', 1, '006800', -30.12, 9000, 'KRW', '2026-11-27', SRCNAME, '판단 보류'];
  const before = snap(b);
  assert.throws(() => c.hasFearSheetWrite(), /history-incomplete:g1/);
  assert.deepEqual(mut(c.log), []); assert.equal(snap(b), before);
});

test('partial history write then retry: retry stops as incomplete (no silent skip, no duplicate)', () => {
  const c = env(); const b = setUpBook(c); c.pub = pubOf('g1');
  const h = b.getSheetByName('history'); h.failSet = { rows: 1 };
  assert.throws(() => c.hasFearSheetWrite(), /sheet-write-partial/);
  h.failSet = null;
  assert.throws(() => c.hasFearSheetWrite(), /history-incomplete:g1/);
  assert.equal(h.g.length, 2, 'only the partial row exists; nothing appended on retry');
  assert.equal(c.log.filter(x => x[0] === 'setValues' && x[1] === 'latest').length, 0);
});

test('write succeeded but response lost (history or latest): re-run completes without duplicates', () => {
  const c = env(); const b = setUpBook(c); c.pub = pubOf('g1');
  const h = b.getSheetByName('history'), L = b.getSheetByName('latest');
  h.failSet = 'after';
  assert.throws(() => c.hasFearSheetWrite(), /response-lost/);
  let r = c.hasFearSheetWrite();
  assert.equal(r.historyAppended, false); assert.equal(r.latestReplaced, true);
  assert.equal(h.g.length, 3);
  L.failSet = 'after'; c.pub = pubOf('g2', null, '2026-11-29T21:00:00.000Z');
  assert.throws(() => c.hasFearSheetWrite(), /response-lost/);
  r = c.hasFearSheetWrite();
  assert.equal(r.status, 'unchanged');
  assert.equal(h.g.length, 5);
  assert.equal(L.g[1][2], 'g2');
});

// ---------- 쓰기: latest 세대 순서 ----------
test('older generation re-delivered (g1 → g2 → g1): held, latest stays g2, history unchanged', () => {
  const c = env(); const b = setUpBook(c);
  c.pub = pubOf('g1', null, T1); c.hasFearSheetWrite();
  c.pub = pubOf('g2', null, T2); c.hasFearSheetWrite();
  const before = snap(b), n = c.log.length;
  c.pub = pubOf('g1', null, T1);
  const r = c.hasFearSheetWrite();
  assert.equal(r.status, 'held'); assert.equal(r.reason, 'older-generation');
  assert.equal(snap(b), before); assert.deepEqual(mut(c.log.slice(n)), []);
  assert.equal(b.getSheetByName('latest').g[1][2], 'g2');
  c.pub = pubOf('zzz-older', null, T1);   // ID sorting would put this "after"; real instant is older
  assert.equal(c.hasFearSheetWrite().status, 'held');
});

test('same time other generation, or same generation other time, is a conflict; nothing written', () => {
  for (const p of [pubOf('g9', null, T2), pubOf('g2', null, '2026-11-29T21:00:00.000Z')]) {
    const c = env(); const b = setUpBook(c);
    c.pub = pubOf('g2', null, T2); c.hasFearSheetWrite();
    const before = snap(b), n = c.log.length; c.pub = p;
    assert.throws(() => c.hasFearSheetWrite(), /fear-sheet-conflict/);
    assert.equal(snap(b), before); assert.deepEqual(mut(c.log.slice(n)), []);
  }
});

test('same generation same content is unchanged even when the sheet turned B/J cells into Date objects', () => {
  const c = env(); const b = setUpBook(c); c.pub = pubOf('g1'); c.hasFearSheetWrite();
  const L = b.getSheetByName('latest'), h = b.getSheetByName('history');
  [L, h].forEach(s => s.g.slice(1).forEach(r => { if (r[1]) { r[1] = new Date(r[1]); r[9] = new Date(r[9] + 'T00:00:00+09:00'); } }));
  const before = snap(b), n = c.log.length;
  const r = c.hasFearSheetWrite();
  assert.equal(r.status, 'unchanged');
  assert.equal(snap(b), before); assert.deepEqual(mut(c.log.slice(n)), []);
});

test('same generation but different content in latest is a conflict', () => {
  const c = env(); const b = setUpBook(c); c.pub = pubOf('g1'); c.hasFearSheetWrite();
  b.getSheetByName('latest').g[1][7] = 1234;
  const before = snap(b);
  assert.throws(() => c.hasFearSheetWrite(), /same-generation-other-content/);
  assert.equal(snap(b), before);
});

test('unrecognized latest (mixed generations or no time) stops without changes', () => {
  const c = env(); const b = setUpBook(c); c.pub = pubOf('g1');
  const L = b.getSheetByName('latest');
  L.g[1] = ['t', T1, 'gA', 'KR', 1, '000001', -1, 1, 'KRW', 'd', SRCNAME, '판단 보류'];
  L.g[2] = ['t', T1, 'gB', 'KR', 2, '000002', -1, 1, 'KRW', 'd', SRCNAME, '판단 보류'];
  assert.throws(() => c.hasFearSheetWrite(), /latest-unrecognized/);
  assert.deepEqual(mut(c.log), []);
});

test('latest replaces only the fixed A1:L21 area in one write; injected failure keeps previous (fake atomic model)', () => {
  const c = env(); const b = setUpBook(c); const L = b.getSheetByName('latest');
  for (let i = 1; i <= 14; i++) L.g[i] = ['old', T1, 'g0', 'US', i, 'T' + i, -1, 1, 'USD', '2026-11-26', SRCNAME, '판단 보류'];
  const before = JSON.stringify(L.g), fmtBefore = JSON.stringify(L.fmt);
  c.pub = pubOf('g1'); L.failSet = 'all';
  assert.throws(() => c.hasFearSheetWrite(), /sheet-write-failed/);
  assert.equal(JSON.stringify(L.g), before); assert.equal(JSON.stringify(L.fmt), fmtBefore, 'latest formats never changed by write');
  assert.equal(c.log.filter(x => x[0] === 'clearContents').length, 0);
  assert.equal(c.log.at(-1)[0], 'releaseLock');
  L.failSet = null;
  c.hasFearSheetWrite();   // history already complete for g1 → only latest
  const sv = c.log.filter(x => x[0] === 'setValues' && x[1] === 'latest').at(-1);
  assert.deepEqual(sv.slice(2), [1, 1, 21, 12]);
  assert.equal(L.getLastRow(), 3); assert.deepEqual(L.g[0], H);
});

test('no candidates: latest shows full-width notice row, history unchanged; re-run unchanged', () => {
  const c = env(); const b = setUpBook(c); c.pub = pubOf('g1', []);
  const r = c.hasFearSheetWrite();
  assert.equal(r.historyAppended, false);
  const L = b.getSheetByName('latest');
  assert.equal(L.g[1].length, H.length); assert.match(L.g[1][11], /후보 없음/);
  assert.equal(b.getSheetByName('history').g.length, 1);
  assert.equal(c.hasFearSheetWrite().status, 'unchanged');
});

test('not-published returns without writes; invalid summary throws before writes', () => {
  const c = env(); setUpBook(c); c.pub = null;
  assert.equal(c.hasFearSheetWrite().status, 'not-published');
  c.pub = { generation: 7, items: [] };
  assert.throws(() => c.hasFearSheetWrite(), /invalid-summary/);
  assert.deepEqual(mut(c.log), []);
});

test('unsafe text values are held before any write (fake validator)', () => {
  const bad = [
    [pubOf('=1+1'), /unsafe-value:generation/],
    [pubOf('g1', [item('US', 'NVDA', -1, { source: '=HYPERLINK("x")' })]), /unsafe-value:source/],
    [pubOf('g1', [item('US', 'NVDA', -1, { currency: 'KRW' })]), /unsafe-value:currency/],
    [pubOf('g1', [item('US', 'NVDA', -1, { asOf: '+2026' })]), /unsafe-value:asOf/],
    [pubOf('g1', [item('US', 'NVDA', -1, { opinion: '매수' })]), /unsafe-value:opinion/],
    [pubOf('g1', [item('KR', '6800', -1)]), /unsafe-value:ticker/],
    [pubOf('g1', [item('US', 'NVDA', NaN)]), /unsafe-value:drawdownPct/],
    [Object.assign(pubOf('g1'), { generatedAt: '=NOW()' }), /unsafe-value:generatedAt/],
  ];
  for (const [p, re] of bad) {
    const c = env(); const b = setUpBook(c); c.pub = p; const before = snap(b);
    assert.throws(() => c.hasFearSheetWrite(), re);
    assert.deepEqual(mut(c.log), []); assert.equal(snap(b), before);
  }
});

// ---------- 실제 validator와 결합한 합성 fixture ----------
function realSummary(gen, refs) {
  const now = Date.now(), genAt = new Date(now - 3600e3).toISOString(), asOf = new Date(now - 86400e3).toISOString().slice(0, 10);
  const src = { url: 'https://example.invalid/list', asOf: '2026-11-01', version: 'synthetic' };
  const kr = Array.from({ length: 201 }, (_, i) => String(100000 + i)), us = Array.from({ length: 200 }, (_, i) => 'U' + i);
  kr[0] = '006800'; us[0] = 'NVDA';
  const per = { value: null, excessPct: null, benchmarkReturn: null };
  const items = kr.map(t => ['KR', t]).concat(us.map(t => ['US', t])).map(([market, ticker]) => {
    const ref = refs[market + ':' + ticker];
    const base = { market, ticker, scope: 'core', status: 'missing', opinion: '판단 보류', reason: '가격 자료 없음', signalHold: true };
    return ref ? Object.assign(base, { status: 'reference', asOf, price: market === 'KR' ? 9000 : 100, currency: market === 'KR' ? 'KRW' : 'USD', source: SRCNAME, adjustment: 'unverified', latestness: 'unconfirmed', returns: { 1: per, 3: per, 6: per, '12': { value: null, excessPct: null } } }, ref) : base;
  });
  const reference = items.filter(r => r.status === 'reference').length;
  return { schema: Screen.VERSION, generation: gen, generatedAt: genAt, coreCount: 401, total: items.length, referenceCount: reference, missingCount: items.length - reference, staleCount: 0, complete: false, sources: [{ group: 'kospi200', source: src, expectedConstituents: 201, complete: true }, { group: 'us200', source: src, expectedConstituents: 200, complete: true }], items, buyCandidates: [], signalHold: true };
}

test('real validateSummary + rank: safe synthetic summary writes; KR ticker keeps leading zero as text', () => {
  const c = env({ real: true }); const b = setUpBook(c);
  c.pub = realSummary('6f1c2d9e-0000-4000-8000-000000000001', { 'KR:006800': { drawdownPct: -30 }, 'US:NVDA': { drawdownPct: -12.456 } });
  assert.doesNotThrow(() => Screen.validateSummary(c.pub, Date.now()));
  assert.equal(c.hasFearSheetWrite().status, 'written');
  const h = b.getSheetByName('history');
  assert.deepEqual(h.g.slice(1).map(r => [r[3], r[5], r[6], r[10]]), [['KR', '006800', -30, SRCNAME], ['US', 'NVDA', -12.46, SRCNAME]]);
  assert.equal(h.fmt['2,6'], '@');
});

test('real validator accepts formula-like generation/source, but the sheet writer holds them before any write', () => {
  const cases = [
    [realSummary('=1+1', { 'US:NVDA': { drawdownPct: -1 } }), /unsafe-value:generation/],
    [realSummary('g-ok', { 'US:NVDA': { drawdownPct: -1, source: '=IMPORTXML("https://example.invalid","//a")' } }), /unsafe-value:source/],
    [realSummary('g-ok', { 'US:NVDA': { drawdownPct: -1, currency: '@x' } }), /unsafe-value:currency/],
  ];
  for (const [p, re] of cases) {
    assert.doesNotThrow(() => Screen.validateSummary(p, Date.now()), 'real validator alone does not catch this');
    const c = env({ real: true }); const b = setUpBook(c); c.pub = p; const before = snap(b);
    assert.throws(() => c.hasFearSheetWrite(), re);
    assert.deepEqual(mut(c.log), []); assert.equal(snap(b), before);
  }
});

// ---------- 기타 ----------
test('pad report is read-only', () => {
  const c = env(); const b = setUpBook(c);
  b.getSheetByName('history').g[1] = ['t', 'x', 'g0', 'KR', 1, 6800, -1, 1, 'KRW', 'd', 's', '판단 보류'];
  b.getSheetByName('history').g[2] = ['t', 'x', 'g0', 'KR', 2, '005930', -1, 1, 'KRW', 'd', 's', '판단 보류'];
  assert.deepEqual(JSON.parse(JSON.stringify(c.hasFearSheetPadKrReport())), { latest: 0, history: 1 });
  assert.deepEqual(mut(c.log), []);
  assert.equal(b.getSheetByName('history').g[1][5], 6800);
});

test('source: no destructive calls; write path never touches triggers/creation/latest formats; setup never deletes triggers', () => {
  assert.doesNotMatch(SRC, /deleteSheet|clearContents|clear\(\)|deleteRow|appendRow|deleteTrigger/);
  const w = SRC.slice(SRC.indexOf('function hasFearSheetWriteLocked_'));
  assert.doesNotMatch(w, /SpreadsheetApp\.create|insertSheet|ScriptApp|setProperty/);
  assert.doesNotMatch(w, /latest[^;\n]*setNumberFormat|hasFearSheetTextFormat_\(latest/);
  const setup = SRC.slice(SRC.indexOf('function hasFearSheetSetup()'), SRC.indexOf('function hasFearSheetOpen_'));
  assert.doesNotMatch(setup, /hasFearSheetWrite\(\)/);
  assert.match(setup, /getScriptLock/);
});
