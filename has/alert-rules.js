/* 능동 알림 규칙(순태씨 2026-12-01 '능동형 AI 투자 참모 작업 진행해', 채널 = 텔레그램).
 * 순수 함수: 입력(검토 카드·비중 요약·자료 갱신 시각·직전 발송 기록) → 보낼 알림 목록 + 새 발송 기록. 네트워크·저장·주문 없음.
 * 실제 발송은 GAS 초안(gas/has-alert-telegram.gs, 배포 안 함)이 맡고, 봇 토큰은 순태씨가 GAS 스크립트 속성에 직접 넣는다(저장소에 비밀값 없음).
 * 원칙: 곡소리 = 분할매수 '검토', 환호성 = 분할매도 '검토', 가격 하락만으로 매수 권유 금지 — '매수 검토'는 재무 연결(finConnected) 카드만,
 *   연결 안 됐으면 '판단 보류(재무 미연결)'로 낮춤. 모든 알림에 근거·기준일·'최종 결정은 순태씨'. 비중 한도 확신 25%·그 외 10%, 현금 최소 10%.
 * 중복 방지: 같은 (규칙·종목·상태)는 24시간 안에 다시 보내지 않음, 상태가 바뀌면 바로. 조용한 시간(22:00~07:00 KST)엔 자료 장애 외 보류(다음 실행에 발송). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.HASAlertRules = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var LIMIT_CONVICTION = 25, LIMIT_OTHER = 10, CASH_MIN = 10, REPEAT_MS = 24 * 3600000, KST_MS = 9 * 3600000, MAX_ITEMS = 50;
  var VERDICTS = ['buy-review', 'trim-review', 'hold-long', 'wait'];
  function num(v) { return typeof v === 'number' && Number.isFinite(v); }
  function str(s) { return typeof s === 'string' && s.length > 0 && s.length <= 200; }
  function kstHour(ms) { return new Date(ms + KST_MS).getUTCHours(); }
  function kstLabel(ms) { var d = new Date(ms + KST_MS); return d.toISOString().slice(0, 16).replace('T', ' ') + ' KST'; }
  function quiet(ms) { var h = kstHour(ms); return h >= 22 || h < 7; }
  /* 검토 카드 → 알림 후보. 곡소리 매수 검토는 재무 연결 카드만, 아니면 보류로 낮춤. */
  function fromCards(review) {
    var out = [];
    if (!review || !Array.isArray(review.cards) || !str(review.reviewedAt)) return out;
    var at = Date.parse(review.reviewedAt); if (!num(at)) return out;
    for (var i = 0; i < review.cards.length && i < MAX_ITEMS; i++) {
      var c = review.cards[i]; if (!c || !str(c.ticker) || VERDICTS.indexOf(c.verdict) < 0) continue;
      var name = str(c.name) ? c.name : c.ticker, why = Array.isArray(c.reasons) && str(c.reasons[0]) ? c.reasons[0] : '근거 없음';
      if (c.verdict === 'buy-review') {
        if (c.finConnected === true) out.push({ rule: 'fear-buy-review', key: c.ticker, state: 'buy-review', level: 'action', title: '곡소리 · ' + name + ' 분할매수 검토', why: why, basis: review.basis || '', asOf: at });
        else out.push({ rule: 'fear-buy-review', key: c.ticker, state: 'hold-no-fin', level: 'info', title: '곡소리 · ' + name + ' 판단 보류(재무 미연결)', why: '가격 하락만으로는 매수 검토 아님 — ' + why, basis: review.basis || '', asOf: at });
      } else if (c.verdict === 'trim-review') out.push({ rule: 'cheer-trim-review', key: c.ticker, state: 'trim-review', level: 'action', title: '환호성 · ' + name + ' 분할매도 검토', why: why, basis: review.basis || '', asOf: at });
    }
    return out;
  }
  /* 비중 요약 {asOf, cashPct, items:[{ticker,name,weightPct,conviction}]} → 한도 초과·현금 부족 */
  function fromWeights(w) {
    var out = [];
    if (!w || !num(w.asOf) || !Array.isArray(w.items)) return out;
    if (num(w.cashPct) && w.cashPct < CASH_MIN) out.push({ rule: 'cash-low', key: 'CASH', state: 'below', level: 'action', title: '현금 비중 ' + w.cashPct.toFixed(1) + '% (최소 ' + CASH_MIN + '%)', why: '현금이 기준보다 적어 곡소리 때 분할매수 여력이 부족', basis: '비중 요약', asOf: w.asOf });
    for (var i = 0; i < w.items.length && i < MAX_ITEMS; i++) {
      var x = w.items[i]; if (!x || !str(x.ticker) || !num(x.weightPct)) continue;
      var lim = x.conviction === true ? LIMIT_CONVICTION : LIMIT_OTHER;
      if (x.weightPct > lim) out.push({ rule: 'weight-over', key: x.ticker, state: 'over-' + lim, level: 'action', title: (str(x.name) ? x.name : x.ticker) + ' 비중 ' + x.weightPct.toFixed(1) + '% (한도 ' + lim + '%)', why: (x.conviction === true ? '확신 종목' : '일반 종목') + ' 한도 초과 — 분할매도 또는 추가매수 중단 검토', basis: '비중 요약', asOf: w.asOf });
    }
    return out;
  }
  /* 자료 갱신 {name, updatedAt(ms), maxAgeHours} → 오래됨·없음 (장애 알림은 조용한 시간에도 보냄) */
  function fromFeeds(feeds, now) {
    var out = [];
    for (var i = 0; Array.isArray(feeds) && i < feeds.length && i < MAX_ITEMS; i++) {
      var f = feeds[i]; if (!f || !str(f.name) || !num(f.maxAgeHours)) continue;
      if (!num(f.updatedAt)) out.push({ rule: 'feed-stale', key: f.name, state: 'missing', level: 'alert', title: f.name + ' 자료 없음', why: '자료를 읽지 못함 — 앱 판단은 보류됨', basis: '자료 점검', asOf: now });
      else if (now - f.updatedAt > f.maxAgeHours * 3600000) out.push({ rule: 'feed-stale', key: f.name, state: 'stale', level: 'alert', title: f.name + ' 자료 ' + Math.floor((now - f.updatedAt) / 3600000) + '시간 갱신 안 됨', why: '기준 ' + f.maxAgeHours + '시간 초과 — 오래된 자료로 판단하지 않음', basis: '마지막 갱신 ' + kstLabel(f.updatedAt), asOf: now });
    }
    return out;
  }
  function message(a) {
    return [a.title, '근거: ' + a.why, a.basis ? '기준: ' + a.basis + ' · ' + kstLabel(a.asOf) : '기준: ' + kstLabel(a.asOf), 'AI 참고 의견이며 투자 자문 아님 · 최종 결정은 순태씨'].join('\n');
  }
  /* 전체 평가: sent = {'rule|key': {state, at}} (직전 발송 기록) → {send:[{id,level,text}], held:[...], sent: 새 기록}
   * 상태가 같으면 24시간 안 재발송 없음. 해소된 항목(이번에 후보 없음)은 기록에서 지워 다음 재발생 때 바로 알림. */
  function evaluate(input) {
    var now = input && num(input.now) ? input.now : NaN; if (!num(now)) return { ok: false, reason: 'invalid-now', send: [], held: [], sent: {} };
    var prev = input.sent && typeof input.sent === 'object' ? input.sent : {}, next = {}, send = [], held = [];
    var cands = [].concat(fromFeeds(input.feeds, now), fromWeights(input.weights));
    var reviews = Array.isArray(input.reviews) ? input.reviews : []; for (var r = 0; r < reviews.length; r++) cands = cands.concat(fromCards(reviews[r]));
    var seen = Object.create(null);
    for (var i = 0; i < cands.length; i++) {
      var a = cands[i], id = a.rule + '|' + a.key; if (seen[id]) continue; seen[id] = true;
      var p = Object.prototype.hasOwnProperty.call(prev, id) ? prev[id] : null;
      var due = !p || p.state !== a.state || !num(p.at) || now - p.at >= REPEAT_MS;
      if (!due) { next[id] = p; continue; }
      if (quiet(now) && a.level !== 'alert') { held.push({ id: id, text: message(a) }); if (p) next[id] = p; continue; }
      send.push({ id: id, level: a.level, text: message(a) }); next[id] = { state: a.state, at: now };
    }
    return { ok: true, send: send, held: held, sent: next };
  }
  return Object.freeze({ evaluate: evaluate, fromCards: fromCards, fromWeights: fromWeights, fromFeeds: fromFeeds, message: message, quiet: quiet,
    LIMIT_CONVICTION: LIMIT_CONVICTION, LIMIT_OTHER: LIMIT_OTHER, CASH_MIN: CASH_MIN, REPEAT_MS: REPEAT_MS });
});
