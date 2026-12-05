/* 시세 교차 대조 결과 '표시 전용' 한 줄 (설계·합성 시험 단계 — 2026-12-04 지피 GPT-REVIEW-price-verify-20261204-2217 3항).
 * 입력: has/price-verify-us.js의 trustOf(t) 결과(trust)와 resultOf(t)의 r(대조 원결과), 세 번째 인자(예전 approved — 지금은 무시), ctx = { ticker, now, at }(요청 종목·지금 시각·원결과 수신 시각).
 * 출력: { kind, tone, text, detail, note } — 화면 문구만 만든다. 판단·관문·해제·주문을 바꾸지 않는다(관문은 has/review-fin-gate.js가 원값으로 다시 판정).
 * 원칙: 숫자 일치는 '검증 완료'가 아니다(CR-PV-1). 미검증 사유는 구체적으로. 매수·매도 낱말을 쓰지 않는다.
 * 2026-12-05 지피 CR-PV-LINE-1(확정 표현 실패 폐쇄): 이 표시 전용 단계에서는 '검증 완료(초록)' 경로를 잠근다(VERIFIED_LOCKED).
 *   approved boolean·trust 자유 객체로는 어떤 경우에도 초록 표시를 만들 수 없다 — 실제 신뢰 발급 계약이 승인된 뒤 별도 단위로 구현.
 *   '두 출처 종가 같음'(중립 회색) 문구도 요청 종목과 결속된 실제 원결과(유한 양수 두 원값 완전 일치·두 출처 최신일=기준일·지연 없음·
 *   평일·미래 아님·오래되지 않음·수신 24시간 안)일 때만 — 하나라도 빠지면 '미검증'. 날짜도 같은 기준을 통과할 때만 적는다.
 * 앱 미연결: 앱 HTML·fin-panel·review-cards가 이 파일을 불러오지 않는다(연결은 지피 검토 후 별도 단위). 외부 접속·저장소 사용 없음. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.HASPriceVerifyLine = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var VERIFIED_LOCKED = true, STALE_DAYS = 6, MAX_AGE_MS = 24 * 3600000;
  var TONE = Object.freeze({ neutral: Object.freeze({ color: '#333333', background: '#f3f4f6', border: '#9e9e9e' }) });
  var NOTE = '시세 대조는 표시용이며 매수·매도 신호가 아닙니다.';
  var DIAG_KO = { near: '0.5% 이내 차이', warn: '0.5% 넘는 차이' };
  function plain(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function day(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s; }
  function price(x) { return typeof x === 'number' && Number.isFinite(x) && x >= 0.0001 && x <= 1e6; }
  function ticker(t) { return typeof t === 'string' && /^[A-Z]{1,5}(?:[.-][A-Z])?$/.test(t); }
  function nyDay(now) { var p = {}; new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(now)).forEach(function (x) { p[x.type] = x.value; }); return p.year + '-' + p.month + '-' + p.day; }
  function gap(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); }
  function ctxOk(c) { return plain(c) && ticker(c.ticker) && typeof c.now === 'number' && Number.isFinite(c.now) && c.now > 0; }
  // 기준일로 적어도 되는 날짜: 형식·평일·뉴욕 오늘 이후 아님·STALE_DAYS 안. ctx가 없으면 적지 않는다.
  function dateOk(d, c) { if (!day(d) || !ctxOk(c)) return false; var w = new Date(d + 'T00:00:00Z').getUTCDay(), g = gap(d, nyDay(c.now)); return w > 0 && w < 6 && g >= 0 && g <= STALE_DAYS; }
  // 요청 종목과 결속된 실제 대조 원결과인지(숫자 같음 중립 표시의 최소 근거). 검증 완료가 아니다.
  function evidence(t, r, c) {
    if (!ctxOk(c) || !plain(r) || !plain(r.latest)) return false;
    var L = r.latest, d = t.marketDate;
    return r.ok === true && r.status === 'match' && r.ticker === c.ticker && r.stale === '' && dateOk(d, c) && L.d === d && r.kisLatest === d && r.yahooLatest === d &&
      price(L.yahoo) && price(L.kis) && L.yahoo === L.kis && typeof c.at === 'number' && Number.isFinite(c.at) && c.at <= c.now && c.now - c.at <= MAX_AGE_MS;
  }
  function out(kind, text, detail) { return Object.freeze({ kind: kind, tone: 'neutral', text: text, detail: detail || '', note: NOTE }); }
  /* trust: {verification, status, marketDate, numericMatch?} | null, r: compare() 결과 | null, _approved: 무시(잠금), ctx: {ticker, now, at} */
  function line(trust, r, _approved, ctx) {
    try { return line0(trust, r, ctx); } catch (e) { return out('unknown', '시세 대조: 결과를 읽지 못함 · 판단에 쓰지 않음'); }
  }
  function line0(t, r, c) {
    if (t == null) return out('none', '시세 대조: 아직 안 함(또는 24시간 지남) · 판단에 쓰지 않음');
    if (!plain(t) || (t.verification !== 'independent-verified' && t.verification !== 'unverified')) return out('unknown', '시세 대조: 결과 형식 불명 · 판단에 쓰지 않음');
    var d = dateOk(t.marketDate, c) ? t.marketDate : null, rr = plain(r) ? r : null, dp = d ? ' (미국 ' + d + ' 종가)' : '';
    // 검증 완료 경로 잠금(CR-PV-LINE-1): 검증 주장은 승인값·원결과와 상관없이 미검증으로 내려 표시.
    if (t.verification === 'independent-verified') return out('demoted', '시세 대조: 검증 표시는 아직 쓰지 않음 · 미검증으로 봄' + dp, '검증 완료 표시는 신뢰 발급 계약 승인 뒤에만 켭니다');
    switch (t.status) {
      case 'adjustment-unapproved':
        if (t.numericMatch === true && evidence(t, rr, c)) return out('match-unapproved', '시세 대조: 두 출처 종가 같음' + dp + ' · 검증 완료 아님', '조정 기준(원 종가 여부) 미확인 — 수정주가가 섞였을 수 있어 판단에 쓰지 않음');
        if (t.numericMatch === true) return out('no-evidence', '시세 대조: 대조 원결과 확인 안 됨 · 미검증', '요청 종목·기준일·두 원값이 함께 확인될 때만 같음을 적습니다');
        return out('unapproved', '시세 대조: 조정 기준 미확인 · 검증 완료 아님' + dp);
      case 'cache-unverified':
        return out('cache', '시세 대조: 이전 조회 기록(다시 연 뒤 복원) · 검증 아님' + dp, '저장된 기록은 검증으로 인정하지 않습니다 — 다시 조회해야 합니다');
      case 'stale':
        return out('stale', '시세 대조: 출처 자료가 늦거나 오래됨 · 보류' + dp, rr && rr.stale === 'source-lag' ? '두 출처의 최근 거래일이 서로 다름' : rr && rr.stale === 'old' ? '최근 거래일이 오래됨' : '');
      case 'date-mismatch':
        return out('mismatch', '시세 대조: 두 출처 최근 종가가 다름 · 보류' + dp, rr && DIAG_KO[rr.diag] ? DIAG_KO[rr.diag] + ' — 값이 조금이라도 다르면 보류' : '값이 조금이라도 다르면 보류');
    }
    if (rr && rr.status === 'partial') return out('partial', '시세 대조: 최근 종가는 같으나 과거 일부 날짜가 다름 · 보류' + dp);
    if (rr && rr.status === 'short') return out('short', '시세 대조: 두 출처 공통 거래일 부족 · 보류' + dp);
    if (rr && rr.ok === false) return out('failed', '시세 대조: 조회 실패 · 판단에 쓰지 않음');
    return out('unknown', '시세 대조: 결과 불명 · 판단에 쓰지 않음' + dp);
  }
  return Object.freeze({ line: line, TONE: TONE, NOTE: NOTE, VERIFIED_LOCKED: VERIFIED_LOCKED });
});
