/* 능동 알림 규칙(순태씨 2026-12-01 '능동형 AI 투자 참모 작업 진행해', 채널 = 텔레그램) — 지피 CR-ALERT-1~3 반영판.
 * 순수 함수: 입력(검토 파일 읽기 결과·직전 알림 상태) → 보낼 알림 목록 + 새 상태. 네트워크·저장·주문 없음.
 * 1단계 범위(CR-ALERT-1): '자료 상태 안내'와 'HAS 확인 필요'만 보낸다. 종목·보유량·비중·금액·계좌·판단·근거 원문은 알림에 넣지 않는다.
 *   매수·매도·추가매수·비중 축소 같은 행동 문구는 엄격 합의·판단 관문과 순태씨 결정이 결속된 뒤 별도 승인으로만 허용(지금은 없음).
 *   카드의 verdict·finConnected·consensus로 판단하지 않는다(알림용 별도 투자판단 로직 없음). 사용자 wait 등 기존 판단은 그대로.
 * 비중·현금 알림(2단계)은 승인 전 비활성 — 입력으로 받지 않는다.
 * 상태(state): {v:1, seen:{파일:reviewedAt ms}, notified:{id:{state,at,outcome}}, fails:{id:{state,n,at}}}.
 *   손상되면 ok:false('state-corrupt')로 발송하지 않는다(초기화·대량 재발송 금지, 수동 확인).
 * 중복 방지: 같은 (id·상태)는 24시간 안에 다시 보내지 않으며, 중간에 회복돼도 기록을 지우지 않는다(일시 장애로 재발송 방지). 7일 지난 기록만 정리.
 * 발송 확정은 GAS가 결과를 본 뒤 commit/fail로 반영한다(이 모듈은 발송을 가정하지 않음). 조용한 시간(22:00~07:00 KST)엔 자료 장애 외 보류. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.HASAlertRules = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var H = 3600000, REPEAT_MS = 24 * H, KEEP_MS = 7 * 24 * H, KST_MS = 9 * H, SKEW_MS = 5 * 60000, MAX_FAILS = 3, MAX_SEND = 5, MAX_TEXT = 400, MAX_KEYS = 60;
  /* 자료 상태 기준(투자판단 최신성 계약 아님): 검토 파일이 8일 넘게 안 바뀌면 '갱신 안 됨' 안내만. */
  var FILES = Object.freeze({
    'latest.json': Object.freeze({ label: '국내 곡소리 검토', maxAgeH: 192 }),
    'fear-us-latest.json': Object.freeze({ label: '미국 곡소리 검토', maxAgeH: 192 }),
    'holdings-latest.json': Object.freeze({ label: '보유 종목 검토', maxAgeH: 192 })
  });
  var VERDICTS = ['buy-review', 'add-review', 'hold-long', 'wait', 'trim-review', 'sell-review'];
  var FEED_TEXT = { missing: '파일을 읽지 못했어요', invalid: '형식이 맞지 않아요', future: '기준 시각이 미래예요', regressed: '기준 시각이 이전보다 뒤로 갔어요', stale: '8일 넘게 갱신되지 않았어요' };
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function num(v) { return typeof v === 'number' && Number.isFinite(v); }
  function str(s, max) { return typeof s === 'string' && s.length > 0 && s.length <= max; }
  function plain(o) { return !!o && typeof o === 'object' && Object.prototype.toString.call(o) === '[object Object]'; }
  function kstLabel(ms) { return new Date(ms + KST_MS).toISOString().slice(0, 16).replace('T', ' ') + ' KST'; }
  function quiet(ms) { var h = new Date(ms + KST_MS).getUTCHours(); return h >= 22 || h < 7; }
  /* 시각 문자열: 시간대(Z 또는 ±hh:mm)가 있는 ISO만 */
  function isoMs(s) {
    var m = str(s, 40) && /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(:(\d{2})(\.\d{1,3})?)?(Z|[+-](\d{2}):(\d{2}))$/.exec(s); if (!m) return NaN;
    var y = +m[1], mo = +m[2], d = +m[3], dim = new Date(Date.UTC(y, mo, 0)).getUTCDate();   // 2월 30일·24:00·61초·잘못된 시간대 거부
    if (mo < 1 || mo > 12 || d < 1 || d > dim || +m[4] > 23 || +m[5] > 59 || (m[7] && +m[7] > 59) || (m[10] && (+m[10] > 14 || +m[11] > 59))) return NaN;
    var t = Date.parse(s); return num(t) ? t : NaN;
  }
  function list(a, max, len) { return Array.isArray(a) && a.length <= max && a.every(function (x) { return str(x, len); }); }
  function https(u) { return typeof u === 'string' && u.length <= 500 && /^https:\/\/[^\s\/@:?#]+(:\d+)?([\/?#][^\s]*)?$/.test(u); }
  /* 완전한 스냅샷만 정상: HASReviewCards.validate와 같은 문서·카드 계약을, 카드 하나라도 틀리면(걸러 내지 않고) 전체 invalid. 판단 해석은 하지 않음. */
  function snapshotOk(doc) {
    if (!plain(doc) || doc.v !== 1 || !num(isoMs(doc.reviewedAt)) || !str(doc.notice, 600) || !Array.isArray(doc.cards) || doc.cards.length < 1 || doc.cards.length > 40) return false;
    var keys = Object.create(null);
    for (var i = 0; i < doc.cards.length; i++) {
      var c = doc.cards[i];
      if (!plain(c) || typeof c.ticker !== 'string' || !/^[0-9A-Z][0-9A-Z.\-]{0,14}$/.test(c.ticker) || (c.market !== 'KR' && c.market !== 'US') || !str(c.name, 60) ||
        VERDICTS.indexOf(c.verdict) < 0 || !str(c.headline, 200) || !list(c.reasons, 8, 200) || !list(c.risks, 8, 200) ||
        !Array.isArray(c.sources) || c.sources.length > 6 || !c.sources.every(function (s) { return plain(s) && str(s.title, 120) && https(s.url); })) return false;
      var k = c.market + ':' + c.ticker; if (keys[k]) return false; keys[k] = true;   // 같은 시장·종목 중복(상충 가능) = 형식 오류로 보류
    }
    return true;
  }
  /* 상태 읽기: 없음(null/빈 문자열) = 새 상태, 그 외 형식 오류 = 손상(발송 중단) */
  function emptyState() { return { v: 1, seen: {}, notified: {}, fails: {} }; }
  function checkState(s) {
    if (!plain(s) || s.v !== 1 || !plain(s.seen) || !plain(s.notified) || !plain(s.fails)) return false;
    var n = 0, k;
    for (k in s.seen) { n++; if (!own(FILES, k) || !num(s.seen[k])) return false; }
    for (k in s.notified) { n++; var x = s.notified[k]; if (!str(k, 80) || !plain(x) || !str(x.state, 40) || !num(x.at) || (x.outcome !== 'ok' && x.outcome !== 'unknown')) return false; }
    for (k in s.fails) { n++; var f = s.fails[k]; if (!str(k, 80) || !plain(f) || !str(f.state, 40) || !num(f.at) || !Number.isInteger(f.n) || f.n < 1 || f.n > 99) return false; }
    return n <= MAX_KEYS;
  }
  function parseState(raw) {
    if (raw === null || raw === undefined || raw === '') return { ok: true, state: emptyState(), fresh: true };
    if (typeof raw !== 'string' || raw.length > 9000) return { ok: false, reason: 'state-corrupt' };
    var s; try { s = JSON.parse(raw); } catch (e) { return { ok: false, reason: 'state-corrupt' }; }
    return checkState(s) ? { ok: true, state: s, fresh: false } : { ok: false, reason: 'state-corrupt' };
  }
  function copy(s) { return JSON.parse(JSON.stringify(s)); }
  function clip(t) { return t.length > MAX_TEXT ? t.slice(0, MAX_TEXT - 1) + '…' : t; }
  var TAIL = '자세한 내용은 HAS 앱에서만 확인 · AI 참고 안내이며 투자 자문 아님 · 최종 결정은 순태씨';
  /* 파일 하나 → 상태 분류. 정상이면 기준 시각(at). */
  function classify(f, st, now) {
    if (f.status === 'missing') return { bad: 'missing' };
    var at = f.status === 'ok' && snapshotOk(f.doc) ? isoMs(f.doc.reviewedAt) : NaN;
    if (!num(at)) return { bad: 'invalid' };
    if (at > now + SKEW_MS) return { bad: 'future' };
    if (own(st.seen, f.file) && at < st.seen[f.file]) return { bad: 'regressed' };
    if (now - at > FILES[f.file].maxAgeH * H) return { bad: 'stale', at: at };
    return { at: at };
  }
  function bad(reason) { return { ok: false, reason: reason, send: [], held: [], blocked: [] }; }
  /* 전체 평가: input = {now, state, files:[{file, status:'ok'|'missing'|'invalid', doc}]}
   * → {ok, send:[{id,state,level,text,file?,at?}], held, blocked, state: 발송 전 확정 상태(첫 기준선·오래된 기록 정리)} */
  function evaluate(input) {
    var now = input && num(input.now) && input.now > 0 ? input.now : NaN; if (!num(now)) return bad('invalid-now');
    if (!checkState(input.state)) return bad('state-corrupt');
    var files = input.files;
    if (!Array.isArray(files) || files.length < 1 || files.length > 3) return bad('invalid-files');
    var st = copy(input.state), cands = [], dup = Object.create(null), k;
    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      if (!plain(f) || typeof f.file !== 'string' || !own(FILES, f.file) || dup[f.file] || ['ok', 'missing', 'invalid'].indexOf(f.status) < 0) return bad('invalid-files');
      dup[f.file] = true;
      var meta = FILES[f.file], c = classify(f, st, now);
      if (c.bad) cands.push({ id: 'feed|' + f.file, state: c.bad, level: 'alert', text: clip('HAS 확인 필요 — ' + meta.label + ' 파일: ' + FEED_TEXT[c.bad] + '. 앱의 해당 판단은 보류로 보세요.\n' + (c.at ? '마지막 기준 ' + kstLabel(c.at) + '\n' : '') + TAIL) });
      else if (!own(st.seen, f.file)) st.seen[f.file] = c.at;   // 첫 실행: 기준선만 조용히 기록
      else if (c.at > st.seen[f.file]) cands.push({ id: 'update|' + f.file, state: String(c.at), level: 'info', file: f.file, at: c.at,
        text: clip('HAS 확인 필요 — ' + meta.label + '가 새로 올라왔어요(기준 ' + kstLabel(c.at) + ').\n' + TAIL) });
    }
    for (k in st.notified) if (now - st.notified[k].at > KEEP_MS) delete st.notified[k];
    for (k in st.fails) if (now - st.fails[k].at > KEEP_MS) delete st.fails[k];
    var send = [], held = [], blocked = [];
    for (var j = 0; j < cands.length; j++) {
      var a = cands[j], p = own(st.notified, a.id) ? st.notified[a.id] : null, fl = own(st.fails, a.id) ? st.fails[a.id] : null;
      if (p && p.state === a.state && now - p.at < REPEAT_MS) continue;
      if (fl && fl.state === a.state && fl.n >= MAX_FAILS) { blocked.push(a); continue; }   // 확정 실패 3회 = 자동 재시도 중단(상태가 바뀌면 다시)
      if (quiet(now) && a.level !== 'alert') { held.push(a); continue; }
      if (send.length >= MAX_SEND) { held.push(a); continue; }
      send.push(a);
    }
    return { ok: true, send: send, held: held, blocked: blocked, state: st };
  }
  /* 발송 결과 반영: outcome 'ok'(확정 성공) | 'unknown'(수신 불명 — 중복 방지 위해 보낸 것으로 기록, 자동 재시도 안 함) */
  function commit(state, item, now, outcome) {
    if (outcome !== 'ok' && outcome !== 'unknown') throw new Error('bad-outcome');
    var s = copy(state); s.notified[item.id] = { state: item.state, at: now, outcome: outcome }; delete s.fails[item.id];
    if (item.file && own(FILES, item.file) && num(item.at) && (!own(s.seen, item.file) || item.at > s.seen[item.file])) s.seen[item.file] = item.at;
    return s;
  }
  /* 확정 실패(429·4xx 거부): 보낸 기록 없이 실패 횟수만 — 다음 실행에 재시도, 같은 상태 3회면 중단 */
  function fail(state, item, now) {
    var s = copy(state), f = own(s.fails, item.id) ? s.fails[item.id] : null;
    s.fails[item.id] = { state: item.state, n: f && f.state === item.state ? Math.min(f.n + 1, 99) : 1, at: now };
    return s;
  }
  return Object.freeze({ evaluate: evaluate, commit: commit, fail: fail, parseState: parseState, checkState: checkState, snapshotOk: snapshotOk, quiet: quiet, emptyState: emptyState,
    FILES: FILES, REPEAT_MS: REPEAT_MS, KEEP_MS: KEEP_MS, MAX_SEND: MAX_SEND, MAX_TEXT: MAX_TEXT, MAX_FAILS: MAX_FAILS });
});
