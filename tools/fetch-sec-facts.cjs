#!/usr/bin/env node
'use strict';
/* GitHub Actions에서 하루 한 번 SEC 재무(companyfacts)를 받아 has/fundamental-filter.js normalize() 결과만 저장한다.
 * 왜: Apps Script에서 SEC로 직접 가면 403(Request Rate Threshold Exceeded)로 막힘(2026-11-26 순태씨 진단).
 * 규칙: SEC 접속 규칙(User-Agent에 연락처 선언, 초당 10건 이하)을 지킨다 — 요청 간격 300ms, 직렬. 403·429가 한 번이라도 나오면
 *   남은 요청을 모두 멈추고 실패로 끝낸다(재시도·우회 없음). 종목별 실패는 그 종목만 기록하고 마지막 성공 파일은 지우거나 덮지 않는다.
 * 비밀: 연락처(User-Agent)는 환경변수 SEC_USER_AGENT(저장소 비밀값)로만 받고 어디에도 출력·저장하지 않는다.
 * 저장: data/fundamentals/<TICKER>.json(정리된 결과만, 원본 companyfacts 저장 안 함), data/fundamentals/index.json(상태 요약).
 * 투자 자문 아님. 앱 코드·GAS·사용자 자료 변경 없음. */
const fs = require('fs'), path = require('path');
const F = require('../has/fundamental-filter.js');
const GAP_MS = 300, MAX_BYTES = 30 * 1024 * 1024, TICKER_RE = /^[A-Z]{1,5}(?:[.-][A-Z])?$/;
const MAP_URL = 'https://www.sec.gov/files/company_tickers.json';
const cikOf = n => (typeof n === 'number' && Number.isSafeInteger(n) && n > 0 && n <= 9999999999 ? String(n) : typeof n === 'string' && /^\d{1,10}$/.test(n) && Number(n) > 0 ? String(Number(n)) : null);
const sleepReal = ms => new Promise(r => setTimeout(r, ms));
function readTickers(file) {
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!j || !Array.isArray(j.tickers) || j.tickers.length < 1 || j.tickers.length > 40) throw new Error('bad-ticker-list');
  const seen = new Set(), out = [];
  for (const t of j.tickers) { if (typeof t !== 'string' || !TICKER_RE.test(t)) throw new Error('bad-ticker-list'); if (!seen.has(t)) { seen.add(t); out.push(t); } }
  return out;
}
async function getText(fetchFn, url, ua) {
  const res = await fetchFn(url, { method: 'GET', redirect: 'manual', headers: { 'User-Agent': ua, 'Accept-Encoding': 'gzip, deflate' } });
  if (res.status === 403 || res.status === 429) return { halt: 'sec-http-' + res.status };
  if (res.status !== 200) return { fail: 'sec-http-' + res.status };
  const text = await res.text();
  if (text.length > MAX_BYTES) return { fail: 'sec-response-too-large' };
  return { text };
}
// 티커 지도: 같은 티커가 서로 다른 CIK로 나오거나, 대상 티커 행의 CIK가 불량이면 그 티커는 CONFLICT(보류) — 행 순서와 무관.
const CONFLICT = Symbol('cik-conflict');
function buildMap(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('bad-map');
  const map = new Map();
  for (const k of Object.keys(raw)) {
    const r = raw[k];
    if (!r || typeof r.ticker !== 'string') continue;
    const t = r.ticker.toUpperCase(), c = cikOf(r.cik_str), prev = map.get(t);
    if (!c) { map.set(t, CONFLICT); continue; }
    if (prev === undefined) map.set(t, c); else if (prev !== c) map.set(t, CONFLICT);
  }
  return map;
}
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const realDay = s => typeof s === 'string' && DAY_RE.test(s) && Number.isFinite(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
const plainObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
// CR-FIN-P4-R2: 연도 대표 공시일만이 아니라 모든 출처(sources)와 충돌 후보(conflicts[].candidates[])의 공시일을 하나씩 검사한다.
// 각 날짜 = 실제 달력 날짜 · 그 해 결산일 이상(결산 전 공시 거부) · 기준 UTC 날짜 이하. 누락·비정상 구조도 거부(보류).
// 원문 정확성 보증은 아님 — verification은 계속 unverified.
const filedOk = (f, end, today) => realDay(f) && f >= end && f <= today;
function datesOk(n, today) {
  if (!realDay(today) || !n || !Array.isArray(n.years)) return false;
  return n.years.every(r => plainObj(r) && realDay(r.end) && r.end <= today && filedOk(r.filed, r.end, today) &&
    plainObj(r.sources) && Object.values(r.sources).every(x => plainObj(x) && filedOk(x.filed, r.end, today)) &&
    Array.isArray(r.conflicts) && r.conflicts.every(c => plainObj(c) && Array.isArray(c.candidates) && c.candidates.length > 0 &&
      c.candidates.every(x => plainObj(x) && filedOk(x.filed, r.end, today))));
}
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const sourceOf = cik => 'SEC EDGAR companyfacts (https://data.sec.gov/api/xbrl/companyfacts/CIK' + cik.padStart(10, '0') + '.json)';
// CR-FIN-P4-R1: 디스크의 기존 파일이 '그 종목의 유효한 과거 성공'인지 검사(읽기만 — 삭제·수정 없음).
// 봉투(version·ticker·cik·source·verification)와 정규화 내부(ticker·cik) 결속, fetchedAt 엄격 UTC·이번 실행 시각 이하,
// 그 파일의 수집일 기준 모든 날짜(R2 계약), 연간 자료 1개 이상. 불합격이면 { rec:null, reason }.
function inspectExisting(outDir, t, stamp) {
  let txt;
  try { txt = fs.readFileSync(path.join(outDir, t + '.json'), 'utf8'); } catch (e) { return { rec: null, reason: null }; }
  let rec; try { rec = JSON.parse(txt); } catch (e) { return { rec: null, reason: 'existing-bad-json' }; }
  if (!plainObj(rec) || rec.version !== 1 || rec.ticker !== t) return { rec: null, reason: 'existing-envelope' };
  if (typeof rec.cik !== 'string' || cikOf(rec.cik) !== rec.cik || rec.source !== sourceOf(rec.cik) || rec.verification !== 'unverified') return { rec: null, reason: 'existing-envelope' };
  if (typeof rec.fetchedAt !== 'string' || !ISO_RE.test(rec.fetchedAt) || !Number.isFinite(Date.parse(rec.fetchedAt)) || new Date(rec.fetchedAt).toISOString() !== rec.fetchedAt) return { rec: null, reason: 'existing-fetchedAt' };
  if (Date.parse(rec.fetchedAt) > Date.parse(stamp)) return { rec: null, reason: 'existing-fetchedAt-future' };
  const n = rec.normalized;
  if (!F.validNormalized(n) || n.ticker !== t || cikOf(n.cik) !== rec.cik) return { rec: null, reason: 'existing-normalized' };
  if (n.years.length < 1) return { rec: null, reason: 'existing-no-annual-data' };
  if (!datesOk(n, rec.fetchedAt.slice(0, 10))) return { rec: null, reason: 'existing-dates' };
  return { rec, reason: null };
}
// 마지막 성공 표시: 현재 지도 CIK(mapCik)가 확정 문자열이면 같아야 인정(다르면 null + 사유), 확정 못 하면(지도 실패·중단·상충·모름)
// identity:'unconfirmed' — '현재 종목의 확정 성공'처럼 보이지 않게 한다.
function lastSuccessOf(outDir, t, stamp, mapCik) {
  const x = inspectExisting(outDir, t, stamp);
  if (!x.rec) return { value: null, rejected: x.reason };
  const base = { fetchedAt: x.rec.fetchedAt, asOf: x.rec.normalized.years[0].end };
  if (typeof mapCik !== 'string') return { value: Object.assign(base, { identity: 'unconfirmed' }), rejected: null };
  if (mapCik !== x.rec.cik) return { value: null, rejected: 'existing-cik-changed' };
  return { value: Object.assign(base, { identity: 'confirmed' }), rejected: null };
}
const YEAR_NUMS = ['revenue', 'operatingIncome', 'netIncome', 'ocf', 'capex', 'interest', 'equity', 'cash', 'debt'];
// CR-FIN-P4-R3: 새 응답이 기존 유효 성공보다 비었거나 후퇴하면 덮어쓰지 않고 '근거 확인 필요'로 보류한다(자동 승인 없음).
// 정상 진행 = 최신 결산일이 뒤로 가거나, 같은 결산일·같은 값에 공시일 같거나 뒤. 같은 결산일에 값이 바뀌면(정정 가능성) 보류.
function regressionOf(n, prev) {
  if (n.years.length < 1) return 'sec-no-annual-data';
  if (!prev) return null;
  const a = n.years[0], b = prev.normalized.years[0];
  if (a.end < b.end) return 'sec-regressed-end';
  if (a.end > b.end) return null;
  if (a.filed < b.filed) return 'sec-regressed-filed';
  if (YEAR_NUMS.some(k => a[k] !== b[k])) return 'sec-restatement-review';
  return null;
}
// 워크플로 커밋 전 검사용(아직 워크플로에 연결하지 않음 — 연결은 순태씨 운영 승인 뒤): 스테이징된 경로가 허용 목록 안인지.
function checkStagedPaths(paths, tickers) {
  const allow = new Set(['data/fundamentals/index.json'].concat(tickers.map(t => 'data/fundamentals/' + t + '.json')));
  const unexpected = paths.filter(p => !allow.has(p));
  return { ok: unexpected.length === 0, unexpected };
}
async function run(opts) {
  const { fetchFn, outDir, tickers, ua, now, sleep, log } = opts;
  const say = log || (() => {}), wait = sleep || sleepReal, stamp = (now || new Date()).toISOString();
  if (typeof ua !== 'string' || ua.length < 10 || ua.length > 200 || !/@/.test(ua) || /[\r\n]/.test(ua)) { say('ua-missing-or-invalid'); return { ok: false, reason: 'ua-missing-or-invalid', items: {} }; }
  fs.mkdirSync(outDir, { recursive: true });
  const items = {}; let halted = null, map = null;
  const m = await getText(fetchFn, MAP_URL, ua);
  if (m.halt) { halted = m.halt; } else if (m.fail) { halted = 'sec-ticker-map-failed'; } else {
    try { map = buildMap(JSON.parse(m.text)); } catch (e) { halted = 'sec-ticker-map-failed'; }
  }
  for (const t of tickers) {
    if (halted) { items[t] = { ok: false, reason: halted, checkedAt: stamp }; continue; }
    const cik = map && map.get(t);
    if (cik === CONFLICT) { items[t] = { ok: false, reason: 'sec-ticker-cik-conflict', checkedAt: stamp }; continue; }
    if (!cik) { items[t] = { ok: false, reason: 'unknown-ticker', checkedAt: stamp }; continue; }
    await wait(GAP_MS);
    let r;
    try { r = await getText(fetchFn, 'https://data.sec.gov/api/xbrl/companyfacts/CIK' + cik.padStart(10, '0') + '.json', ua); } catch (e) { items[t] = { ok: false, reason: 'sec-fetch-failed', checkedAt: stamp }; continue; }
    if (r.halt) { halted = r.halt; items[t] = { ok: false, reason: r.halt, checkedAt: stamp }; continue; }
    if (r.fail) { items[t] = { ok: false, reason: r.fail, checkedAt: stamp }; continue; }
    let raw; try { raw = JSON.parse(r.text); } catch (e) { items[t] = { ok: false, reason: 'sec-bad-json', checkedAt: stamp }; continue; }
    if (!raw || cikOf(raw.cik) !== cik) { items[t] = { ok: false, reason: raw && raw.cik !== undefined ? 'sec-cik-mismatch' : 'sec-cik-missing', checkedAt: stamp }; continue; }
    const n = F.normalize(raw, { ticker: t });
    if (!F.validNormalized(n) && !(n && n.ok === false)) { items[t] = { ok: false, reason: 'sec-normalize-failed', checkedAt: stamp }; continue; }
    if (n.ok !== true) { items[t] = { ok: false, reason: String(n.reason || 'sec-normalize-failed').slice(0, 40), checkedAt: stamp }; continue; }
    if (!datesOk(n, stamp.slice(0, 10))) { items[t] = { ok: false, reason: 'sec-date-future', checkedAt: stamp }; continue; }
    if (n.years.length < 1) { items[t] = { ok: false, reason: 'sec-no-annual-data', reviewNeeded: true, checkedAt: stamp }; continue; }
    // 기존 파일: 없음 또는 형식은 맞지만 연간 자료 0개 → 새로 씀 / 유효 성공(같은 CIK) → 후퇴 검사 /
    // 그 외(손상·위조·미래 시각·내부 식별자 불일치) 또는 다른 CIK → 덮지 않고 근거 확인 필요.
    const ex = inspectExisting(outDir, t, stamp);
    if (ex.reason && ex.reason !== 'existing-no-annual-data') { items[t] = { ok: false, reason: 'sec-existing-review', detail: ex.reason, reviewNeeded: true, checkedAt: stamp }; continue; }
    if (ex.rec && ex.rec.cik !== cik) { items[t] = { ok: false, reason: 'sec-cik-changed-review', reviewNeeded: true, checkedAt: stamp }; continue; }
    const back = regressionOf(n, ex.rec);
    if (back) { items[t] = { ok: false, reason: back, reviewNeeded: true, checkedAt: stamp }; continue; }
    const rec = { version: 1, ticker: t, cik, fetchedAt: stamp, source: sourceOf(cik), verification: 'unverified', normalized: n };
    const tmp = path.join(outDir, t + '.json.tmp');
    fs.writeFileSync(tmp, JSON.stringify(rec)); fs.renameSync(tmp, path.join(outDir, t + '.json'));
    items[t] = { ok: true, fetchedAt: stamp, asOf: n.years[0] ? n.years[0].end : null };
  }
  // 이번 시도 결과(ok·reason·checkedAt)와 마지막 성공(lastSuccess: 디스크의 기존 성공 파일 기준)을 분리해 적는다.
  // 화면·사람이 '이번 수집 실패 + 예전 자료 남아 있음'을 '이번에 새로 받음'과 구분할 수 있게 한다.
  for (const t of tickers) {
    const mc = map ? map.get(t) : undefined, ls = lastSuccessOf(outDir, t, stamp, typeof mc === 'string' ? mc : null);
    items[t].lastSuccess = ls.value;
    if (ls.rejected) items[t].lastSuccessRejected = ls.rejected;
  }
  const okN = tickers.filter(t => items[t].ok).length, failN = tickers.length - okN, reviewN = tickers.filter(t => items[t].reviewNeeded).length;
  const status = halted ? 'halted' : okN === 0 ? 'all-failed' : failN ? 'partial' : 'complete';
  const reason = halted || (status === 'all-failed' ? 'sec-all-failed' : null);
  fs.writeFileSync(path.join(outDir, 'index.json'), JSON.stringify({ version: 2, updatedAt: stamp, attemptedAt: stamp, status, halted: halted, reviewNeeded: reviewN, verification: 'unverified', items: items }, null, 1) + '\n');
  say('done ok=' + okN + ' failed=' + failN + ' status=' + status);
  return { ok: !reason, reason, status, items };
}
module.exports = { run, readTickers, GAP_MS, buildMap, checkStagedPaths, datesOk, inspectExisting, regressionOf };
if (require.main === module) {
  const root = path.join(__dirname, '..');
  (async () => {
    const r = await run({ fetchFn: fetch, outDir: path.join(root, 'data', 'fundamentals'), tickers: readTickers(path.join(root, 'data', 'fundamentals', 'tickers.json')), ua: process.env.SEC_USER_AGENT, log: console.log });
    process.exit(r.ok ? 0 : 1);
  })().catch(() => { console.log('fetch-sec-facts-failed'); process.exit(1); });
}
