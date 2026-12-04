/* 시세 교차 대조 결과 '표시 전용' 한 줄 (설계·합성 시험 단계 — 2026-12-04 지피 GPT-REVIEW-price-verify-20261204-2217 3항).
 * 입력: has/price-verify-us.js의 trustOf(t) 결과(trust)와 resultOf(t).r(대조 원결과, 선택), 조정 기준 승인 여부(approved = adjustmentApproved()).
 * 출력: { kind, tone, text, detail } — 화면 문구만 만든다. 판단·관문·해제·주문을 바꾸지 않는다(관문은 has/review-fin-gate.js가 원값으로 다시 판정).
 * 원칙: 숫자 일치는 '검증 완료'가 아니다(CR-PV-1). 미검증 사유는 구체적으로, 검증 완료는 조정 기준 승인 + 모듈 판정이 모두 있을 때만 명확히.
 *       확정 색(초록·빨강)은 검증 완료일 때만 — 미검증은 회색 중립. 매수·매도 낱말을 쓰지 않는다. 기준일(미국 거래일)을 항상 적는다.
 * 앱 미연결: 앱 HTML·fin-panel·review-cards가 이 파일을 불러오지 않는다(연결은 지피 검토 후 별도 단위). 외부 접속·저장소 사용 없음. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.HASPriceVerifyLine = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var TONE = Object.freeze({ neutral: { color: '#333333', background: '#f3f4f6', border: '#9e9e9e' }, verified: { color: '#1a1a1a', background: '#eef7ee', border: '#2e7d32' } });
  var NOTE = '시세 대조는 표시용이며 매수·매도 신호가 아닙니다.';
  var DIAG_KO = { near: '0.5% 이내 차이', warn: '0.5% 넘는 차이' };
  function plain(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function day(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s; }
  function out(kind, tone, text, detail) { return Object.freeze({ kind: kind, tone: tone, text: text, detail: detail || '', note: NOTE }); }
  function dpart(d) { return day(d) ? ' (미국 ' + d + ' 종가)' : ''; }
  /* trust: {verification, status, marketDate, numericMatch?} | null, r: compare() 결과 | null, approved: boolean(정확히 true일 때만 승인) */
  function line(trust, r, approved) {
    try { return line0(trust, r, approved === true); } catch (e) { return out('unknown', 'neutral', '시세 대조: 결과를 읽지 못함 · 판단에 쓰지 않음'); }
  }
  function line0(t, r, approved) {
    if (t == null) return out('none', 'neutral', '시세 대조: 아직 안 함(또는 24시간 지남) · 판단에 쓰지 않음');
    if (!plain(t) || (t.verification !== 'independent-verified' && t.verification !== 'unverified')) return out('unknown', 'neutral', '시세 대조: 결과 형식 불명 · 판단에 쓰지 않음');
    var d = day(t.marketDate) ? t.marketDate : null, rr = plain(r) ? r : null;
    // 검증 완료: 조정 기준 승인 + 모듈 판정(ok) + 원결과 match·같은 기준일 + 두 값 완전 일치 — 하나라도 빠지면 미검증으로 내려 표시
    if (t.verification === 'independent-verified') {
      var full = approved && t.status === 'ok' && d && rr && rr.ok === true && rr.status === 'match' && plain(rr.latest) && rr.latest.d === d && typeof rr.latest.yahoo === 'number' && rr.latest.yahoo === rr.latest.kis;
      if (full) return out('verified', 'verified', '시세 교차 확인됨 · 두 출처 종가 일치' + dpart(d), '원 종가(raw-close) 기준 · 관문은 원값으로 다시 확인합니다');
      return out('demoted', 'neutral', '시세 대조: 검증 표시를 확인할 수 없음 · 미검증으로 봄' + dpart(d), '조정 기준 승인·대조 원결과가 함께 있을 때만 검증 완료로 표시합니다');
    }
    switch (t.status) {
      case 'adjustment-unapproved':
        return t.numericMatch === true
          ? out('match-unapproved', 'neutral', '시세 대조: 두 출처 종가 같음' + dpart(d) + ' · 검증 완료 아님', '조정 기준(원 종가 여부) 미확인 — 수정주가가 섞였을 수 있어 판단에 쓰지 않음')
          : out('unapproved', 'neutral', '시세 대조: 조정 기준 미확인 · 검증 완료 아님' + dpart(d));
      case 'cache-unverified':
        return out('cache', 'neutral', '시세 대조: 이전 조회 기록(다시 연 뒤 복원) · 검증 아님' + dpart(d), '저장된 기록은 검증으로 인정하지 않습니다 — 다시 조회해야 합니다');
      case 'stale':
        return out('stale', 'neutral', '시세 대조: 출처 자료가 늦거나 오래됨 · 보류' + dpart(d), rr && rr.stale === 'source-lag' ? '두 출처의 최근 거래일이 서로 다름' : rr && rr.stale === 'old' ? '최근 거래일이 오래됨' : '');
      case 'date-mismatch':
        return out('mismatch', 'neutral', '시세 대조: 두 출처 최근 종가가 다름 · 보류' + dpart(d), rr && DIAG_KO[rr.diag] ? DIAG_KO[rr.diag] + ' — 값이 조금이라도 다르면 보류' : '값이 조금이라도 다르면 보류');
    }
    if (rr && rr.status === 'partial') return out('partial', 'neutral', '시세 대조: 최근 종가는 같으나 과거 일부 날짜가 다름 · 보류' + dpart(d));
    if (rr && rr.status === 'short') return out('short', 'neutral', '시세 대조: 두 출처 공통 거래일 부족 · 보류' + dpart(d));
    if (rr && rr.ok === false) return out('failed', 'neutral', '시세 대조: 조회 실패 · 판단에 쓰지 않음');
    return out('unknown', 'neutral', '시세 대조: 결과 불명 · 판단에 쓰지 않음' + dpart(d));
  }
  return Object.freeze({ line: line, TONE: TONE, NOTE: NOTE });
});
