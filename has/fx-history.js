/* 원/달러 일별 환율(data/fx/usdkrw.json, tools/fetch-usdkrw.cjs가 수집) 검증·조회. 읽기 전용, 저장·주문 없음.
 * 용도: 달러 지수(QQQ) 수익률을 원화로 환산해 원화 평가 계좌와 같은 통화로 알파를 계산(순태씨 2026-11-28 '1번으로 하자').
 *   QQQ 원화 수익률 = (1 + 달러 수익률) × (끝 환율 / 시작 환율) − 1
 * 규칙(지피 CR-FX-1, 12-01): 문서 형식·단위·날짜·값 범위(500~3000원)·출처/대조 메타데이터·각 날짜의 대조 상태와 값이
 *   하나라도 어긋나면 전체를 쓰지 않는다. 대조 상태는 고유 문자열 4개(ok·conflict·fred·unchecked)만 인정하고,
 *   ok/conflict는 연준 값(fred)과 실제 1% 계산이 일치해야 하며, fred는 연준 값 그대로, unchecked는 연준 값이 없어야 한다.
 *   지수 관측일 당일 또는 그 이전 최대 4일 안에서 '가장 가까운 관측일'만 본다. 그 날이 출처 충돌(conflict)이면 더 이전 값으로
 *   넘어가지 않고 보류(fx-source-conflict). 휴일·결측으로 이전 날짜를 대신 쓰면 대체일·시차를 돌려준다.
 *   수집 시각이 미래(+5분 초과)면 전체 보류. 대조 전(unchecked)·연준 단독(fred)은 미검증 표시. 결과는 항상 미검증 참고값. 투자 자문 아님.
 * 출처 메타데이터 결속(지피 CR-FX-R2-2, 12-01): 출처 이름·주소는 수집 도구와 같은 고정값만, 상태는 'ok' 또는 정해진 실패 코드만.
 *   각 출처 latest·retained는 날짜별 자료에서 다시 계산한 값과 같아야 한다(야후 = fred 아닌 날짜, 연준 = unchecked 아닌 날짜).
 *   성공(ok) 출처는 보존 창 안 관측 1개 이상·이어 쓴 값 0개, 실패 출처는 그 출처 값 전부가 이전 파일에서 이어 쓴 값(retained = 개수).
 *   모든 날짜는 보존 창(수집일 − KEEP_DAYS) 안. 이 모듈은 네트워크 요청을 하지 않는다(주소는 출처 식별용 상수). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.HASFxHistory = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var DAYRE = /^\d{4}-\d{2}-\d{2}$/, ISO = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?Z$/;
  var MAX_GAP_DAYS = 4, MIN_V = 500, MAX_V = 3000, MAX_POINTS = 5000, SKEW_MS = 5 * 60000, TOL = 0.01;
  var CHECKS = ['ok', 'unchecked', 'fred', 'conflict'], POINT_KEYS = ['d', 'v', 'check', 'fred'], SOURCE_KEYS = ['yahoo', 'fred'];
  /* 보존 창: 수집 시각에서 3600일. 야후 요청 range=10y(최소 3652일)와 연준 전체 이력이 모두 이 창을 덮는다(여유 52일 이상, 윤년 포함). */
  var KEEP_DAYS = 3600, DAY_MS = 86400000;
  var SOURCES = Object.freeze({
    yahoo: Object.freeze({ name: 'Yahoo Finance KRW=X 일별 종가(비공식·거래소 현지 일자)', url: 'https://query1.finance.yahoo.com/v8/finance/chart/KRW=X?range=10y&interval=1d' }),
    fred: Object.freeze({ name: '미국 연준 H.10 (FRED DEXKOUS, 뉴욕 정오 매입률)', url: 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=DEXKOUS' })
  });
  var SOURCE_FIELDS = ['name', 'url', 'status', 'latest', 'retained'];
  var FAIL_COMMON = ['timeout', 'too-large', 'no-body', 'fetch-or-parse-failed', 'http-none'];
  var FAIL_OWN = { yahoo: ['yahoo-shape', 'yahoo-range', 'yahoo-duplicate-conflict', 'yahoo-empty'], fred: ['fred-shape', 'fred-range', 'fred-duplicate', 'fred-empty'] };
  function failCode(key, s) { return typeof s === 'string' && (FAIL_COMMON.indexOf(s) >= 0 || FAIL_OWN[key].indexOf(s) >= 0 || /^http-[1-5]\d\d$/.test(s)); }
  function cutOf(fetchedAt) { return new Date(Date.parse(fetchedAt) - KEEP_DAYS * DAY_MS).toISOString().slice(0, 10); }
  /* 출처별 관측: 야후 = check가 fred가 아닌 날짜, 연준 = check가 unchecked가 아닌 날짜 */
  function sourceStats(points) {
    var st = { yahoo: { n: 0, latest: null }, fred: { n: 0, latest: null } };
    for (var i = 0; i < points.length; i++) {
      var c = points[i].check;
      if (c !== 'fred') { st.yahoo.n++; st.yahoo.latest = points[i].d; }
      if (c !== 'unchecked') { st.fred.n++; st.fred.latest = points[i].d; }
    }
    return st;
  }
  var own = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  function plain(o) { return !!o && typeof o === 'object' && !Array.isArray(o) && Object.prototype.toString.call(o) === '[object Object]'; }
  function day(s) { if (typeof s !== 'string' || !DAYRE.test(s)) return false; var t = Date.parse(s + 'T00:00:00Z'); return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s; }
  function okV(v) { return typeof v === 'number' && Number.isFinite(v) && v >= MIN_V && v <= MAX_V; }
  function isCheck(c) { return typeof c === 'string' && CHECKS.indexOf(c) >= 0; }
  /* 수집 도구와 같은 식: |야후 − 연준| / 연준 ≤ 1% 이면 ok */
  function withinTol(v, f) { return Math.abs(v - f) / f <= TOL; }
  /* strict(문서 읽기 경계, 지피 CR-FX-R3-2): 관측일 < 수집일(수집 도구가 미완성 당일 봉을 버리는 것과 같은 조건). 공개 pointOk 기본은 기존대로 ≤. */
  function pointOk(x, limit, strict) {
    if (!plain(x)) return false;
    var keys = Object.keys(x); for (var i = 0; i < keys.length; i++) if (POINT_KEYS.indexOf(keys[i]) < 0) return false;
    if (!day(x.d) || (strict ? x.d >= limit : x.d > limit) || !okV(x.v) || !isCheck(x.check)) return false;
    var hasF = own(x, 'fred');
    if (x.check === 'unchecked') return !hasF;   // 야후 단독: 연준 값 없음
    if (!hasF || !okV(x.fred)) return false;
    if (x.check === 'fred') return x.fred === x.v;   // 연준 단독: 값이 곧 연준 값
    return x.check === 'ok' ? withinTol(x.v, x.fred) : !withinTol(x.v, x.fred);
  }
  function sourceOk(key, s, stat) {
    if (!plain(s)) return false;
    var keys = Object.keys(s); if (keys.length !== SOURCE_FIELDS.length) return false;
    for (var i = 0; i < SOURCE_FIELDS.length; i++) if (!own(s, SOURCE_FIELDS[i])) return false;
    if (s.name !== SOURCES[key].name || s.url !== SOURCES[key].url) return false;      // 출처 교환·임의 주소 거부
    if (s.latest !== stat.latest) return false;                                         // 자료에서 다시 계산한 최근 관측일과 일치(미래·누락·불일치 거부)
    if (typeof s.retained !== 'number' || !Number.isSafeInteger(s.retained) || s.retained < 0) return false;
    if (s.status === 'ok') return stat.n > 0 && s.retained === 0;                       // 성공인데 보존 창 안 관측 0개 = 허위 정상
    return failCode(key, s.status) && s.retained === stat.n;                            // 실패 출처 값은 전부 이전 파일에서 이어 쓴 값
  }
  /* 문서 검증 → {ok:true, points:[{d,v,check,fred?}], fetchedAt, latest, lastChecked, sources} 또는 {ok:false, reason} */
  function parse(doc, now) {
    try {
      if (!plain(doc) || doc.version !== 1 || doc.pair !== 'USDKRW' || doc.unit !== 'KRW per 1 USD') return { ok: false, reason: 'fx-invalid' };
      if (doc.tolerance !== TOL || doc.verification !== 'unverified' || !plain(doc.sources)) return { ok: false, reason: 'fx-invalid' };
      if (Object.keys(doc.sources).length !== SOURCE_KEYS.length) return { ok: false, reason: 'fx-invalid' };
      for (var s = 0; s < SOURCE_KEYS.length; s++) if (!own(doc.sources, SOURCE_KEYS[s]) || !plain(doc.sources[SOURCE_KEYS[s]])) return { ok: false, reason: 'fx-invalid' };
      if (doc.sources.yahoo.status !== 'ok' && doc.sources.fred.status !== 'ok') return { ok: false, reason: 'fx-invalid' };
      if (typeof now !== 'number' || !Number.isFinite(now)) return { ok: false, reason: 'fx-invalid' };
      if (typeof doc.fetchedAt !== 'string' || !ISO.test(doc.fetchedAt) || !day(doc.fetchedAt.slice(0, 10))) return { ok: false, reason: 'fx-invalid' };
      var fAt = Date.parse(doc.fetchedAt); if (!Number.isFinite(fAt) || fAt > now + SKEW_MS) return { ok: false, reason: 'fx-invalid' };
      var p = doc.points; if (!Array.isArray(p) || !p.length || p.length > MAX_POINTS) return { ok: false, reason: 'fx-invalid' };
      var out = [], prev = '', limit = doc.fetchedAt.slice(0, 10), lastChecked = null, cut = cutOf(doc.fetchedAt);
      for (var i = 0; i < p.length; i++) {
        var x = p[i];
        if (!pointOk(x, limit, true) || x.d <= prev || x.d < cut) return { ok: false, reason: 'fx-invalid' };
        prev = x.d; var y = { d: x.d, v: x.v, check: x.check }; if (own(x, 'fred')) y.fred = x.fred; out.push(y);
        if (x.check === 'ok') lastChecked = x.d;
      }
      var st = sourceStats(out);
      for (var k = 0; k < SOURCE_KEYS.length; k++) if (!sourceOk(SOURCE_KEYS[k], doc.sources[SOURCE_KEYS[k]], st[SOURCE_KEYS[k]])) return { ok: false, reason: 'fx-invalid' };
      return { ok: true, points: out, fetchedAt: doc.fetchedAt, latest: prev, lastChecked: lastChecked,
        sources: { yahoo: doc.sources.yahoo.status, fred: doc.sources.fred.status } };
    } catch (e) { return { ok: false, reason: 'fx-invalid' }; }
  }
  /* 갱신 연속성(지피 CR-FX-R2-3): 이전에 받아 쓰던 문서(oldP) 대비 새 문서(newP)가 후퇴·은폐하지 않았는지.
   * 수집 시각 후퇴·최근 관측일 후퇴 → 'fx-stale', 같은 수집 시각인데 내용 다름 → 'fx-same-generation-changed',
   * 새 보존 창 안의 이전 날짜가 빠지거나 값이 바뀌거나 충돌이 사라짐 → 'fx-evidence-regressed'.
   * 허용: 정상 롤링(창 밖으로 밀린 날짜), unchecked → ok/conflict(연준 값 추가, 야후 값 그대로), fred → ok/conflict(야후 값 추가, 연준 값 그대로).
   * 실패 출처 보전 결속(지피 CR-FX-R3-2): 새 문서에서 실패로 표시된 출처의 값은 전부 이전 문서에 같은 날짜·같은 출처·같은 값으로 있어야 한다
   *   (실패한 출처가 새 관측을 '이어 쓴 값'으로 들여와 대조를 승격시키는 것 거부 → 'fx-failed-source-added'). 새 관측·대조는 성공 출처만.
   *   이전 문서가 없는 최초 로드는 과거 이력을 따로 입증할 수 없다(미검증 — 신뢰 인증 아님). 수집 도구도 저장 직전 같은 함수를 쓴다(CR-FX-R3-1). */
  function srcVal(p, k) { return k === 'yahoo' ? (p.check === 'fred' ? undefined : p.v) : (p.check === 'unchecked' ? undefined : p.fred); }
  function continuity(oldP, newP, same) {
    if (!oldP || !oldP.ok) return { ok: true };
    if (!newP || !newP.ok) return { ok: false, reason: 'fx-invalid' };
    var to = Date.parse(oldP.fetchedAt), tn = Date.parse(newP.fetchedAt);
    if (tn < to || newP.latest < oldP.latest) return { ok: false, reason: 'fx-stale' };
    if (tn === to) return same ? { ok: true } : { ok: false, reason: 'fx-same-generation-changed' };
    var ob = Object.create(null);
    for (var q = 0; q < oldP.points.length; q++) ob[oldP.points[q].d] = oldP.points[q];
    for (var s = 0; s < SOURCE_KEYS.length; s++) {
      var k = SOURCE_KEYS[s]; if (!newP.sources || newP.sources[k] === 'ok') continue;
      for (var m = 0; m < newP.points.length; m++) {
        var nv = srcVal(newP.points[m], k); if (nv === undefined) continue;
        var op = ob[newP.points[m].d]; if (!op || srcVal(op, k) !== nv) return { ok: false, reason: 'fx-failed-source-added', d: newP.points[m].d, source: k };
      }
    }
    var cut = cutOf(newP.fetchedAt), by = Object.create(null);
    for (var i = 0; i < newP.points.length; i++) by[newP.points[i].d] = newP.points[i];
    for (var j = 0; j < oldP.points.length; j++) {
      var o = oldP.points[j]; if (o.d < cut) continue;
      var n = by[o.d]; if (!n) return { ok: false, reason: 'fx-evidence-regressed', d: o.d };
      var good = o.check === 'ok' || o.check === 'conflict' ? n.check === o.check && n.v === o.v && n.fred === o.fred
        : o.check === 'unchecked' ? n.v === o.v && n.check !== 'fred'
        : n.fred === o.fred && n.check !== 'unchecked';
      if (!good) return { ok: false, reason: 'fx-evidence-regressed', d: o.d };
    }
    return { ok: true };
  }
  /* date(YYYY-MM-DD) 당일 또는 이전 4일 안의 가장 가까운 관측일 → {ok, d, v, check, lagDays, substituted} 또는 {ok:false, reason, d?}
   * 가장 가까운 관측일이 출처 충돌이면 그 이전 값으로 대체하지 않고 보류. */
  function at(parsed, date) {
    if (!parsed || !parsed.ok || !Array.isArray(parsed.points) || !day(date)) return { ok: false, reason: 'fx-unavailable' };
    var base = Date.parse(date + 'T00:00:00Z'), lo = new Date(base - MAX_GAP_DAYS * 86400000).toISOString().slice(0, 10);
    for (var i = parsed.points.length - 1; i >= 0; i--) {
      var x = parsed.points[i]; if (x.d > date) continue; if (x.d < lo) break;
      if (x.check === 'conflict') return { ok: false, reason: 'fx-source-conflict', d: x.d };
      var lag = Math.round((base - Date.parse(x.d + 'T00:00:00Z')) / 86400000);
      return { ok: true, d: x.d, v: x.v, check: x.check, lagDays: lag, substituted: lag > 0 };
    }
    return { ok: false, reason: 'fx-date-missing' };
  }
  /* 달러 수익률(%)을 원화 수익률(%)로: 시작·끝 날짜의 환율로 환산. warnings는 미검증·대체일 표시 코드. */
  function toKrwReturn(parsed, usdPct, fromDate, toDate) {
    if (typeof usdPct !== 'number' || !Number.isFinite(usdPct)) return { ok: false, reason: 'invalid-benchmark-value' };
    var a = at(parsed, fromDate), b = at(parsed, toDate);
    if (!a.ok) return a; if (!b.ok) return b;
    var v = ((1 + usdPct / 100) * (b.v / a.v) - 1) * 100;
    if (!Number.isFinite(v)) return { ok: false, reason: 'invalid-benchmark-value' };
    var warnings = ['benchmark-fx-converted'];
    if (a.check === 'unchecked' || b.check === 'unchecked') warnings.push('fx-official-unchecked');
    if (a.check === 'fred' || b.check === 'fred') warnings.push('fx-single-source-official');
    if (a.substituted || b.substituted) warnings.push('fx-prior-day-used');
    return { ok: true, valuePct: v, from: a, to: b, unchecked: a.check === 'unchecked' || b.check === 'unchecked', warnings: warnings };
  }
  return Object.freeze({ parse: parse, at: at, toKrwReturn: toKrwReturn, continuity: continuity, sourceStats: sourceStats, cutOf: cutOf, failCode: failCode, SOURCES: SOURCES, KEEP_DAYS: KEEP_DAYS, pointOk: function (x, limit) { return pointOk(x, typeof limit === 'string' ? limit : '9999-12-31'); }, MAX_GAP_DAYS: MAX_GAP_DAYS, TOL: TOL });
});
