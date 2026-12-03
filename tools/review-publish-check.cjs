'use strict';
/* HAS 검토 카드 발행 전 검사 (2026-12-03, 지피 CR-FEAR-DAILY-1~3).
 * 07:45 아침 반영이 reviews/ 를 main에 올리기 직전에 쓰는 순수 검사 + CLI. 네트워크·키·GAS·투자기록 접근 없음.
 *  - checkDoc: 카드 형식·시장·중복·buy-review 순위 1..n(0건 허용)·watch 2개 이상. 카드 0장은 '자료 실패와 구분 불가'라 발행 보류.
 *  - checkLatest: latest 파일 = 가장 최신의 유효한 날짜 사본(파일명 날짜 = reviewedAt KST 날짜, -HHMM이면 시각도 일치,
 *    이름 순서와 reviewedAt 순서 일치, 최신 시각 동률인데 내용이 다르면 보류). 벽시계(지금 시각)는 쓰지 않는다.
 *  - checkIndex / checkPreserved: index 이름·중복·존재, 이전 main 대비 날짜 파일 원문 보존·index 앞부분 보존·새 파일만 추가.
 *  - usFearTickers: R.validate를 통과한 미국 곡소리 기록(latest·fear-us 날짜 파일)의 미국 카드 티커만(SEC 수집 목록 출처 확인용).
 *  - checkPublish (지피 CR-FEAR-DAILY-R2-1): 발행 직전 판정. 명시한 KST 대상일·발행 대상 종류로, 대상마다 최신 사본이 그날의
 *    새 파일이고 이전 main 최신 시각 이후인지(같은 날 이미 같은 내용이 발행돼 있으면 ALREADY_PUBLISHED, 미갱신은 NOT_UPDATED 실패),
 *    이번에 새로 생긴 날짜 파일 전부의 종류·문서·시각·대상일·이전 최신 이후 조건, 새 index 항목 = 이번에 검증한 새 파일만,
 *    합의 발행 비활성(PUBLISH_ENABLED=false) 동안 새 파일 카드의 consensus 필드 거부, 대상 아닌 종류는 변경 없음,
 *    index·보존 실패는 종류별 ok와 무관하게 전체 차단. 기존 역사 파일은 고치지 않는다(검사만).
 * CLI(발행 판정): node tools/review-publish-check.cjs --base <이전 main SHA> --date <KST YYYYMMDD> --targets fear,fear-us,holdings [--no-index-change]
 *   종료 0 = 대상 전부 PUBLISHED, 3 = 차단 없음이나 일부·전부 ALREADY_PUBLISHED(새 발행 아님), 1 = 차단, 2 = 사용법.
 * CLI(진단): --date·--targets 없이 --base 만 주면 종료 4(DIAGNOSTIC_ONLY) — 차단이 없어도 '당일 갱신 성공' 근거가 아니다. */
const fs = require('fs'), path = require('path'), R = require('../has/review-cards.js');
const { PUBLISH_ENABLED } = require('./consensus-evidence.cjs');

const KINDS = {
  fear: { prefix: 'fear', latest: 'latest.json', market: 'KR', max: 10, kind: 'fear', ranked: true },
  'fear-us': { prefix: 'fear-us', latest: 'fear-us-latest.json', market: 'US', max: 10, kind: 'fear', ranked: true },
  holdings: { prefix: 'holdings', latest: 'holdings-latest.json', market: null, max: 40, kind: 'holdings', ranked: false }
};
const datedRe = prefix => new RegExp('^' + prefix + '-(\\d{8})(?:-(\\d{4}))?\\.json$');
const isDated = name => Object.values(KINDS).some(k => datedRe(k.prefix).test(name));
function kst(iso) { const t = Date.parse(iso); if (!Number.isFinite(t)) return null; const s = new Date(t + 9 * 3600000).toISOString(); return { t, day: s.slice(0, 10).replace(/-/g, ''), hm: s.slice(11, 16).replace(':', '') }; }
function parse(body) { try { return JSON.parse(body); } catch (e) { return null; } }

function checkDoc(body, kindName) {
  const k = KINDS[kindName], errs = [], doc = typeof body === 'string' ? parse(body) : body;
  if (!doc) return ['JSON 아님'];
  const v = R.validate(JSON.parse(JSON.stringify(doc)));
  if (!v) return ['형식 검증 실패(R.validate)'];
  if (doc.kind !== k.kind) errs.push('kind ' + JSON.stringify(doc.kind) + ' ≠ ' + k.kind);
  if (v.cards.length !== doc.cards.length) errs.push('검증에서 빠진 카드 ' + (doc.cards.length - v.cards.length) + '장');
  if (doc.cards.length === 0) errs.push('카드 0장 — 자료 실패와 구분할 수 없어 발행 보류(이전 latest 유지)');
  if (doc.cards.length > k.max) errs.push('카드 ' + doc.cards.length + '장 > ' + k.max);
  const seen = new Set();
  for (const c of v.cards) {
    if (k.market && c.market !== k.market) errs.push(c.ticker + ' 시장 ' + c.market + ' ≠ ' + k.market);
    const id = c.market + ':' + c.ticker; if (seen.has(id)) errs.push(id + ' 중복'); seen.add(id);
  }
  if (k.ranked) {
    const raw = doc.cards.filter(c => c && c.verdict === 'buy-review'), buys = v.cards.filter(c => c.verdict === 'buy-review');
    const ranks = raw.map(c => c.rank).sort((x, y) => x - y);
    if (!(buys.length === raw.length && ranks.every((r, i) => r === i + 1))) errs.push('buy-review 순위가 1..' + raw.length + ' 연속·중복 없음이 아님: ' + JSON.stringify(raw.map(c => c.rank)));
    for (const c of buys) if (!(c.watch && c.watch.length >= 2)) errs.push(c.ticker + ' buy-review 매수 후 확인 기준(watch) 2개 미만');
    for (const c of doc.cards) if (c && c.verdict !== 'buy-review' && c.rank != null) errs.push(c.ticker + ' buy-review 아닌 카드에 rank');
  }
  return errs;
}

/* files: Map(name → body). 반환 {ok, errors, newest} */
function checkLatest(files, kindName) {
  const k = KINDS[kindName], re = datedRe(k.prefix), errs = [], dated = [];
  for (const [name, body] of files) {
    const m = re.exec(name); if (!m) continue;
    const doc = parse(body), at = doc && kst(doc.reviewedAt);
    if (!at) { errs.push(name + ': reviewedAt 없음·JSON 아님'); continue; }
    if (at.day !== m[1]) { errs.push(name + ': 파일명 날짜 ≠ reviewedAt KST 날짜 ' + at.day); continue; }
    if (m[2] && at.hm !== m[2]) { errs.push(name + ': 파일명 시각 ≠ reviewedAt KST 시각 ' + at.hm); continue; }
    dated.push({ name, body, t: at.t, key: m[1] + (m[2] ? '-' + m[2] : '') });
  }
  if (errs.length) return { ok: false, errors: errs, newest: null };
  if (!dated.length) return { ok: false, errors: ['날짜 사본 없음'], newest: null };
  dated.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  for (let i = 1; i < dated.length; i++) if (dated[i].t < dated[i - 1].t) errs.push(dated[i].name + ' 의 reviewedAt이 이름상 앞선 ' + dated[i - 1].name + ' 보다 이릅니다(순서 불일치)');
  const maxT = Math.max(...dated.map(d => d.t)), top = dated.filter(d => d.t === maxT);
  if (new Set(top.map(d => d.body)).size > 1) errs.push('최신 시각 동률인데 내용이 다름: ' + top.map(d => d.name).join(', ') + ' — 보류');
  const newest = dated[dated.length - 1];
  if (!files.has(k.latest)) errs.push(k.latest + ' 없음');
  else if (files.get(k.latest) !== newest.body) errs.push(k.latest + ' ≠ 최신 날짜 사본 ' + newest.name + ' (갱신 누락·과거 복귀)');
  errs.push(...checkDoc(newest.body, kindName).map(e => newest.name + ': ' + e));
  return { ok: errs.length === 0, errors: errs, newest: newest.name };
}

function checkIndex(files) {
  const ix = parse(files.get('index.json') || ''), errs = [];
  if (!ix || ix.v !== 1 || !Array.isArray(ix.files)) return ['index.json 형식 아님'];
  const seen = new Set();
  for (const f of ix.files) {
    if (typeof f !== 'string' || !isDated(f)) errs.push('index 이름 형식 아님: ' + JSON.stringify(f));
    else if (!files.has(f)) errs.push('index 파일 없음: ' + f);
    if (seen.has(f)) errs.push('index 중복: ' + f); seen.add(f);
  }
  return errs;
}

/* base·head: Map(name → body). opts.indexChange=false 이면 index 원문이 그대로여야 함(판단 변경 없는 날). */
function checkPreserved(base, head, opts) {
  const errs = [], o = opts || {};
  for (const [name, body] of base) if (isDated(name)) {
    if (!head.has(name)) errs.push('과거 날짜 파일 삭제: ' + name);
    else if (head.get(name) !== body) errs.push('과거 날짜 파일 수정: ' + name);
  }
  const bi = parse(base.get('index.json') || ''), hi = parse(head.get('index.json') || '');
  if (!bi || !hi || !Array.isArray(bi.files) || !Array.isArray(hi.files)) { errs.push('index.json 읽기 실패'); return errs; }
  if (o.indexChange === false && base.get('index.json') !== head.get('index.json')) errs.push('판단 변경 없는 날인데 index.json 변경');
  if (hi.files.length < bi.files.length || bi.files.some((f, i) => hi.files[i] !== f)) errs.push('index 기존 항목·순서 변경');
  else for (const f of hi.files.slice(bi.files.length)) if (base.has(f)) errs.push('index에 새로 넣은 ' + f + ' 는 새 파일이 아님(과거 기록 소급 추가)');
  return errs;
}

const kindOf = name => Object.keys(KINDS).find(k => datedRe(KINDS[k].prefix).test(name)) || null;
function maxT(files, kindName) {
  let best = null;
  for (const [name, body] of files) if (kindOf(name) === kindName) { const doc = parse(body), at = doc && kst(doc.reviewedAt); if (at && (best == null || at.t > best)) best = at.t; }
  return best;
}
function hasConsensus(doc) {
  if (!doc || typeof doc !== 'object') return false;
  if (Object.prototype.hasOwnProperty.call(doc, 'consensus')) return true;
  return Array.isArray(doc.cards) && doc.cards.some(c => c && typeof c === 'object' && Object.prototype.hasOwnProperty.call(c, 'consensus'));
}

/* 실제 달력 날짜(YYYYMMDD 8자리, 1900~2999년, 윤년 반영)인지. 시간대와 무관한 순수 달력 검사. */
function isValidYmd(s) {
  if (typeof s !== 'string' || !/^\d{8}$/.test(s)) return false;
  const y = +s.slice(0, 4), m = +s.slice(4, 6), d = +s.slice(6, 8);
  if (y < 1900 || y > 2999 || m < 1 || m > 12 || d < 1) return false;
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  return d <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}

/* 발행 직전 판정. base·head: Map(name → body). opts: { date: 'YYYYMMDD'(KST), targets: ['fear'|'fear-us'|'holdings'...], indexChange } */
function checkPublish(base, head, opts) {
  const o = opts || {}, errs = [];
  const date = o.date, targets = Array.isArray(o.targets) ? o.targets : [];
  if (!isValidYmd(date)) errs.push('대상일(KST YYYYMMDD) 없음·형식 아님·달력에 없는 날짜: ' + JSON.stringify(date));
  if (!targets.length || targets.some(t => !KINDS[t]) || new Set(targets).size !== targets.length) errs.push('발행 대상 종류 없음·알 수 없음·중복: ' + JSON.stringify(targets));
  if (!base) errs.push('이전 main 기준 없음');
  if (errs.length) return { ok: false, status: 'BLOCKED', errors: errs, targets: {}, newFiles: {}, common: null };
  const common = runAll(base, head, { indexChange: o.indexChange });
  const newNames = [...head.keys()].filter(n => isDated(n) && !base.has(n)).sort();
  const newFiles = {};
  for (const name of newNames) {
    const k = kindOf(name), e = [], doc = parse(head.get(name)), at = doc && kst(doc.reviewedAt), m = datedRe(KINDS[k].prefix).exec(name);
    if (!targets.includes(k)) e.push('이번 발행 대상이 아닌 종류(' + k + ')의 새 파일');
    if (!at) e.push('reviewedAt 없음·JSON 아님');
    else {
      if (at.day !== m[1] || (m[2] && at.hm !== m[2])) e.push('파일명 날짜·시각 ≠ reviewedAt KST');
      if (m[1] !== date) e.push('새 파일 날짜 ' + m[1] + ' ≠ 대상일 ' + date + ' (과거·미래 사본 추가 금지)');
      const bt = maxT(base, k);
      if (bt != null && !(at.t > bt)) e.push('이전 main 최신 검토 시각보다 늦지 않음(소급 사본 금지)');
    }
    e.push(...checkDoc(head.get(name), k));
    if (!PUBLISH_ENABLED && hasConsensus(doc)) e.push('합의 발행 비활성(PUBLISH_ENABLED=false) 동안 새 카드의 consensus 필드 금지');
    newFiles[name] = e;
  }
  const bi = parse(base.get('index.json') || ''), hi = parse(head.get('index.json') || '');
  const indexNew = [];
  if (bi && hi && Array.isArray(bi.files) && Array.isArray(hi.files))
    for (const f of hi.files.slice(bi.files.length)) if (!(f in newFiles) || newFiles[f].length) indexNew.push('새 index 항목 ' + f + ' 은 이번 발행에서 검증한 새 날짜 파일이 아님');
  const tres = {};
  for (const k of Object.keys(KINDS)) {
    const K = KINDS[k], cur = common.kinds[k], e = [];
    if (!targets.includes(k)) {
      if (head.get(K.latest) !== base.get(K.latest)) e.push(K.latest + ' 변경 — 이번 발행 대상이 아님(실패한 종류는 변경을 빼고 다시 검사)');
      if (newNames.some(n => kindOf(n) === k)) e.push('대상 아닌 종류의 새 날짜 파일');
      tres[k] = { target: false, status: e.length ? 'BLOCKED' : 'UNCHANGED', newest: cur.newest, errors: e };
      continue;
    }
    let status;
    if (!cur.ok || !cur.newest) { status = 'BLOCKED'; e.push(...cur.errors); }
    else if (!cur.newest.startsWith(K.prefix + '-' + date)) { status = 'NOT_UPDATED'; e.push('최신 사본 ' + cur.newest + ' 이 대상일 ' + date + ' 것이 아님 — 미갱신(성공 아님)'); }
    else if (newNames.includes(cur.newest)) status = newFiles[cur.newest].length ? 'BLOCKED' : 'PUBLISHED';
    else if (head.get(K.latest) === base.get(K.latest) && !newNames.some(n => kindOf(n) === k)) status = 'ALREADY_PUBLISHED';
    else { status = 'BLOCKED'; e.push('최신 사본이 새 파일이 아닌데 latest·사본이 바뀜'); }
    tres[k] = { target: true, status, newest: cur.newest, errors: e };
  }
  const blockedNew = Object.values(newFiles).some(e => e.length);
  const commonBlocked = common.index.length > 0 || common.preserved.length > 0;
  const anyBad = Object.values(tres).some(x => x.status === 'BLOCKED' || x.status === 'NOT_UPDATED');
  const ok = !commonBlocked && !blockedNew && !indexNew.length && !anyBad && common.ok;
  const allPub = targets.every(t => tres[t].status === 'PUBLISHED');
  const status = !ok ? 'BLOCKED' : allPub ? 'PUBLISHED' : 'ALREADY_PUBLISHED';
  return { ok, status, date, errors: indexNew, targets: tres, newFiles, common };
}

function readDir(dir) { const m = new Map(); for (const f of fs.readdirSync(dir)) if (/\.json$/.test(f)) m.set(f, fs.readFileSync(path.join(dir, f), 'utf8')); return m; }

function usFearTickers(dir) {
  const out = new Set();
  for (const f of fs.readdirSync(dir)) {
    if (!(f === 'fear-us-latest.json' || datedRe('fear-us').test(f))) continue;
    const doc = parse(fs.readFileSync(path.join(dir, f), 'utf8')); if (!doc || doc.kind !== 'fear') continue;
    const v = R.validate(doc); if (!v) continue;
    for (const c of v.cards) if (c.market === 'US') out.add(c.ticker);
  }
  return out;
}

function runAll(base, head, opts) {
  const kinds = {};
  for (const name of Object.keys(KINDS)) { const r = checkLatest(head, name); kinds[name] = { ok: r.ok, newest: r.newest, errors: r.errors }; }
  const index = checkIndex(head), preserved = base ? checkPreserved(base, head, opts) : ['이전 main 기준 없음'];
  return { ok: Object.values(kinds).every(x => x.ok) && !index.length && !preserved.length, kinds, index, preserved };
}

function gitSnapshot(sha, cwd) {
  const { execFileSync } = require('child_process'), git = a => execFileSync('git', a, { cwd, encoding: 'utf8', maxBuffer: 64 << 20 });
  const m = new Map();
  for (const f of git(['ls-tree', '--name-only', sha, 'reviews/']).split('\n').filter(Boolean)) { const n = f.replace(/^reviews\//, ''); if (/\.json$/.test(n)) m.set(n, git(['show', sha + ':' + f])); }
  return m;
}

if (require.main === module) {
  const a = process.argv.slice(2), arg = f => { const i = a.indexOf(f); return i >= 0 ? a[i + 1] : undefined; };
  const sha = arg('--base'), date = arg('--date'), tg = arg('--targets'), root = path.join(__dirname, '..');
  const usage = '사용법: --base <이전 main SHA> --date <KST YYYYMMDD> --targets fear,fear-us,holdings [--no-index-change]';
  if (!/^[0-9a-f]{7,40}$/.test(sha || '')) { console.error(usage); process.exit(2); }
  const opts = { indexChange: a.includes('--no-index-change') ? false : undefined }, base = gitSnapshot(sha, root), head = readDir(path.join(root, 'reviews'));
  if (date === undefined && tg === undefined) {
    const r = runAll(base, head, opts); r.status = r.ok ? 'DIAGNOSTIC_ONLY' : 'BLOCKED';
    r.note = '진단 전용 — 대상일·대상 종류 없이 통과해도 당일 갱신 성공이 아님';
    console.log(JSON.stringify(r, null, 1)); process.exit(r.ok ? 4 : 1);
  }
  if (!isValidYmd(date) || !tg) { console.error(usage + (date !== undefined && !isValidYmd(date) ? '\n대상일이 실제 달력 날짜가 아님: ' + date : '')); process.exit(2); }
  const r = checkPublish(base, head, Object.assign(opts, { date, targets: tg.split(',').filter(Boolean) }));
  console.log(JSON.stringify(r, null, 1));
  process.exit(!r.ok ? 1 : r.status === 'PUBLISHED' ? 0 : 3);
}

module.exports = { KINDS, isValidYmd, checkDoc, checkLatest, checkIndex, checkPreserved, checkPublish, usFearTickers, runAll, readDir, gitSnapshot };
