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
  const g = [], fmt = {}, formulas = {}, notes = {}, merges = [];
  const lastRow = () => { for (let r = g.length - 1; r >= 0; r--) if (g[r] && g[r].some(v => v !== '' && v != null)) return r + 1; return 0; };
  const lastCol = () => { let m = 0; g.forEach(row => row && row.forEach((v, c) => { if (v !== '' && v != null) m = Math.max(m, c + 1); })); return m; };
  const s = {
    name, g, fmt, formulas, notes, merges, failSet: null, readFail: null,   // failSet: 'all' | {rows:k} | 'after'
    getName: () => name, getLastRow: lastRow, getLastColumn: lastCol,
    getRange(r, c, nr, nc) {
      if (typeof r === 'string') throw Error('a1-not-supported-in-fake:' + r);
      nr = nr || 1; nc = nc || 1;
      const rd = kind => { if (s.readFail && s.readFail(r, c, nr, nc, kind)) throw Error('sheet-read-failed'); };
      const each = f => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => f(r + i, c + j)));
      return {
        getValues: () => { rd('values'); return each((R, C) => ((g[R - 1] || [])[C - 1] ?? '')); },
        getFormulas: () => { rd('formulas'); return each((R, C) => formulas[R + ',' + C] || ''); },
        getNotes: () => { rd('notes'); return each((R, C) => notes[R + ',' + C] || ''); },
        // 실제 getMergedRanges처럼 범위와 겹치는(일부만 걸쳐도) 병합을 돌려준다. 병합 {r,c,nr?,nc?}
        getMergedRanges: () => { rd('merges'); return merges.filter(m => m.r < r + nr && m.r + (m.nr || 1) > r && m.c < c + nc && m.c + (m.nc || 1) > c); },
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
  h.g[1] = ['2026-11-01 06:30', '2026-10-31T21:00:00.000Z', 'g0', 'KR', 1, 6800, -1, 1, 'KRW', '2026-11-01', 's', '판단 보류'];   // 과거 legacy 행(앞 0 유실·다른 출처)
  // legacy 행만 있고 latest가 비어 있으면 미확정 세대로 보고 중단(자동 이행 없음)
  assert.throws(() => c.hasFearSheetWrite(), /pending-generation:g0/);
  assert.deepEqual(mut(c.log), []);
  // latest가 history로 뒷받침되는 정상 상태(gB)라면 과거 legacy 행은 순서 판단에만 쓰이고 그대로 보존
  h.g[1][1] = '2026-10-30T21:00:00.000Z';
  const gb = [['2026-11-28 06:30', T1, 'gB', 'KR', 1, '006800', -30.12, 9000, 'KRW', '2026-11-27', SRCNAME, '판단 보류'], ['2026-11-28 06:30', T1, 'gB', 'US', 1, 'NVDA', -12.5, 100, 'USD', '2026-11-27', SRCNAME, '판단 보류']];
  h.g[2] = gb[0].slice(); h.g[3] = gb[1].slice();
  const L0 = b.getSheetByName('latest'); L0.g[1] = gb[0].slice(); L0.g[2] = gb[1].slice();
  c.pub = pubOf('g2');
  const before = JSON.stringify(h.g.slice(0, 4));
  c.hasFearSheetWrite();
  assert.equal(JSON.stringify(h.g.slice(0, 4)), before);
  assert.equal(h.g.length, 6);
  h.g.splice(2, 2);   // 아래 검사는 추가된 행 기준
  assert.deepEqual(h.g.slice(2).map(r => [r[2], r[3], r[5]]), [['g2', 'KR', '006800'], ['g2', 'US', 'NVDA']]);
  assert.ok(!h.g.some(r => r.includes('PRIV')), 'extra scope never written');
  assert.ok(Object.keys(h.fmt).every(k => +k.split(',')[0] >= 5), 'no format change on existing rows');
  assert.equal(h.fmt['5,6'], '@'); assert.equal(h.fmt['6,10'], '@'); assert.equal(h.fmt['5,7'], undefined, 'numeric column stays numeric');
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
  const f0 = frozen(c, b);   // R6: history 기록 뒤 응답 유실 → 같은 원본 재실행도 자동 복구 안 함(원본 완전성 입증 불가)
  assert.throws(() => c.hasFearSheetWrite(), /recovery-required:g1/);
  assertFrozen(c, b, f0);
  assert.equal(h.g.length, 3, 'no duplicate history rows');
  h.g.splice(1); c.hasFearSheetWrite();   // 수동 복구(미확정 행 제거) 뒤 정상 기록
  let r;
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
  assert.throws(() => c.hasFearSheetWrite(), /latest-not-backed:g1/);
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
  c.pub = pubOf('g0', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => item('US', 'T' + String.fromCharCode(64 + i), -i))
    .concat([1, 2, 3].map(i => item('KR', '00000' + i, -i))), T1);
  assert.equal(c.hasFearSheetWrite().status, 'written');
  assert.equal(L.getLastRow(), 14);
  const before = JSON.stringify(L.g), fmtBefore = JSON.stringify(L.fmt);
  c.pub = pubOf('g1'); L.failSet = 'all';
  assert.throws(() => c.hasFearSheetWrite(), /sheet-write-failed/);
  assert.equal(JSON.stringify(L.g), before); assert.equal(JSON.stringify(L.fmt), fmtBefore, 'latest formats never changed by write');
  assert.equal(c.log.filter(x => x[0] === 'clearContents').length, 0);
  assert.equal(c.log.at(-1)[0], 'releaseLock');
  L.failSet = null;
  const f0 = frozen(c, b);
  assert.throws(() => c.hasFearSheetWrite(), /recovery-required:g1/, 'R6: history-only g1 is not auto-recovered');
  assertFrozen(c, b, f0);
  const h = b.getSheetByName('history');   // 사람이 미확정 g1 history 행을 확인·제거(수동 복구 절차 모사) → 같은 원본 재실행은 새로 기록
  h.g.splice(h.g.findIndex(r => r && r[2] === 'g1'));
  assert.equal(c.hasFearSheetWrite().status, 'written');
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

// ---------- P2-R4: history만 앞선 미확정 세대 ----------
const T3 = '2026-11-29T21:00:00.000Z', T2b = '2026-11-28T10:00:00.000Z', T4 = '2026-11-30T21:00:00.000Z';
function frozen(c, b) { return { s: snap(b), n: c.log.length, t: c.triggers.length, p: JSON.stringify(c.props) }; }
function assertFrozen(c, b, f) {
  assert.equal(snap(b), f.s); assert.deepEqual(mut(c.log.slice(f.n)), []);
  assert.equal(c.triggers.length, f.t); assert.equal(JSON.stringify(c.props), f.p);
}

test('R4 g1 → g3 (history ok, latest failed) → g2 within validity: stopped, not written over g3', () => {
  const c = env(); const b = setUpBook(c); const L = b.getSheetByName('latest');
  c.pub = pubOf('g1', null, T1); c.hasFearSheetWrite();
  c.pub = pubOf('g3', null, T3); L.failSet = 'all';
  assert.throws(() => c.hasFearSheetWrite(), /sheet-write-failed/);
  L.failSet = null;
  assert.equal(L.g[1][2], 'g1');
  const f = frozen(c, b);
  c.pub = pubOf('g2', null, T2b);
  assert.throws(() => c.hasFearSheetWrite(), /pending-generation:g3/);
  assertFrozen(c, b, f);
  c.pub = pubOf('g4', null, T4);   // 더 새 세대도 미확정 g3를 건너뛰지 않음
  assert.throws(() => c.hasFearSheetWrite(), /pending-generation:g3/);
  assertFrozen(c, b, f);
  c.pub = pubOf('g3', null, T3);   // R6: 같은 원본 재실행도 자동 복구 안 함 — 명시적 복구 필요로 중단
  assert.throws(() => c.hasFearSheetWrite(), /recovery-required:g3/);
  assertFrozen(c, b, f);
  assert.equal(L.g[1][2], 'g1'); assert.equal(b.getSheetByName('history').g.length, 5);
});

test('R4 g1 → g3 (history partly written) → g4: stopped; g3 same source re-run stops as incomplete', () => {
  const c = env(); const b = setUpBook(c); const h = b.getSheetByName('history');
  c.pub = pubOf('g1', null, T1); c.hasFearSheetWrite();
  c.pub = pubOf('g3', null, T3); h.failSet = { rows: 1 };
  assert.throws(() => c.hasFearSheetWrite(), /sheet-write-partial/);
  h.failSet = null;
  const f = frozen(c, b);
  c.pub = pubOf('g4', null, T4);
  assert.throws(() => c.hasFearSheetWrite(), /pending-generation:g3/);
  assertFrozen(c, b, f);
  c.pub = pubOf('g3', null, T3);
  assert.throws(() => c.hasFearSheetWrite(), /history-incomplete:g3/);
  assertFrozen(c, b, f);
  // 한계(보고서 명시): 같은 세대·같은 시각인데 원본 자체가 남은 일부 행과 똑같이 짧다면 기존 형식으로는 구분 불가 — 새 메타데이터는 승인 후에만.
});

test('R4 g3 pending with other time for the same generation, and empty latest with first-run history, are distinguished', () => {
  const c = env(); const b = setUpBook(c); const L = b.getSheetByName('latest');
  c.pub = pubOf('g1', null, T1); L.failSet = 'all';
  assert.throws(() => c.hasFearSheetWrite(), /sheet-write-failed/);   // history만 기록, latest 빈 상태
  L.failSet = null;
  const f = frozen(c, b);
  c.pub = pubOf('g1', null, T2);
  assert.throws(() => c.hasFearSheetWrite(), /same-generation-other-time/);
  c.pub = pubOf('g0', null, '2026-11-26T21:00:00.000Z');
  assert.throws(() => c.hasFearSheetWrite(), /pending-generation:g1/);
  assertFrozen(c, b, f);
  c.pub = pubOf('g1', null, T1);   // R6: history-only 최초 기록도 자동 복구 안 함
  assert.throws(() => c.hasFearSheetWrite(), /recovery-required:g1/);
  assertFrozen(c, b, f);
  assert.equal(L.getLastRow(), 1);
});

test('R4 delayed/failed latest flush: unconfirmed error, then re-run sees latest written and is unchanged', () => {
  const c = env(); const b = setUpBook(c);
  c.pub = pubOf('g1', null, T1);
  let n = 0; const flush = c.SpreadsheetApp.flush;
  c.SpreadsheetApp.flush = () => { if (++n === 2) throw Error('flush-timeout'); return flush(); };
  assert.throws(() => c.hasFearSheetWrite(), /flush-failed:latest.*미확인/);
  assert.equal(c.log.at(-1)[0], 'releaseLock');
  c.SpreadsheetApp.flush = flush;
  assert.equal(c.hasFearSheetWrite().status, 'unchanged');
  c.pub = pubOf('g2', null, T2);
  assert.equal(c.hasFearSheetWrite().status, 'written');
});

test('R4 latest partly written (rows of new generation mixed with old): unrecognized, nothing changed', () => {
  const c = env(); const b = setUpBook(c); const L = b.getSheetByName('latest');
  c.pub = pubOf('g1', null, T1); c.hasFearSheetWrite();
  c.pub = pubOf('g2', null, T2); L.failSet = { rows: 2 };   // 머리글+1행만 써짐 → g2 KR + g1 US
  assert.throws(() => c.hasFearSheetWrite(), /sheet-write-partial/);
  L.failSet = null;
  const f = frozen(c, b);
  assert.throws(() => c.hasFearSheetWrite(), /latest-unrecognized/);
  assertFrozen(c, b, f);
});

test('R4 empty latest and empty history: first write; no-candidate latest newer than history is normal', () => {
  const c = env(); const b = setUpBook(c);
  c.pub = pubOf('g1', null, T1); assert.equal(c.hasFearSheetWrite().status, 'written');
  c.pub = pubOf('g2', [], T2); assert.equal(c.hasFearSheetWrite().status, 'written');
  assert.match(b.getSheetByName('latest').g[1][11], /후보 없음/);
  c.pub = pubOf('g1', null, T1); assert.equal(c.hasFearSheetWrite().status, 'held');
  c.pub = pubOf('g3', null, T3); assert.equal(c.hasFearSheetWrite().status, 'written');
  assert.equal(b.getSheetByName('history').g.length, 5);
});

// ---------- P2-R5: 기존 latest·history가 관리 데이터인지 ----------
test('R5 human edits in latest (L memo, H correction) then g2: stopped, edits preserved', () => {
  for (const edit of [L => { L.g[1][11] = '내 메모'; }, L => { L.g[1][7] = 9100; }, L => { L.g[2][5] = 'NVDA '; }]) {
    const c = env(); const b = setUpBook(c); const L = b.getSheetByName('latest');
    c.pub = pubOf('g1', null, T1); c.hasFearSheetWrite();
    edit(L);
    const f = frozen(c, b);
    c.pub = pubOf('g2', null, T2);
    assert.throws(() => c.hasFearSheetWrite(), /latest-(not-backed|unrecognized)/);
    assertFrozen(c, b, f);
  }
});

test('R5 latest structure: bad rank, >10 per market, US before KR, value after blank row, non-text ticker → stopped', () => {
  const row = (m, rk, tk, gen) => ['2026-11-28 06:30', T1, gen || 'g0', m, rk, tk, -1, 1, m === 'KR' ? 'KRW' : 'USD', '2026-11-27', SRCNAME, '판단 보류'];
  const cases = [
    [row('KR', 2, '000001')],
    Array.from({ length: 11 }, (_, i) => row('US', i + 1, 'T' + String.fromCharCode(65 + i))),
    [row('US', 1, 'NVDA'), row('KR', 1, '000001')],
    [row('KR', 1, '000001'), null, row('KR', 2, '000002')],
    [Object.assign(row('KR', 1, 'x'), { 5: 6800 })],
    [Object.assign(row('KR', 1, '000001'), { 4: '1' })],
  ];
  for (const rows of cases) {
    const c = env(); const b = setUpBook(c); const L = b.getSheetByName('latest'), h = b.getSheetByName('history');
    rows.forEach((r, i) => { L.g[i + 1] = r ? r.slice() : Array(12).fill(''); if (r) h.g.push(r.slice()); });
    c.pub = pubOf('g1', null, T2);
    const f = frozen(c, b);
    assert.throws(() => c.hasFearSheetWrite(), /latest-unrecognized/);
    assertFrozen(c, b, f);
  }
});

test('R5 legacy latest without history (e.g. 14 US rows) is not accepted as previous latest', () => {
  const c = env(); const b = setUpBook(c); const L = b.getSheetByName('latest');
  for (let i = 1; i <= 10; i++) L.g[i] = ['2026-11-26 06:30', T1, 'g0', 'US', i, 'T' + String.fromCharCode(64 + i), -1, 1, 'USD', '2026-11-26', SRCNAME, '판단 보류'];
  c.pub = pubOf('g1');
  const f = frozen(c, b);
  assert.throws(() => c.hasFearSheetWrite(), /latest-not-backed:g0/);
  assertFrozen(c, b, f);
  for (let i = 11; i <= 14; i++) L.g[i] = ['2026-11-26 06:30', T1, 'g0', 'US', i, 'T' + String.fromCharCode(64 + i), -1, 1, 'USD', '2026-11-26', SRCNAME, '판단 보류'];
  assert.throws(() => c.hasFearSheetWrite(), /latest-unrecognized/);
});

test('R5 history evidence with a formula showing the expected value is not accepted (recovery and backing)', () => {
  // 복구 근거: g1 history만 있고 H열이 수식
  const c = env(); const b = setUpBook(c); const L = b.getSheetByName('latest'), h = b.getSheetByName('history');
  c.pub = pubOf('g1', null, T1); L.failSet = 'all';
  assert.throws(() => c.hasFearSheetWrite(), /sheet-write-failed/);
  L.failSet = null; h.formulas['2,8'] = '=9000';
  const f = frozen(c, b);
  assert.throws(() => c.hasFearSheetWrite(), /formula-in-history:g1/);
  assertFrozen(c, b, f);
  // 대조 근거: latest g1 정상 기록 후 history g1에 수식
  const d = env(); const e = setUpBook(d);
  d.pub = pubOf('g1', null, T1); d.hasFearSheetWrite();
  e.getSheetByName('history').formulas['3,7'] = '=-12.5';
  d.pub = pubOf('g2', null, T2);
  const g = frozen(d, e);
  assert.throws(() => d.hasFearSheetWrite(), /formula-in-history:g1/);
  assertFrozen(d, e, g);
  // 무관한 과거 행의 수식은 손대지 않고 진행(순서 판단에만 사용)
  const x = env(); const y = setUpBook(x); const yh = y.getSheetByName('history');
  yh.g[1] = ['2026-11-01 06:30', '2026-10-31T21:00:00.000Z', 'gOld', 'KR', 1, '000001', -1, 1, 'KRW', '2026-11-01', SRCNAME, '판단 보류'];
  yh.formulas['2,8'] = '=1';
  x.pub = pubOf('gOld2', null, '2026-11-01T21:00:00.000Z');
  assert.throws(() => x.hasFearSheetWrite(), /pending-generation:gOld/, 'latest empty with history → pending, still stops');
});

test('R5 latest no-candidate row with same-generation history, notes or merges in latest, unreadable history row → stopped', () => {
  const cases = [
    (c, b) => { c.pub = pubOf('g1', [], T1); c.hasFearSheetWrite(); b.getSheetByName('history').g[1] = ['2026-11-28 06:30', T1, 'g1', 'KR', 1, '006800', -30.12, 9000, 'KRW', '2026-11-27', SRCNAME, '판단 보류']; return /latest-not-backed:g1/; },
    (c, b) => { c.pub = pubOf('g1', null, T1); c.hasFearSheetWrite(); b.getSheetByName('latest').notes['2,12'] = '확인함'; return /note-in-managed-area/; },
    (c, b) => { c.pub = pubOf('g1', null, T1); c.hasFearSheetWrite(); b.getSheetByName('latest').merges.push({ r: 5, c: 1 }); return /merge-in-managed-area/; },
    (c, b) => { c.pub = pubOf('g1', null, T1); c.hasFearSheetWrite(); b.getSheetByName('history').g[1][1] = '어제'; return /history-unrecognized:row2/; },
    (c, b) => { c.pub = pubOf('g1', null, T1); c.hasFearSheetWrite(); b.getSheetByName('latest').g[1][0] = '내가 고침'; return /latest-unrecognized/; },
  ];
  for (const k of cases) {
    const c = env(); const b = setUpBook(c); const re = k(c, b);
    c.pub = pubOf('g2', null, T2);
    const f = frozen(c, b);
    assert.throws(() => c.hasFearSheetWrite(), re);
    assertFrozen(c, b, f);
  }
});

test('R5 regressions: managed rows, no-candidate, Date-normalized B/J all continue normally', () => {
  const c = env(); const b = setUpBook(c);
  c.pub = pubOf('g1', null, T1); c.hasFearSheetWrite();
  const L = b.getSheetByName('latest'), h = b.getSheetByName('history');
  [L, h].forEach(s => s.g.slice(1).forEach(r => { if (r[1]) { r[1] = new Date(r[1]); r[9] = new Date(r[9] + 'T00:00:00+09:00'); } }));
  c.pub = pubOf('g2', [], T2); assert.equal(c.hasFearSheetWrite().status, 'written');
  c.pub = pubOf('g3', null, T3); assert.equal(c.hasFearSheetWrite().status, 'written');
  assert.equal(L.g[1][2], 'g3'); assert.equal(h.g.length, 5);
});

// ---------- P2-R6: 미확정 history 자동 복구 금지 ----------
test('R6 KR+US 2 rows → only KR written → same generation/time shrunk source (KR only): not recovered, nothing changed', () => {
  const c = env(); const b = setUpBook(c); const h = b.getSheetByName('history'), L = b.getSheetByName('latest');
  c.pub = pubOf('g1', null, T1); c.hasFearSheetWrite();
  c.pub = pubOf('g3', null, T3); h.failSet = { rows: 1 };   // g3 KR 1행만 기록 후 장애
  assert.throws(() => c.hasFearSheetWrite(), /sheet-write-partial/);
  h.failSet = null;
  const f = frozen(c, b);
  c.pub = pubOf('g3', [item('KR', '006800', -30.123)], T3);   // 같은 세대·시각인데 KR 1행만 있는 축소 원본 → 내용 일치
  assert.throws(() => c.hasFearSheetWrite(), /recovery-required:g3/);
  assertFrozen(c, b, f);
  c.pub = pubOf('g3', null, T3);   // 당초 2행 원본 재실행은 내용 불일치
  assert.throws(() => c.hasFearSheetWrite(), /history-incomplete:g3/);
  assertFrozen(c, b, f);
  assert.equal(L.g[1][2], 'g1');
  assert.ok(!c.log.slice(f.n).some(x => x[0] === 'flush'), 'no success flush / report');
});

test('R6 no-candidate generation: latest write failure leaves no durable record; retry is a fresh write (documented limit)', () => {
  const c = env(); const b = setUpBook(c); const h = b.getSheetByName('history'), L = b.getSheetByName('latest');
  c.pub = pubOf('g1', null, T1); c.hasFearSheetWrite();
  c.pub = pubOf('g2', [], T2); L.failSet = 'all';
  assert.throws(() => c.hasFearSheetWrite(), /sheet-write-failed/);
  L.failSet = null;
  assert.equal(h.g.length, 3, 'no history row for no-candidate generation');
  assert.equal(L.g[1][2], 'g1', 'latest still previous generation (fake atomic model)');
  const r = c.hasFearSheetWrite();   // 부분 상태가 남지 않았으므로 복구가 아니라 새 기록
  assert.equal(r.status, 'written'); assert.equal(r.historyAppended, false);
  assert.match(L.g[1][11], /후보 없음/);
  assert.equal(c.hasFearSheetWrite().status, 'unchanged');
});

test('R6 regressions: normal first write, next generations, confirmed same-generation re-run unchanged', () => {
  const c = env(); const b = setUpBook(c);
  c.pub = pubOf('g1', null, T1); assert.equal(c.hasFearSheetWrite().status, 'written');
  assert.equal(c.hasFearSheetWrite().status, 'unchanged');
  c.pub = pubOf('g2', null, T2); assert.equal(c.hasFearSheetWrite().status, 'written');
  c.pub = pubOf('g3', [], T3); assert.equal(c.hasFearSheetWrite().status, 'written');
  c.pub = pubOf('g4', null, T4); assert.equal(c.hasFearSheetWrite().status, 'written');
  assert.equal(b.getSheetByName('history').g.length, 7);
});

// ---------- P2-R7: 기록시각/타입, 빈 탭 설정 사전검사 ----------
test('R7 latest A2 changed to another valid time, or A differs within latest → g2 stopped, nothing changed', () => {
  for (const edit of [L => { L.g[1][0] = '2026-11-28 07:45'; L.g[2][0] = '2026-11-28 07:45'; }, L => { L.g[2][0] = '2026-11-28 07:45'; }]) {
    const c = env(); const b = setUpBook(c); const L = b.getSheetByName('latest');
    c.pub = pubOf('g1', null, T1); c.hasFearSheetWrite();
    edit(L);
    c.pub = pubOf('g2', null, T2);
    const f = frozen(c, b);
    assert.throws(() => c.hasFearSheetWrite(), /latest-not-backed:g1|latest-unrecognized/);
    assertFrozen(c, b, f);
  }
});

test('R7 retry stamp is separate from content: same generation later run with new A stamp stays unchanged', () => {
  const c = env(); const b = setUpBook(c);
  c.pub = pubOf('g1', null, T1); c.hasFearSheetWrite();
  const fmt = c.Utilities.formatDate;   // 다음 실행은 다른 기록시각을 만든다
  c.Utilities.formatDate = (d, tz, p) => p === 'yyyy-MM-dd' ? fmt(d, tz, p) : '2026-11-29 09:00';
  const f = frozen(c, b);
  assert.equal(c.hasFearSheetWrite().status, 'unchanged');
  assertFrozen(c, b, f);
});

test('R7 numeric generation in latest or history (123 vs "123") is stopped', () => {
  const c = env(); const b = setUpBook(c);
  c.pub = pubOf('123', null, T1); c.hasFearSheetWrite();
  b.getSheetByName('latest').g.slice(1, 3).forEach(r => { r[2] = 123; });
  c.pub = pubOf('g2', null, T2);
  let f = frozen(c, b);
  assert.throws(() => c.hasFearSheetWrite(), /latest-unrecognized/);
  assertFrozen(c, b, f);
  const d = env(); const e = setUpBook(d);
  d.pub = pubOf('123', null, T1); d.hasFearSheetWrite();
  e.getSheetByName('history').g[1][2] = 123;
  d.pub = pubOf('g2', null, T2);
  f = frozen(d, e);
  assert.throws(() => d.hasFearSheetWrite(), /history-unrecognized:row2/);
  assertFrozen(d, e, f);
});

test('R7 setup: empty existing latest/history with only notes, merges or formulas stops before any change', () => {
  const cases = [
    b => { b.getSheetByName('latest').notes['3,2'] = '메모'; return /note-in-managed-area:latest/; },
    b => { b.getSheetByName('latest').merges.push({ r: 1, c: 1 }); return /merge-in-managed-area:latest/; },
    b => { b.getSheetByName('history').notes['1,1'] = '메모'; return /note-in-managed-area:history/; },
    b => { b.getSheetByName('history').merges.push({ r: 1, c: 3 }); return /merge-in-managed-area:history/; },
    b => { b.getSheetByName('latest').formulas['5,5'] = '=""'; return /formula-in-managed-area:latest/; },
  ];
  for (const k of cases) {
    const c = env(); const b = setUpBook(c, null, true);
    ['latest', 'history'].forEach(n => { b.getSheetByName(n).g.length = 0; });
    const re = k(b), f = frozen(c, b);
    assert.throws(() => c.hasFearSheetSetup(), re);
    assertFrozen(c, b, f);
    assert.equal(c.triggers.length, 0);
  }
  const c = env(); const b = setUpBook(c, null, true);   // 회귀: 메모·병합 없는 빈 탭은 정상 설정
  ['latest', 'history'].forEach(n => { b.getSheetByName(n).g.length = 0; });
  assert.equal(c.hasFearSheetSetup().status, 'ready');
  assert.deepEqual(b.getSheetByName('latest').g, [H]);
});

// ---------- P2-R8: history 추가 대상의 값 없는 메모·병합·수식 보호 ----------
test('R8 g1 then note/merge/blank formula/read failure in history append target → g2 stopped before any change', () => {
  const cases = [
    h => { h.notes['4,1'] = '메모'; return /history-target-not-empty:note:row4/; },
    h => { h.notes['5,6'] = '메모'; return /history-target-not-empty:note:row4/; },
    h => { h.merges.push({ r: 3, c: 2, nr: 2, nc: 2 }); return /history-target-not-empty:merge:row4/; },   // 3행에서 시작해 대상 4행에 걸침
    h => { h.merges.push({ r: 5, c: 12, nr: 1, nc: 1 }); return /history-target-not-empty:merge:row4/; },
    h => { h.formulas['4,3'] = '=""'; return /history-target-not-empty:formula:row4/; },
    h => { h.readFail = (r, c, nr, nc, k) => r === 4 && k === 'notes'; return /history-target-unreadable:row4/; },
    h => { h.readFail = (r, c, nr, nc, k) => r === 4 && k === 'merges'; return /history-target-unreadable:row4/; },
  ];
  for (const k of cases) {
    const c = env(); const b = setUpBook(c); const h = b.getSheetByName('history'), L = b.getSheetByName('latest');
    c.pub = pubOf('g1', null, T1); c.hasFearSheetWrite();
    assert.equal(h.getLastRow(), 3);
    const re = k(h);
    c.pub = pubOf('g2', null, T2);
    const f = frozen(c, b);
    assert.throws(() => c.hasFearSheetWrite(), re);
    assertFrozen(c, b, f);
    assert.ok(!c.log.slice(f.n).some(x => x[0] === 'flush'), 'no flush / success');
    assert.equal(L.g[1][2], 'g1');
    assert.equal(h.fmt['4,1'], undefined, 'target format untouched');
  }
});

test('R8 regressions: notes/merges outside append target untouched; normal next generation, unchanged, no-candidate', () => {
  const c = env(); const b = setUpBook(c); const h = b.getSheetByName('history');
  c.pub = pubOf('g1', null, T1); c.hasFearSheetWrite();
  h.notes['6,1'] = '아래쪽 메모'; h.merges.push({ r: 8, c: 1, nr: 1, nc: 3 }); h.notes['2,12'] = '과거 행 메모';
  c.pub = pubOf('g2', null, T2); assert.equal(c.hasFearSheetWrite().status, 'written');
  assert.equal(h.g[3][2], 'g2'); assert.equal(h.g[4][2], 'g2');
  assert.equal(h.notes['6,1'], '아래쪽 메모'); assert.equal(h.notes['2,12'], '과거 행 메모'); assert.equal(h.merges.length, 1);
  h.notes['6,1'] = '이제 대상 안';   // g2 뒤 다음 대상(6행)에 메모 → 같은 세대 재실행은 추가가 없어 그대로
  assert.equal(c.hasFearSheetWrite().status, 'unchanged');
  c.pub = pubOf('g3', [], T3); assert.equal(c.hasFearSheetWrite().status, 'written');   // 후보 없음은 history 추가 없음 → 검사 안 함
  c.pub = pubOf('g4', null, T4);
  assert.throws(() => c.hasFearSheetWrite(), /history-target-not-empty:note:row6/);
});

test('R8 source: append-target check precedes the first history format/write', () => {
  const w = SRC.slice(SRC.indexOf('function hasFearSheetWriteLocked_'));
  const i = w.indexOf('hasFearSheetCheckAppendTarget_('), j = w.indexOf('hasFearSheetTextFormat_(hist'), k = w.indexOf('hist.getRange(last + 1');
  assert.ok(i > 0 && i < j && j < k);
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
