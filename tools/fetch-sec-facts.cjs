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
// 보장 범위(지피 0930 R2 명시): 정규화 결과에 '보존된' 날짜(대표 filed·sources[*].filed·conflicts 후보 filed)만 검사한다.
// fundamental-filter.js는 같은 값 대체 태그를 sources[*].agree에 태그명만 남기고 그 filed는 보존하지 않으므로, 대체 태그의 결산 전 공시는
// 여기서 드러나지 않을 수 있다. R9: 대체 태그(agree)의 선택된 행 공시일은 저장 전 raw에서 yearEvidence가 검사한다(스키마 변경 없음, 보존은 여전히 안 함).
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
  // CR-FIN-P4-R4: '파일 없음'(ENOENT)만 없음으로 본다. 그 외 읽기 오류(EACCES·EIO·EISDIR 등)는 기존 자료가 있을 수 있으므로
  // existing-unreadable로 보류 — 덮어쓰지 않고 lastSuccess도 인정하지 않는다.
  try { txt = fs.readFileSync(path.join(outDir, t + '.json'), 'utf8'); } catch (e) { return { rec: null, reason: e && e.code === 'ENOENT' ? null : 'existing-unreadable' }; }
  let rec; try { rec = JSON.parse(txt); } catch (e) { return { rec: null, reason: 'existing-bad-json' }; }
  if (!plainObj(rec) || rec.version !== 1 || rec.ticker !== t) return { rec: null, reason: 'existing-envelope' };
  if (typeof rec.cik !== 'string' || cikOf(rec.cik) !== rec.cik || rec.source !== sourceOf(rec.cik) || rec.verification !== 'unverified') return { rec: null, reason: 'existing-envelope' };
  if (typeof rec.fetchedAt !== 'string' || !ISO_RE.test(rec.fetchedAt) || !Number.isFinite(Date.parse(rec.fetchedAt)) || new Date(rec.fetchedAt).toISOString() !== rec.fetchedAt) return { rec: null, reason: 'existing-fetchedAt' };
  if (Date.parse(rec.fetchedAt) > Date.parse(stamp)) return { rec: null, reason: 'existing-fetchedAt-future' };
  const n = rec.normalized;
  if (!F.validNormalized(n) || n.ticker !== t || cikOf(n.cik) !== rec.cik) return { rec: null, reason: 'existing-normalized' };
  // R4: 연간 자료 0개 파일도 식별자(CIK)는 결속된 상태로 돌려준다 — 같은 CIK일 때만 교체 허용(다른 회사로 자동 교체 금지).
  if (n.years.length < 1) return { rec: null, reason: 'existing-no-annual-data', emptyCik: rec.cik };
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
// 정규화 창 크기 = has/fundamental-filter.js YEARS(5, validNormalized가 그 이상 거부). 시험이 두 값 일치를 확인한다.
const WINDOW = 5;
// CR-FIN-P4-R3·R5·R6·R7: 새 응답이 기존 유효 성공보다 비었거나 후퇴하면 덮어쓰지 않고 '근거 확인 필요'로 보류한다(자동 승인·자동 정정 없음).
// R5: 최신 연도만이 아니라 기존 정상본의 모든 연도를 비교한다.
// R6(지피 1130): '정상 창 이동' 예외를 실제 최신 결산 진행에 묶는다.
//  - 기존 창 안쪽(기존 최신 결산과 기존 가장 오래된 결산 사이)에 기존에 없던 결산이 새로 끼면 보류(sec-inserted-year-review).
//    회계연도 변경·중첩 기간·비정상 기간일 수 있으나 그 판단 정책은 정하지 않았다 — 불확실 사례는 모두 사람 확인(최종 통합 전 검증 항목).
//  - 기존 연도가 새 결과에 없으면 보류(sec-regressed-years). 예외(정상 창 이동)는 모두 만족할 때만:
//    새 결과가 창(5개)을 꽉 채움 · 빠진 연도 수 ≤ 기존 최신 결산보다 뒤인 새 결산 수 · 빠진 연도가 기존 창의 가장 오래된 연속 꼬리 ·
//    빠진 연도가 새 창의 가장 오래된 결산보다 앞. 신규·짧은 이력 기업에 5개 연도를 요구하지 않고, 누락 없는 과거 보충(기존 가장 오래된 해 앞)은 허용.
//  - 겹치는 결산: 대표 공시일·항목별 출처 공시일 후퇴(sec-regressed-filed), 충돌 항목·후보 변경(sec-conflict-changed-review),
//    기존 값 있던 항목 누락(sec-field-dropped-review), 보존된 근거 소실·교체(R7: sec-evidence-dropped-review · sec-evidence-changed-review),
//    값 변경(정정 가능, sec-restatement-review).
//  - financial(금융업) 분류 변경(sec-financial-changed-review).
// R7 자동 허용 범위(현재 정규화 스키마에 '보존된' 근거만 비교 — SEC 원문 독립 검증 아님, verification은 계속 unverified):
//  - 출처 키(sources[k]): 같은 tag · 공시일 같으면 accn도 같아야, 공시일이 진행하면 accn 변경 허용(같은 값 재공시) · 기존 agree 태그는 모두 남아야.
//    키 소실(sec-evidence-dropped-review), tag 교체·같은 공시일 accn 교체(sec-evidence-changed-review), agree 태그 소실(dropped)은 보류.
//    새 출처 키 추가는 허용(값이 바뀌면 restatement로 잡힘).
//  - 충돌(conflicts): 필드 집합과 필드별 후보(tag·val·filed·accn) 집합이 순서 무관하게 같아야 함. 후보 추가·삭제·값·공시일 변경은 모두 보류.
// 반환: null 또는 { reason, end }(처음 걸린 결산일; 연도 무관이면 null).
const candKey = c => c.candidates.map(x => JSON.stringify([x.tag, x.val, x.filed, x.accn])).sort().join('|');
const conflictMap = r => new Map(r.conflicts.map(c => [String(c.field), candKey(c)]));
function regressionInfo(n, prev) {
  if (n.years.length < 1) return { reason: 'sec-no-annual-data', end: null };
  if (!prev) return null;
  const p = prev.normalized, newest = n.years[0], prevNewest = p.years[0], prevOldest = p.years[p.years.length - 1];
  if (newest.end < prevNewest.end) return { reason: 'sec-regressed-end', end: prevNewest.end };
  if (n.financial !== p.financial) return { reason: 'sec-financial-changed-review', end: null };
  const byEnd = new Map(n.years.map(r => [r.end, r])), prevEnds = new Set(p.years.map(r => r.end));
  const oldestNew = n.years[n.years.length - 1].end, full = n.years.length >= WINDOW;
  const ins = n.years.find(r => !prevEnds.has(r.end) && r.end < prevNewest.end && r.end > prevOldest.end);
  if (ins) return { reason: 'sec-inserted-year-review', end: ins.end };
  const missing = p.years.filter(b => !byEnd.has(b.end));
  if (missing.length) {
    const adv = n.years.filter(r => r.end > prevNewest.end).length, tail = p.years.slice(p.years.length - missing.length);
    const move = full && missing.length <= adv && missing.every((b, i) => b === tail[i] && b.end < oldestNew);
    if (!move) return { reason: 'sec-regressed-years', end: missing[0].end };
  }
  for (const b of p.years) {
    const a = byEnd.get(b.end);
    if (!a) continue;
    if (a.filed < b.filed) return { reason: 'sec-regressed-filed', end: b.end };
    for (const k of Object.keys(b.sources)) { const x = a.sources[k]; if (x && x.filed < b.sources[k].filed) return { reason: 'sec-regressed-filed', end: b.end }; }
    // 충돌 변경을 먼저 본다(정규화는 충돌 항목 값을 null로 두고 sources에서 빼므로, 그 경우 '근거 소실·누락'이 아니라 '충돌'로 구분).
    const ca = conflictMap(a), cb = conflictMap(b);
    if (ca.size !== cb.size || [...cb].some(([f, key]) => ca.get(f) !== key)) return { reason: 'sec-conflict-changed-review', end: b.end };
    // 값이 있던 항목 자체가 빠지면 '항목 누락'으로(근거 소실보다 구체적), 값은 남았는데 보존 근거만 빠지면 R7 근거 소실.
    if (YEAR_NUMS.some(k => b[k] !== null && b[k] !== undefined && (a[k] === null || a[k] === undefined))) return { reason: 'sec-field-dropped-review', end: b.end };
    for (const k of Object.keys(b.sources)) {
      const x = a.sources[k], y = b.sources[k];
      if (!plainObj(x)) return { reason: 'sec-evidence-dropped-review', end: b.end };
      if (x.tag !== y.tag || (x.filed === y.filed && x.accn !== y.accn)) return { reason: 'sec-evidence-changed-review', end: b.end };
      const xa = Array.isArray(x.agree) ? x.agree : [];
      if ((Array.isArray(y.agree) ? y.agree : []).some(t => !xa.includes(t))) return { reason: 'sec-evidence-dropped-review', end: b.end };
    }
    if (YEAR_NUMS.some(k => a[k] !== b[k])) return { reason: 'sec-restatement-review', end: b.end };
  }
  return null;
}
const regressionOf = (n, prev) => { const x = regressionInfo(n, prev); return x ? x.reason : null; };
// CR-FIN-P4-R8(지피 1330): 기존 최신 결산 '뒤'에 새로 들어온 결산이 실제로 이어지는 독립 연간 기간인지 raw 근거로 확인한다.
// fundamental-filter.js는 각 flow 기간 길이(350~380일)만 보고 서로 다른 결산 사이 중첩은 보지 않으며 start를 보존하지 않는다.
// 그래서 정규화 스키마는 그대로 두고, 그 해의 선택된 flow 근거(sources·충돌 후보·agree 태그 = 같은 태그·같은 결산일·같은 값의
// FY 10-K/10-K/A 행)의 실제 start를 raw에서 찾아 비교한다.
//  - start가 직전 결산일(기존 최신 또는 바로 앞 새 결산) 이하 → 명백한 중첩: sec-period-overlap-review.
//  - start를 못 찾음 · 행마다 start가 다름 · start가 직전 결산 다음날이 아님(공백) → 정상 연간 진행 입증 불가: sec-period-unproven-review.
// 회계연도 변경·53주·단기 결산 정책은 정하지 않는다 — 직전 결산 다음날에 시작하는 경우만 자동 허용, 나머지는 사람 확인.
// 범위: 기존 성공 파일이 있을 때 그 최신 결산보다 뒤인 결산만(기존 창 안쪽 삽입은 R6 sec-inserted-year-review가 막음).
// 최초 수집·과거 보충·겹치는 기존 연도의 기간 근거는 R9 windowInfo가 전체 창에서 확인한다.
const FLOW_FIELDS = ['revenue', 'operatingIncome', 'netIncome', 'ocf', 'capex', 'interest'];
const DAY_MS = 86400000, nextDay = s => new Date(Date.parse(s + 'T00:00:00Z') + DAY_MS).toISOString().slice(0, 10);
// CR-FIN-P4-R9(지피 1530): 근거 행 선택을 fundamental-filter.js annualEntries와 같은 규칙으로 다시 계산한다.
// 같은 태그·같은 결산일의 유효 행(숫자 val·실제 날짜 filed·10-K/10-K/A·FY, flow면 실제 start·350~380일, 비flow면 start 없음) 중
// 가장 늦은 filed 행이 정규화가 고른 행이다. 그 최신 filed 동률 행끼리 값·start·accn이 다르면 정규화가 순서로 임의 선택한 것이므로 모호(보류).
// '같은 값의 무관한 과거 행'은 선정 근거가 아니다 — 선택된 행(대표 tag는 filed·accn까지 결속)만 쓴다.
function selectRow(gaap, tag, end, flow) {
  const f = typeof tag === 'string' && Object.prototype.hasOwnProperty.call(gaap, tag) ? gaap[tag] : null, u = plainObj(f) && plainObj(f.units) ? f.units.USD : null;
  if (!Array.isArray(u)) return { bad: 'sec-evidence-unproven-review' };
  const ok = u.filter(e => plainObj(e) && typeof e.val === 'number' && Number.isFinite(e.val) && e.end === end && realDay(e.filed) && (e.form === '10-K' || e.form === '10-K/A') && e.fp === 'FY' &&
    (flow ? realDay(e.start) && (Date.parse(e.end) - Date.parse(e.start)) / DAY_MS >= 350 && (Date.parse(e.end) - Date.parse(e.start)) / DAY_MS <= 380 : e.start === undefined));
  if (!ok.length) return { bad: 'sec-evidence-unproven-review' };
  const max = ok.reduce((m, e) => (e.filed > m ? e.filed : m), ''), top = ok.filter(e => e.filed === max);
  const acc = e => (typeof e.accn === 'string' ? e.accn : null);
  if (new Set(top.map(e => JSON.stringify([e.val, flow ? e.start : null, acc(e)]))).size > 1) return { bad: 'sec-evidence-ambiguous-review' };
  return { val: top[0].val, filed: top[0].filed, accn: acc(top[0]), start: flow ? top[0].start : null };
}
// 한 결산의 보존 근거(sources 대표 tag·agree 태그·충돌 후보)를 raw의 선택된 행과 대조하고 flow 기간 start를 하나로 입증한다.
// today가 문자열이면 모든 선택된 행(agree 대체 태그 포함 — R2 남은 구멍)의 공시일이 결산일 이상·today 이하인지도 본다.
// 반환: { start } 또는 { reason }. 원문 독립 검증 아님 — 이번 raw 안의 내부 일관성만.
function yearEvidence(raw, yr, today) {
  const gaap = plainObj(raw) && plainObj(raw.facts) ? raw.facts['us-gaap'] : null;
  if (!plainObj(gaap) || !plainObj(yr) || !realDay(yr.end) || !plainObj(yr.sources) || !Array.isArray(yr.conflicts)) return { reason: 'sec-evidence-unproven-review' };
  const starts = new Set(); let maxFiled = '';
  const take = (x, flow) => {
    if (typeof today === 'string' && !filedOk(x.filed, yr.end, today)) return 'sec-evidence-date-review';
    if (x.filed > maxFiled) maxFiled = x.filed;
    if (flow) starts.add(x.start);
    return null;
  };
  for (const k of Object.keys(yr.sources)) {
    const s = yr.sources[k], flow = FLOW_FIELDS.includes(k);
    if (!plainObj(s)) return { reason: 'sec-evidence-unproven-review' };
    const p = selectRow(gaap, s.tag, yr.end, flow);
    if (p.bad) return { reason: p.bad };
    if (p.filed !== s.filed || p.accn !== s.accn || (YEAR_NUMS.includes(k) && p.val !== yr[k])) return { reason: 'sec-evidence-unproven-review' };
    let bad = take(p, flow); if (bad) return { reason: bad };
    for (const t of Array.isArray(s.agree) ? s.agree : []) {
      const a = selectRow(gaap, t, yr.end, flow);
      if (a.bad) return { reason: a.bad };
      if (a.val !== p.val) return { reason: 'sec-evidence-unproven-review' };
      bad = take(a, flow); if (bad) return { reason: bad };
    }
  }
  for (const c of yr.conflicts) {
    if (!plainObj(c) || !Array.isArray(c.candidates)) return { reason: 'sec-evidence-unproven-review' };
    const flow = FLOW_FIELDS.includes(c.field);
    for (const x of c.candidates) {
      const g = plainObj(x) ? selectRow(gaap, x.tag, yr.end, flow) : { bad: 'sec-evidence-unproven-review' };
      if (g.bad) return { reason: g.bad };
      if (g.val !== x.val || g.filed !== x.filed || g.accn !== x.accn) return { reason: 'sec-evidence-unproven-review' };
      const bad = take(g, flow); if (bad) return { reason: bad };
    }
  }
  if (maxFiled !== yr.filed || starts.size !== 1) return { reason: 'sec-evidence-unproven-review' };
  return { start: [...starts][0] };
}
// R8 최신 진행 관문용(R9부터 선택 규칙 결속): 입증 못 하면 null.
function flowStartOf(raw, yr) { const x = yearEvidence(raw, yr, null); return x.start || null; }
// CR-FIN-P4-R9: 기존 파일 존재 여부와 무관하게 '이번에 저장할 전체 창'의 기간 근거를 확인한다(최초 수집·빈 기존 파일·과거 보충·겹치는 기존 연도 포함).
//  - 각 결산: yearEvidence 통과(선택 행 결속·모호성·agree 포함 공시일·start 단일).
//  - 인접 결산(오래된 → 최신): 새 결산 start ≤ 앞 결산일 → sec-period-overlap-review, start가 앞 결산 다음날이 아님(공백 — 오래된 공시 누락일 수 있음)
//    → sec-period-unproven-review. 공백을 '정상 연속 연간 이력'으로 단정하지 않는다(후속 소비자 계약 전 자동 판단 금지).
// 기존 파일에는 start가 없으므로 '예전 원문과 같은 start'를 증명하지 않는다 — 이번 raw 내부 일관성만. 저장 스키마 변경 없음.
function windowInfo(n, raw, today) {
  if (!n || !Array.isArray(n.years) || !n.years.length) return null;
  const ys = n.years.slice().reverse(), starts = [];
  for (const r of ys) { const x = yearEvidence(raw, r, today); if (x.reason) return { reason: x.reason, end: r.end }; starts.push(x.start); }
  for (let i = 1; i < ys.length; i++) {
    if (starts[i] <= ys[i - 1].end) return { reason: 'sec-period-overlap-review', end: ys[i].end };
    if (starts[i] !== nextDay(ys[i - 1].end)) return { reason: 'sec-period-unproven-review', end: ys[i].end };
  }
  return null;
}
function periodInfo(n, prev, raw) {
  if (!prev || !n || !Array.isArray(n.years)) return null;
  let before = prev.normalized.years[0].end;
  const adv = n.years.filter(r => r.end > before).slice().reverse();
  for (const r of adv) {
    const s = flowStartOf(raw, r);
    if (s !== null && s <= before) return { reason: 'sec-period-overlap-review', end: r.end };
    if (s === null || s !== nextDay(before)) return { reason: 'sec-period-unproven-review', end: r.end };
    before = r.end;
  }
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
    // 기존 파일: 없음(ENOENT) → 새로 씀 / 형식은 맞지만 연간 자료 0개 → 같은 CIK일 때만 새로 씀 / 유효 성공(같은 CIK) → 전 연도 후퇴 검사 /
    // 그 외(읽기 오류·손상·위조·미래 시각·내부 식별자 불일치) 또는 다른 CIK → 덮지 않고 근거 확인 필요.
    const ex = inspectExisting(outDir, t, stamp);
    if (ex.reason && ex.reason !== 'existing-no-annual-data') { items[t] = { ok: false, reason: 'sec-existing-review', detail: ex.reason, reviewNeeded: true, checkedAt: stamp }; continue; }
    const exCik = ex.rec ? ex.rec.cik : ex.emptyCik;
    if (exCik !== undefined && exCik !== cik) { items[t] = { ok: false, reason: 'sec-cik-changed-review', reviewNeeded: true, checkedAt: stamp }; continue; }
    const back = regressionInfo(n, ex.rec) || periodInfo(n, ex.rec, raw) || windowInfo(n, raw, stamp.slice(0, 10));
    if (back) { items[t] = Object.assign({ ok: false, reason: back.reason, reviewNeeded: true, checkedAt: stamp }, back.end ? { detail: back.end } : {}); continue; }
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
module.exports = { run, readTickers, GAP_MS, WINDOW, buildMap, checkStagedPaths, datesOk, inspectExisting, regressionOf, regressionInfo, periodInfo, flowStartOf, windowInfo, yearEvidence };
if (require.main === module) {
  const root = path.join(__dirname, '..');
  (async () => {
    const r = await run({ fetchFn: fetch, outDir: path.join(root, 'data', 'fundamentals'), tickers: readTickers(path.join(root, 'data', 'fundamentals', 'tickers.json')), ua: process.env.SEC_USER_AGENT, log: console.log });
    process.exit(r.ok ? 0 : 1);
  })().catch(() => { console.log('fetch-sec-facts-failed'); process.exit(1); });
}
