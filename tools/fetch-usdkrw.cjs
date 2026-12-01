#!/usr/bin/env node
'use strict';
/* 원/달러 일별 환율을 받아 data/fx/usdkrw.json 하나만 저장한다(앱이 같은 사이트 정적 JSON으로 읽음). 워크플로는 비활성 초안(tools/workflow-drafts/).
 * 왜: 전체·해외·연금 계좌 알파는 원화 평가 vs 달러 지수(QQQ)라 기간별 환율 없이는 계산할 수 없다(순태씨 2026-11-28 '1번으로 하자').
 * 출처 두 개:
 *   1) Yahoo Finance KRW=X 일별 종가(비공식, 이용·재배포 권리 미확인) — https://query1.finance.yahoo.com/v8/finance/chart/KRW=X
 *      날짜 = 응답 meta.exchangeTimezoneName(거래소 현지) 기준 일자. 오늘(UTC) 이후 미완성 봉은 버림.
 *   2) 미국 연준 H.10(FRED DEXKOUS, 뉴욕 정오 매입률, 공식·약 1주 지연) — https://fred.stlouisfed.org/graph/fredgraph.csv?id=DEXKOUS
 *   두 출처는 같은 날짜 라벨이라도 관측 시각이 다르다(거래소 현지 종가 vs 뉴욕 정오) → 1% 허용차로만 대조.
 *   같은 날짜가 둘 다 있으면 차이 1% 이내만 'ok', 넘으면 'conflict'(앱은 보류). 연준 자료가 없는 날짜는 'unchecked'(야후 단독), 야후가 없으면 'fred'(연준 단독).
 * 기존 근거 보전(지피 CR-FX-2, 12-01): 기존 성공 파일을 먼저 검증해 읽고, 이번에 성공한 출처가 기존에 있던 날짜를 빠뜨리거나 값을 바꾸면
 *   자동으로 덮지 않고 'review-required'로 중단(기존 파일 바이트 그대로). 이번에 실패한 출처의 기존 값은 그대로 이어 쓴다(부분 장애로 대조 상태를 잃지 않음).
 *   보존 기간(약 10년) 밖으로 밀려난 오래된 날짜만 정상적으로 빠진다. 기존 파일이 읽히지 않거나 형식이 이상하면 중단(사람 확인).
 *   응답 형식 이상(통화 누락·종목 다름·열 수 다름·같은 날짜 상충·범위 밖 값)이면 그 출처는 실패로 처리하고, 빈 응답은 성공으로 치지 않는다.
 *   요청 하나당 30초 제한(응답 본문 읽기까지 포함)·8MB 상한(본문 스트림 바이트를 세다가 넘으면 즉시 취소). 둘 다 실패하면 아무것도 쓰지 않고 실패(재시도·우회 없음).
 * 날짜 계약(지피 CR-FX-R2-1, 12-01): 보존 창 = 수집 시각 − KEEP_DAYS(3600일, has/fx-history.js). 야후 요청 range=10y는 최소 3652일(윤년 포함)이라
 *   보존 창을 52일 이상 여유로 덮고, 연준 CSV는 전체 이력이라 덮는다. 그래서 창 안의 기존 날짜가 응답에서 빠지면 정상 롤링이 아니라 이상(review-required)이고,
 *   창 밖으로 밀린 날짜만 정상적으로 빠진다. 창 밖 응답 날짜는 저장하지 않는다.
 * 충돌 관문(지피 CR-FX-R2-1): 이번 응답끼리만이 아니라 기존 보전 값과 합친 최종 후보 전체로 본다.
 *   ① 최종 후보의 대조 날짜(ok+conflict) 중 충돌 5% 초과 ② 이번에 새로 대조된 날짜(이전 파일과 다른 ok/conflict)가 20개 이상이면 그중 충돌 5% 초과
 *   — 둘 중 하나면 저장하지 않고 기존 바이트 유지(부분 장애 때 한 출처가 기존 단독 날짜를 대량으로 채우며 생기는 충돌 포함). 기존 충돌 보전은 ①에만 들어간다.
 * 저장 직전 연속성(지피 CR-FX-R3-1·R3-2): 새 후보에 앱과 같은 FX.continuity를 적용한다. 같은 수집 시각·같은 내용이면 저장하지 않음(no-op),
 *   수집 시각·관측일 후퇴·같은 수집 시각 다른 내용·실패 출처가 새 값을 들여옴·창 안 근거 소실이면 'review-required'로 중단(기존 바이트 유지).
 * 비밀값·API 키 없음. 앱·GAS·사용자 자료 변경 없음. 투자 자문 아님. */
const fs = require('fs'), path = require('path'), FX = require('../has/fx-history.js');
const YAHOO_URL = FX.SOURCES.yahoo.url, FRED_URL = FX.SOURCES.fred.url;
const MAX_BYTES = 8 * 1024 * 1024, MIN_V = 500, MAX_V = 3000, TOL = FX.TOL, MIN_POINTS = 200, KEEP_DAYS = FX.KEEP_DAYS, TIMEOUT_MS = 30000;
const NEW_PAIR_MIN = 20, CONFLICT_MAX = 0.05;
const DAYRE = /^\d{4}-\d{2}-\d{2}$/;
function day(s) { if (typeof s !== 'string' || !DAYRE.test(s)) return false; const t = Date.parse(s + 'T00:00:00Z'); return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s; }
function okV(v) { return typeof v === 'number' && Number.isFinite(v) && v >= MIN_V && v <= MAX_V; }
const r2 = (v) => Math.round(v * 100) / 100;
/* 요청 하나: 연결부터 본문 끝까지 timeoutMs 안. 본문은 스트림으로 바이트를 세며 읽고 MAX_BYTES를 넘는 순간 취소(전부 받아 두고 길이 재지 않음). */
async function getText(fetchFn, url, timeoutMs) {
  const limit = typeof timeoutMs === 'number' && timeoutMs > 0 ? timeoutMs : TIMEOUT_MS;
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  const opt = { method: 'GET', redirect: 'follow', headers: { 'User-Agent': 'HAS-portfolio fx (GitHub Actions)' } };
  if (ac) opt.signal = ac.signal;
  let timer = null, reader = null, timedOut = false;
  const timeout = new Promise((resolve) => { timer = setTimeout(() => { timedOut = true; try { if (ac) ac.abort(); } catch (e) {} try { if (reader) reader.cancel().catch(() => {}); } catch (e) {} resolve({ fail: 'timeout' }); }, limit); });
  const work = (async () => {
    const res = await fetchFn(url, opt);
    if (timedOut) return { fail: 'timeout' };
    if (!res || typeof res.status !== 'number') return { fail: 'http-none' };
    if (res.status !== 200) return { fail: 'http-' + res.status };
    const len = res.headers && typeof res.headers.get === 'function' ? Number(res.headers.get('content-length')) : NaN;
    if (Number.isFinite(len) && len > MAX_BYTES) { try { if (res.body && res.body.cancel) await res.body.cancel(); } catch (e) {} return { fail: 'too-large' }; }
    if (!res.body || typeof res.body.getReader !== 'function') return { fail: 'no-body' };
    reader = res.body.getReader();
    const chunks = []; let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (timedOut) return { fail: 'timeout' };
      if (done) break;
      const buf = Buffer.from(value.buffer ? new Uint8Array(value.buffer, value.byteOffset, value.byteLength) : value);
      total += buf.length;
      if (total > MAX_BYTES) { try { await reader.cancel(); } catch (e) {} return { fail: 'too-large' }; }
      chunks.push(buf);
    }
    return { text: Buffer.concat(chunks, total).toString('utf8') };
  })();
  try { return await Promise.race([work, timeout]); }
  catch (e) { return timedOut ? { fail: 'timeout' } : Promise.reject(e); }
  finally { clearTimeout(timer); work.catch(() => {}); }
}
function localDay(ms, tz) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(ms));
  const g = (t) => (parts.find((p) => p.type === t) || {}).value; return g('year') + '-' + g('month') + '-' + g('day');
}
/* Yahoo chart JSON → {날짜: 종가}. 날짜 = 거래소 현지(meta.exchangeTimezoneName) 일자. 통화 KRW 필수, null 종가(휴일)는 건너뜀. */
function parseYahoo(text, today) {
  const j = JSON.parse(text), r = j && j.chart && Array.isArray(j.chart.result) ? j.chart.result[0] : null;
  if (!r || !r.meta || r.meta.symbol !== 'KRW=X' || r.meta.currency !== 'KRW') throw new Error('yahoo-shape');
  const tz = r.meta.exchangeTimezoneName;
  if (typeof tz !== 'string' || !tz) throw new Error('yahoo-shape');
  try { localDay(0, tz); } catch (e) { throw new Error('yahoo-shape'); }
  const ts = r.timestamp, q = r.indicators && r.indicators.quote && r.indicators.quote[0], c = q && q.close;
  if (!Array.isArray(ts) || !Array.isArray(c) || ts.length !== c.length) throw new Error('yahoo-shape');
  const out = {};
  for (let i = 0; i < ts.length; i++) {
    if (!Number.isSafeInteger(ts[i])) throw new Error('yahoo-shape');
    if (c[i] === null) continue;
    if (!okV(c[i])) throw new Error('yahoo-range');
    const d = localDay(ts[i] * 1000, tz); if (!day(d)) throw new Error('yahoo-shape');
    if (today && d >= today) continue;   // 미완성 봉
    const v = r2(c[i]);
    if (Object.prototype.hasOwnProperty.call(out, d) && out[d] !== v) throw new Error('yahoo-duplicate-conflict');
    out[d] = v;
  }
  return out;
}
/* FRED CSV(observation_date,DEXKOUS) → {날짜: 값}. 휴일은 '.' 또는 빈 칸. 열 2개·날짜 형식·중복 없음 필수. */
function parseFred(text, today) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (!lines.length || !/^(observation_date|DATE),DEXKOUS$/i.test(lines[0].trim())) throw new Error('fred-shape');
  const out = {}, seen = new Set();
  for (const line of lines.slice(1)) {
    const cols = line.trim().split(',');
    if (cols.length !== 2 || !day(cols[0])) throw new Error('fred-shape');
    const [d, v] = cols;
    if (seen.has(d)) throw new Error('fred-duplicate');
    seen.add(d);
    if (v === '' || v === '.') continue;
    if (!/^\d+(\.\d+)?$/.test(v)) throw new Error('fred-shape');
    const n = Number(v); if (!okV(n)) throw new Error('fred-range');
    if (today && d >= today) continue;
    out[d] = r2(n);
  }
  return out;
}
function pointOf(d, yv, fv) {
  if (yv !== undefined && fv !== undefined) return { d, v: yv, fred: fv, check: Math.abs(yv - fv) / fv <= TOL ? 'ok' : 'conflict' };
  if (yv !== undefined) return { d, v: yv, check: 'unchecked' };
  return { d, v: fv, fred: fv, check: 'fred' };
}
/* 기존 근거(prev: FX.parse 결과 또는 null)와 이번 응답을 출처별로 합친다.
 * 이번에 성공한 출처가 기존 값을 빠뜨리거나 바꾸면 review에 기록(덮지 않음). 실패한 출처의 기존 값은 이어 씀. */
function combine(prev, y, f, yOk, fOk, stamp) {
  const cut = new Date(Date.parse(stamp) - KEEP_DAYS * 86400000).toISOString().slice(0, 10), today = stamp.slice(0, 10);
  const Y = {}, F = {}, review = [];
  for (const d of Object.keys(y)) if (d >= cut && d < today) Y[d] = y[d];
  for (const d of Object.keys(f)) if (d >= cut && d < today) F[d] = f[d];
  let retainedY = 0, retainedF = 0;
  for (const e of prev && prev.ok ? prev.points : []) {
    if (e.d < cut) continue;   // 정상 보존 기간 이동
    const ey = e.check === 'fred' ? undefined : e.v, ef = e.fred;
    if (ey !== undefined) {
      if (!yOk) { if (Y[e.d] === undefined) { Y[e.d] = ey; retainedY++; } }
      else if (Y[e.d] === undefined) review.push('yahoo-missing ' + e.d);
      else if (Y[e.d] !== ey) review.push('yahoo-changed ' + e.d);
    }
    if (ef !== undefined) {
      if (!fOk) { if (F[e.d] === undefined) { F[e.d] = ef; retainedF++; } }
      else if (F[e.d] === undefined) review.push('fred-missing ' + e.d);
      else if (F[e.d] !== ef) review.push('fred-changed ' + e.d);
    }
  }
  const dates = Array.from(new Set(Object.keys(Y).concat(Object.keys(F)))).sort();
  return { points: dates.map((d) => pointOf(d, Y[d], F[d])), review, retained: retainedY + retainedF, retainedY, retainedF };
}
/* 충돌 관문(CR-FX-R2-1): 최종 후보 전체 + 이번에 새로 대조된 날짜. prev = FX.parse 결과 또는 null. */
function conflictGate(prev, points) {
  const old = Object.create(null);
  for (const e of prev && prev.ok ? prev.points : []) old[e.d] = e;
  let pairs = 0, conflicts = 0, newPairs = 0, newConflicts = 0;
  for (const p of points) {
    if (p.check !== 'ok' && p.check !== 'conflict') continue;
    pairs++; if (p.check === 'conflict') conflicts++;
    const o = old[p.d];
    if (!o || o.check !== p.check || o.v !== p.v || o.fred !== p.fred) { newPairs++; if (p.check === 'conflict') newConflicts++; }
  }
  const total = pairs > 0 && conflicts / pairs > CONFLICT_MAX, fresh = newPairs >= NEW_PAIR_MIN && newConflicts / newPairs > CONFLICT_MAX;
  return { ok: !total && !fresh, pairs, conflicts, newPairs, newConflicts };
}
/* 키 순서와 무관한 정규화 문자열(같은 세대 같은 문서 판정용) */
function canon(v) { if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']'; if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}'; return JSON.stringify(v); }
function readExisting(outFile, now) {
  let text;
  try { text = fs.readFileSync(outFile, 'utf8'); } catch (e) { return e && e.code === 'ENOENT' ? { none: true } : { fail: 'existing-unreadable' }; }
  try { const raw = JSON.parse(text), p = FX.parse(raw, now); return p.ok ? { parsed: p, raw } : { fail: 'existing-invalid' }; } catch (e) { return { fail: 'existing-invalid' }; }
}
async function run(opts) {
  const { fetchFn, outFile, now, log, timeoutMs } = opts, say = log || (() => {}), stamp = (now || new Date()).toISOString(), today = stamp.slice(0, 10);
  const ex = readExisting(outFile, Date.parse(stamp));
  if (ex.fail) { say('fx-hold ' + ex.fail); return { ok: false, reason: ex.fail }; }
  const got = {};
  for (const [k, url, parse] of [['yahoo', YAHOO_URL, parseYahoo], ['fred', FRED_URL, parseFred]]) {
    try {
      const r = await getText(fetchFn, url, timeoutMs); if (r.fail) { got[k] = { fail: r.fail }; continue; }
      const map = parse(r.text, today); got[k] = Object.keys(map).length ? { map } : { fail: k + '-empty' };
    } catch (e) { got[k] = { fail: FX.failCode(k, e && e.message) ? e.message : 'fetch-or-parse-failed' }; }
  }
  const yOk = !!got.yahoo.map, fOk = !!got.fred.map, y = got.yahoo.map || {}, f = got.fred.map || {};
  if (!yOk && !fOk) { say('fx-failed yahoo=' + got.yahoo.fail + ' fred=' + got.fred.fail); return { ok: false, reason: 'both-failed' }; }
  const c = combine(ex.parsed || null, y, f, yOk, fOk, stamp);
  if (c.review.length) { say('fx-review-required ' + c.review.length + ' ' + c.review.slice(0, 5).join(', ')); return { ok: false, reason: 'review-required', review: c.review }; }
  const gate = conflictGate(ex.parsed || null, c.points);   // 기존 보전 값과 합친 최종 후보 기준 — 출처 이상(단위·종목 바뀜 등)·부분 장애 대량 충돌이면 저장 안 함
  if (!gate.ok) { say('fx-too-many-conflicts ' + gate.conflicts + '/' + gate.pairs + ' new ' + gate.newConflicts + '/' + gate.newPairs); return { ok: false, reason: 'too-many-conflicts', gate }; }
  const points = c.points, conflicts = points.filter((p) => p.check === 'conflict').length, checked = points.filter((p) => p.check === 'ok').length;
  if (points.length < MIN_POINTS) { say('fx-too-few ' + points.length); return { ok: false, reason: 'too-few-points' }; }
  const st = FX.sourceStats(points);
  const doc = {
    version: 1, pair: 'USDKRW', unit: 'KRW per 1 USD', fetchedAt: stamp,
    sources: {
      yahoo: { name: FX.SOURCES.yahoo.name, url: YAHOO_URL, status: yOk ? 'ok' : got.yahoo.fail, latest: st.yahoo.latest, retained: c.retainedY },
      fred: { name: FX.SOURCES.fred.name, url: FRED_URL, status: fOk ? 'ok' : got.fred.fail, latest: st.fred.latest, retained: c.retainedF }
    },
    tolerance: TOL, verification: 'unverified', points
  };
  const np = FX.parse(doc, Date.parse(stamp));
  if (!np.ok) { say('fx-self-check-failed'); return { ok: false, reason: 'self-check-failed' }; }
  if (ex.parsed) {
    const same = canon(ex.raw) === canon(doc);
    if (same && ex.parsed.fetchedAt === stamp) { say('fx-unchanged same generation'); return { ok: true, unchanged: true, doc: ex.raw, retained: 0 }; }
    const cont = FX.continuity(ex.parsed, np, same);
    if (!cont.ok) { const why = cont.reason + (cont.d ? ' ' + cont.d : ''); say('fx-review-required ' + why); return { ok: false, reason: 'review-required', review: [why] }; }
  }
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  const tmp = outFile + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(doc)); fs.renameSync(tmp, outFile);
  say('fx-done points=' + points.length + ' checked=' + checked + ' conflicts=' + conflicts + ' retained=' + c.retained + ' yahoo=' + doc.sources.yahoo.status + ' fred=' + doc.sources.fred.status);
  return { ok: true, doc, retained: c.retained };
}
module.exports = { run, getText, parseYahoo, parseFred, combine, conflictGate, YAHOO_URL, FRED_URL, TOL, TIMEOUT_MS, MAX_BYTES, KEEP_DAYS, NEW_PAIR_MIN };
if (require.main === module) {
  (async () => { const r = await run({ fetchFn: fetch, outFile: path.join(__dirname, '..', 'data', 'fx', 'usdkrw.json'), log: console.log }); process.exit(r.ok ? 0 : 1); })()
    .catch(() => { console.log('fetch-usdkrw-failed'); process.exit(1); });
}
