'use strict';
// CR-FIN-P2: 곡소리 시트 원본 보호 — 가짜 Spreadsheet/Lock 합성 시험만(실제 시트·트리거·GAS 없음).
const { test } = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs');
const SRC = fs.readFileSync('gas/has-fear-sheet.gs', 'utf8');
const H = ['기록시각(KST)', '계산시각(UTC)', '세대', '시장', '순위', '티커', '하락률%', '가격', '통화', '가격기준일', '자료출처', '판단'];

function sheet(name, log) {
  const g = []; const fmt = [];
  const lastRow = () => { for (let r = g.length - 1; r >= 0; r--) if (g[r] && g[r].some(v => v !== '' && v != null)) return r + 1; return 0; };
  const lastCol = () => { let m = 0; g.forEach(row => row && row.forEach((v, c) => { if (v !== '' && v != null) m = Math.max(m, c + 1); })); return m; };
  const s = {
    name, g, fmt, failSet: false,
    getName: () => name, getLastRow: lastRow, getLastColumn: lastCol,
    getRange(r, c, nr, nc) {
      if (typeof r === 'string') throw Error('a1-not-supported-in-fake:' + r);
      nr = nr || 1; nc = nc || 1;
      return {
        getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => ((g[r - 1 + i] || [])[c - 1 + j] ?? ''))),
        getValue: () => ((g[r - 1] || [])[c - 1] ?? ''),
        setValues(v) {
          log.push(['setValues', name, r, c, nr, nc]);
          if (s.failSet) throw Error('sheet-write-failed');
          assert.equal(v.length, nr); v.forEach(row => assert.equal(row.length, nc));
          v.forEach((row, i) => { g[r - 1 + i] = g[r - 1 + i] || []; row.forEach((x, j) => { g[r - 1 + i][c - 1 + j] = x; }); });
        },
        setNumberFormat(f) { log.push(['format', name, r, c, nr, nc, f]); fmt.push([r, c, nr, nc, f]); },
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
    sheets, getId: () => id, getUrl: () => 'https://example.invalid/' + id,
    getSheetByName: n => sheets.find(s => s.name === n) || null,
    getSheets: () => sheets.slice(),
    insertSheet(n) { log.push(['insertSheet', n]); const s = sheet(n, log); sheets.push(s); return s; },
    deleteSheet(s) { log.push(['deleteSheet', s.name]); sheets.splice(sheets.indexOf(s), 1); },
  };
}
function pubOf(gen, items) {
  return { generation: gen, generatedAt: '2026-11-28T21:00:00.000Z', items: items || [
    { scope: 'core', market: 'KR', ticker: '006800', drawdownPct: -30.123, price: 9000, currency: 'KRW', asOf: '2026-11-28', source: 'x', opinion: '판단 보류' },
    { scope: 'core', market: 'US', ticker: 'NVDA', drawdownPct: -12.5, price: 100, currency: 'USD', asOf: '2026-11-27', source: 'y', opinion: '판단 보류' },
    { scope: 'extra', market: 'US', ticker: 'PRIV', drawdownPct: -50, price: 1, currency: 'USD', asOf: '2026-11-27', source: 'z', opinion: '판단 보류' },
  ] };
}
function env(opt) {
  opt = opt || {};
  const log = [], props = {}, books = {}, triggers = [];
  let lockHeld = false, nextId = 0;
  const c = {
    log, props, books, triggers, pub: null, openFails: false, lockAvailable: true,
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { log.push(['setProperty', k]); props[k] = v; } }) },
    SpreadsheetApp: {
      openById(id) { log.push(['openById', id]); if (c.openFails) throw Error('permission'); if (!books[id]) throw Error('missing'); return books[id]; },
      create(t) { log.push(['create', t]); const id = 'B' + (++nextId); books[id] = book(id, log); return books[id]; },
    },
    ScriptApp: {
      getProjectTriggers: () => triggers.slice(),
      deleteTrigger(t) { log.push(['deleteTrigger']); triggers.splice(triggers.indexOf(t), 1); },
      newTrigger(fn) { const b = { timeBased: () => b, everyDays: () => b, atHour: () => b, nearMinute: () => b, inTimezone: () => b, create() { log.push(['newTrigger', fn]); const t = { getHandlerFunction: () => fn }; triggers.push(t); return t; } }; return b; },
    },
    LockService: { getScriptLock: () => ({ tryLock() { log.push(['tryLock']); if (!c.lockAvailable) return false; lockHeld = true; return true; }, releaseLock() { log.push(['releaseLock']); lockHeld = false; } }) },
    Utilities: { formatDate: () => '2026-11-29 06:30' },
    Logger: { log: () => {} },
    HASUniverseScreen: { validateSummary(p) { if (!p || typeof p.generation !== 'string') throw Error('invalid-summary'); return p; }, rank: p => p.items.slice() },
    hasScreenRead_(slot) { log.push(['read', slot, lockHeld]); return c.pub; },
    Date, JSON, Math, String, Error,
  };
  vm.createContext(c);
  vm.runInContext(SRC, c);
  return c;
}
function setUpBook(c, tabs) {
  const b = book('EXIST', c.log, tabs || ['Sheet1', 'latest', 'history']);
  c.books.EXIST = b; c.props.HAS_FEAR_SHEET_ID = 'EXIST';
  ['latest', 'history'].forEach(n => { const s = b.getSheetByName(n); if (s) s.g[0] = H.slice(); });
  return b;
}
const mut = log => log.filter(x => ['setValues', 'format', 'clearContents', 'appendRow', 'insertSheet', 'deleteSheet', 'create', 'setProperty', 'newTrigger', 'deleteTrigger'].includes(x[0]));

test('setup without stored ID creates once, keeps default tab, does not run write', () => {
  const c = env(); c.pub = pubOf('g1');
  c.hasFearSheetSetup();
  const b = c.books.B1;
  assert.deepEqual(b.sheets.map(s => s.name), ['Sheet1', 'latest', 'history']);
  assert.equal(c.props.HAS_FEAR_SHEET_ID, 'B1');
  assert.deepEqual(b.getSheetByName('latest').g, [H]);
  assert.deepEqual(b.getSheetByName('history').g, [H]);
  assert.equal(c.log.filter(x => x[0] === 'read').length, 0, 'setup must not write data');
  assert.equal(c.triggers.length, 1);
  c.hasFearSheetSetup();   // re-run: same book, still one trigger, no new create
  assert.equal(c.log.filter(x => x[0] === 'create').length, 1);
  assert.equal(c.triggers.length, 1);
  assert.equal(c.log.filter(x => x[0] === 'deleteSheet').length, 0);
});

test('stored ID that fails to open stops setup and write; never creates or overwrites ID', () => {
  for (const fn of ['hasFearSheetSetup', 'hasFearSheetWrite']) {
    const c = env(); setUpBook(c); c.pub = pubOf('g1'); c.openFails = true;
    assert.throws(() => c[fn](), /fear-sheet-open-failed/);
    assert.equal(c.props.HAS_FEAR_SHEET_ID, 'EXIST');
    assert.deepEqual(mut(c.log), [], fn + ' must not mutate anything');
    if (fn === 'hasFearSheetWrite') assert.equal(c.log.at(-1)[0], 'releaseLock');
  }
});

test('write never sets up: no ID or missing tab stops without creating', () => {
  const c = env(); c.pub = pubOf('g1');
  assert.throws(() => c.hasFearSheetWrite(), /fear-sheet-not-setup/);
  const d = env(); setUpBook(d, ['Sheet1', 'latest']); d.pub = pubOf('g1');
  assert.throws(() => d.hasFearSheetWrite(), /fear-sheet-not-setup/);
  assert.deepEqual(mut(c.log).concat(mut(d.log)), []);
});

test('header mismatch or unexpected columns stop before any write', () => {
  const c = env(); const b = setUpBook(c); c.pub = pubOf('g1');
  b.getSheetByName('history').g[0][2] = '사용자 메모';
  assert.throws(() => c.hasFearSheetWrite(), /header-mismatch:history/);
  const d = env(); const e = setUpBook(d); d.pub = pubOf('g1');
  e.getSheetByName('latest').g[1] = Array(13).fill('').map((_, i) => i === 12 ? '메모' : '');
  assert.throws(() => d.hasFearSheetWrite(), /unexpected-columns:latest/);
  assert.deepEqual(mut(c.log).concat(mut(d.log)), []);
});

test('write holds lock across read and all writes; busy lock skips everything', () => {
  const c = env(); setUpBook(c); c.pub = pubOf('g1');
  const r = c.hasFearSheetWrite();
  assert.equal(r.status, 'written');
  const read = c.log.find(x => x[0] === 'read'); assert.equal(read[2], true, 'PUBLIC read under lock');
  const lastWrite = c.log.map(x => x[0]).lastIndexOf('setValues'), rel = c.log.map(x => x[0]).indexOf('releaseLock');
  assert.ok(lastWrite < rel, 'lock released only after the last write');
  const d = env(); setUpBook(d); d.pub = pubOf('g1'); d.lockAvailable = false;
  assert.equal(d.hasFearSheetWrite().status, 'busy');
  assert.deepEqual(d.log.map(x => x[0]), ['tryLock']);
});

test('existing history rows are preserved byte-for-byte (no bulk ticker rewrite); only core rows appended', () => {
  const c = env(); const b = setUpBook(c); c.pub = pubOf('g2');
  const h = b.getSheetByName('history');
  h.g[1] = ['2026-11-01 06:30', 'x', 'g0', 'KR', 1, 6800, -1, 1, 'KRW', '2026-11-01', 's', '판단 보류'];
  const before = JSON.stringify(h.g.slice(0, 2));
  c.hasFearSheetWrite();
  assert.equal(JSON.stringify(h.g.slice(0, 2)), before);
  assert.equal(h.g.length, 4);
  assert.deepEqual(h.g.slice(2).map(r => [r[2], r[3], r[5]]), [['g2', 'KR', '006800'], ['g2', 'US', 'NVDA']]);
  assert.ok(!h.g.some(r => r.includes('PRIV')), 'extra scope never written');
  const fmts = h.fmt.map(f => f.join(','));
  assert.deepEqual(fmts, ['3,6,2,1,@'], 'text format only on new ticker cells');
});

test('per-generation idempotency checks every history row, not just the last one', () => {
  const c = env(); setUpBook(c);
  c.pub = pubOf('g1'); c.hasFearSheetWrite();
  c.pub = pubOf('g2'); c.hasFearSheetWrite();
  const h = c.books.EXIST.getSheetByName('history'), n = h.g.length;
  c.pub = pubOf('g1'); const r = c.hasFearSheetWrite();   // older generation re-run
  assert.equal(r.historyAppended, false);
  assert.equal(h.g.length, n);
  c.pub = pubOf('g2'); assert.equal(c.hasFearSheetWrite().historyAppended, false);
  assert.equal(h.g.length, n);
});

test('latest is replaced in one write without clearing; failure keeps previous latest', () => {
  const c = env(); const b = setUpBook(c); const L = b.getSheetByName('latest');
  for (let i = 1; i <= 14; i++) L.g[i] = ['old', 'x', 'g0', 'US', i, 'T' + i, -1, 1, 'USD', 'd', 's', '판단 보류'];
  const before = JSON.stringify(L.g);
  c.pub = pubOf('g1'); L.failSet = true;
  assert.throws(() => c.hasFearSheetWrite(), /sheet-write-failed/);
  assert.equal(JSON.stringify(L.g), before, 'previous latest intact after failed write');
  assert.equal(c.log.filter(x => x[0] === 'clearContents').length, 0);
  assert.equal(c.log.at(-1)[0], 'releaseLock');
  L.failSet = false;
  c.hasFearSheetWrite();
  const sv = c.log.filter(x => x[0] === 'setValues' && x[1] === 'latest');
  assert.equal(sv.at(-1)[4], 15, 'single write covers the old area');
  assert.equal(L.getLastRow(), 3);
  assert.deepEqual(L.g[0], H);
  assert.ok(L.g.slice(3).every(r => r.every(v => v === '')));
});

test('history failure leaves latest untouched; re-run after fix appends once', () => {
  const c = env(); const b = setUpBook(c); const h = b.getSheetByName('history'), L = b.getSheetByName('latest');
  L.g[1] = ['old', 'x', 'g0', 'US', 1, 'T', -1, 1, 'USD', 'd', 's', '판단 보류'];
  const before = JSON.stringify(L.g);
  c.pub = pubOf('g1'); h.failSet = true;
  assert.throws(() => c.hasFearSheetWrite());
  assert.equal(JSON.stringify(L.g), before);
  h.failSet = false; c.hasFearSheetWrite(); c.hasFearSheetWrite();
  assert.equal(h.g.length, 3);
});

test('no candidates: latest shows full-width notice row, history unchanged', () => {
  const c = env(); const b = setUpBook(c); c.pub = pubOf('g1', []);
  const r = c.hasFearSheetWrite();
  assert.equal(r.historyAppended, false);
  const L = b.getSheetByName('latest');
  assert.equal(L.g[1].length, H.length);
  assert.match(L.g[1][11], /후보 없음/);
  assert.equal(b.getSheetByName('history').g.length, 1);
});

test('not-published returns without writes; invalid summary throws before writes', () => {
  const c = env(); setUpBook(c); c.pub = null;
  assert.equal(c.hasFearSheetWrite().status, 'not-published');
  c.pub = { generation: 7, items: [] };
  assert.throws(() => c.hasFearSheetWrite(), /invalid-summary/);
  assert.deepEqual(mut(c.log), []);
});

test('pad report is read-only', () => {
  const c = env(); const b = setUpBook(c);
  b.getSheetByName('history').g[1] = ['t', 'x', 'g0', 'KR', 1, 6800, -1, 1, 'KRW', 'd', 's', '판단 보류'];
  b.getSheetByName('history').g[2] = ['t', 'x', 'g0', 'KR', 2, '005930', -1, 1, 'KRW', 'd', 's', '판단 보류'];
  assert.deepEqual(JSON.parse(JSON.stringify(c.hasFearSheetPadKrReport())), { latest: 0, history: 1 });
  assert.deepEqual(mut(c.log), []);
  assert.equal(b.getSheetByName('history').g[1][5], 6800);
});

test('source has no destructive calls and write path never touches triggers or creation', () => {
  assert.doesNotMatch(SRC, /deleteSheet|clearContents|clear\(\)|deleteRow|appendRow/);
  const w = SRC.slice(SRC.indexOf('function hasFearSheetWrite()'));
  assert.doesNotMatch(w, /SpreadsheetApp\.create|insertSheet|ScriptApp|setProperty/);
  const setup = SRC.slice(SRC.indexOf('function hasFearSheetSetup()'), SRC.indexOf('function hasFearSheetOpen_'));
  assert.doesNotMatch(setup, /hasFearSheetWrite\(\)/);
});
