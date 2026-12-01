/* 능동 알림 규칙(순태씨 2026-12-01 '능동형 AI 투자 참모 작업 진행해', 채널 = 텔레그램) — 지피 CR-ALERT-1~3 반영판.
 * 순수 함수: 입력(검토 파일 읽기 결과·직전 알림 상태) → 보낼 알림 목록 + 새 상태. 네트워크·저장·주문 없음.
 * 1단계 범위(CR-ALERT-1): '자료 상태 안내'와 'HAS 확인 필요'만 보낸다. 종목·보유량·비중·금액·계좌·판단·근거 원문은 알림에 넣지 않는다.
 *   매수·매도·추가매수·비중 축소 같은 행동 문구는 엄격 합의·판단 관문과 순태씨 결정이 결속된 뒤 별도 승인으로만 허용(지금은 없음).
 *   카드의 verdict·finConnected·consensus로 판단하지 않는다(알림용 별도 투자판단 로직 없음). 사용자 wait 등 기존 판단은 그대로.
 * 비중·현금 알림(2단계)은 승인 전 비활성 — 입력으로 받지 않는다.
 * 상태(state, v:2 — 지피 CR-ALERT-R2): {v:2, seen:{파일:reviewedAt ms}, notified:{id:{at,outcome,ref}}, fails:{id:{n,at,ref}}, pending:null|{id,at,ref}}.
 *   id 공간은 고정(파일 3 × (장애 5 + 새 검토 1) = 18개): 'feed|파일|장애' · 'update|파일'. 그 밖의 키·값·미래 시각은 손상 → ok:false(발송 중단, 초기화·대량 재발송 금지, 수동 확인).
 * 중복·재시도 계약(시간 경과로 풀리지 않음):
 *   - 장애 알림은 (파일·장애)별로 한 번. 확정 성공이든 수신 불명이든 기록은 '정상 확인된 새 세대'(그 파일의 reviewedAt이 알림 당시 기준선 ref보다 새로 정상 관측)에서만 해소.
 *     일시 회복(같은 기준 시각)·시간 경과·다른 장애로 바뀜(A→B→A)은 해소가 아니다. 장애 리마인더(반복 알림)는 없음 — 필요하면 별도 정책 승인.
 *   - 새 검토 안내는 세대(reviewedAt)마다 한 번. 확정 성공·불명 모두 기준선(seen)을 그 세대로 올려 같은 세대를 다시 보내지 않음.
 *   - 확정 실패는 같은 건(id·ref)에 3회면 차단(blocked) — 해소(장애) 또는 새 세대(안내)에서만 풀림. 기간 정리 없음.
 *   - pending: GAS가 발송 직전 begin으로 내구 저장. 다음 평가에 pending이 남아 있으면(발송 뒤 중단·저장 실패) 수신 불명으로 기록하고 자동 재시도하지 않음(unresolved로 알림 → 수동 확인).
 * 발송 확정은 GAS가 결과를 본 뒤 commit/fail로 반영한다(이 모듈은 발송을 가정하지 않음). 정확히 1회는 보장하지 않는다. 조용한 시간(22:00~07:00 KST)엔 자료 장애 외 보류. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.HASAlertRules = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var H = 3600000, KST_MS = 9 * H, SKEW_MS = 5 * 60000, MAX_FAILS = 3, MAX_SEND = 5, MAX_TEXT = 400, MAX_KEYS = 60;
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
  var BADS = ['missing', 'invalid', 'future', 'regressed', 'stale'];
  /* 고정 id 공간: 'feed|파일|장애' · 'update|파일' → {kind,file,bad} 또는 null */
  function idInfo(id) {
    if (typeof id !== 'string') return null;
    var p = id.split('|');
    if (p.length === 3 && p[0] === 'feed' && own(FILES, p[1]) && BADS.indexOf(p[2]) >= 0) return { kind: 'feed', file: p[1], bad: p[2] };
    if (p.length === 2 && p[0] === 'update' && own(FILES, p[1])) return { kind: 'update', file: p[1] };
    return null;
  }
  function ms(v) { return Number.isSafeInteger(v) && v >= 0; }
  /* 상태 읽기: 없음(null/빈 문자열) = 새 상태, 그 외 형식 오류 = 손상(발송 중단) */
  function emptyState() { return { v: 2, seen: {}, notified: {}, fails: {}, pending: null }; }
  function exact(o, keys) { var k; for (k in o) if (keys.indexOf(k) < 0) return false; return keys.every(function (x) { return own(o, x); }); }
  /* now가 주어지면 기록 시각이 now+5분보다 미래인 상태(시계 후퇴·재시작 이상)도 손상으로 본다 */
  function checkState(s, now) {
    if (!plain(s) || !exact(s, ['v', 'seen', 'notified', 'fails', 'pending']) || s.v !== 2 || !plain(s.seen) || !plain(s.notified) || !plain(s.fails)) return false;
    var lim = num(now) ? now + SKEW_MS : Infinity, n = 0, k;
    function t(v) { return ms(v) && v <= lim; }
    for (k in s.seen) { n++; if (!own(FILES, k) || !t(s.seen[k])) return false; }
    for (k in s.notified) { n++; var x = s.notified[k]; if (!idInfo(k) || !plain(x) || !exact(x, ['at', 'outcome', 'ref']) || !t(x.at) || !ms(x.ref) || (x.outcome !== 'ok' && x.outcome !== 'unknown')) return false; }
    for (k in s.fails) { n++; var f = s.fails[k]; if (!idInfo(k) || !plain(f) || !exact(f, ['n', 'at', 'ref']) || !t(f.at) || !ms(f.ref) || !Number.isInteger(f.n) || f.n < 1 || f.n > MAX_FAILS) return false; }
    if (s.pending !== null) { var q = s.pending; if (!plain(q) || !exact(q, ['id', 'at', 'ref']) || !idInfo(q.id) || !t(q.at) || !ms(q.ref)) return false; }
    return n <= MAX_KEYS;   // 고정 id 공간(최대 3+18+18)이라 넘으면 손상 — 무조건 초기화 대신 안전 중단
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
    if (!num(at) || at < 0) return { bad: 'invalid' };
    if (at > now + SKEW_MS) return { bad: 'future' };
    if (own(st.seen, f.file) && at < st.seen[f.file]) return { bad: 'regressed' };
    if (now - at > FILES[f.file].maxAgeH * H) return { bad: 'stale', at: at };
    return { at: at };
  }
  function bad(reason) { return { ok: false, reason: reason, send: [], held: [], blocked: [], unresolved: [] }; }
  /* 결과 반영(내부): 'ok'·'unknown' = 보낸 것으로 기록(안내면 기준선을 그 세대로), pending 해제 */
  function record(s, id, ref, now, outcome) {
    s.notified[id] = { at: now, outcome: outcome, ref: ref }; delete s.fails[id];
    var info = idInfo(id); if (info.kind === 'update' && (!own(s.seen, info.file) || ref > s.seen[info.file])) s.seen[info.file] = ref;
    s.pending = null; return s;
  }
  /* 전체 평가: input = {now, state, files:[{file, status:'ok'|'missing'|'invalid', doc}]}
   * → {ok, send:[{id,level,text,ref}], held, blocked, unresolved:[id], state: 발송 전 확정 상태(남은 pending = 불명 기록, 첫 기준선, 해소 정리)} */
  function evaluate(input) {
    var now = input && ms(input.now) && input.now > 0 ? input.now : NaN; if (!num(now)) return bad('invalid-now');
    if (!checkState(input.state)) return bad('state-corrupt');
    if (!checkState(input.state, now)) return bad('state-clock');   // 기록이 지금보다 미래 = 시계 후퇴 의심 → 발송 중단(수동 확인)
    var files = input.files;
    if (!Array.isArray(files) || files.length < 1 || files.length > 3) return bad('invalid-files');
    var st = copy(input.state), unresolved = [], cands = [], dup = Object.create(null), k;
    if (st.pending) { unresolved.push(st.pending.id); record(st, st.pending.id, st.pending.ref, st.pending.at, 'unknown'); }   // 발송 뒤 결과 미기록 = 수신 불명, 자동 재시도 없음
    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      if (!plain(f) || typeof f.file !== 'string' || !own(FILES, f.file) || dup[f.file] || ['ok', 'missing', 'invalid'].indexOf(f.status) < 0) return bad('invalid-files');
      dup[f.file] = true;
      var meta = FILES[f.file], c = classify(f, st, now), base = own(st.seen, f.file) ? st.seen[f.file] : 0;
      if (c.bad) { cands.push({ id: 'feed|' + f.file + '|' + c.bad, ref: base, level: 'alert', text: clip('HAS 확인 필요 — ' + meta.label + ' 파일: ' + FEED_TEXT[c.bad] + '. 앱의 해당 판단은 보류로 보세요.\n' + (c.at ? '마지막 기준 ' + kstLabel(c.at) + '\n' : '') + TAIL) }); continue; }
      /* 정상 관측: 그 세대가 알림 당시 기준선보다 새로우면 그 파일의 장애 기록·차단 해소 */
      for (k in st.notified) { var ni = idInfo(k); if (ni.kind === 'feed' && ni.file === f.file && c.at > st.notified[k].ref) delete st.notified[k]; }
      for (k in st.fails) { var fi = idInfo(k); if (fi.kind === 'feed' && fi.file === f.file && c.at > st.fails[k].ref) delete st.fails[k]; }
      if (!own(st.seen, f.file)) st.seen[f.file] = c.at;   // 첫 정상 관측: 기준선만 조용히 기록
      else if (c.at > st.seen[f.file]) cands.push({ id: 'update|' + f.file, ref: c.at, level: 'info',
        text: clip('HAS 확인 필요 — ' + meta.label + '가 새로 올라왔어요(기준 ' + kstLabel(c.at) + ').\n' + TAIL) });
    }
    var send = [], held = [], blocked = [];
    for (var j = 0; j < cands.length; j++) {
      var a = cands[j], p = own(st.notified, a.id) ? st.notified[a.id] : null, fl = own(st.fails, a.id) ? st.fails[a.id] : null;
      if (p && (a.level === 'alert' || p.ref >= a.ref)) continue;   // 미해소 장애·이미 보낸 세대 = 다시 안 보냄(시간 경과 무관)
      if (fl && fl.ref === a.ref && fl.n >= MAX_FAILS) { blocked.push(a); continue; }
      if (quiet(now) && a.level !== 'alert') { held.push(a); continue; }
      if (send.length >= MAX_SEND) { held.push(a); continue; }
      send.push(a);
    }
    return { ok: true, send: send, held: held, blocked: blocked, unresolved: unresolved, state: st };
  }
  function need(state, item, now) {
    if (!checkState(state) || !plain(item) || !idInfo(item.id) || !ms(item.ref) || !ms(now)) throw new Error('bad-input');
  }
  /* 발송 직전 의도 기록: pending이 비어 있어야 함. GAS는 이 상태를 저장·확인한 뒤에만 외부 호출. */
  function begin(state, item, now) {
    need(state, item, now); if (state.pending !== null) throw new Error('pending-busy');
    var s = copy(state); s.pending = { id: item.id, at: now, ref: item.ref }; return s;
  }
  function mine(state, item) { if (!state.pending || state.pending.id !== item.id || state.pending.ref !== item.ref) throw new Error('pending-mismatch'); }
  /* 발송 결과 반영: outcome 'ok'(확정 성공) | 'unknown'(수신 불명 — 보낸 것으로 기록, 자동 재시도 안 함) */
  function commit(state, item, now, outcome) {
    if (outcome !== 'ok' && outcome !== 'unknown') throw new Error('bad-outcome');
    need(state, item, now); mine(state, item);
    return record(copy(state), item.id, item.ref, now, outcome);
  }
  /* 확정 실패(429·4xx 거부): 보낸 기록 없이 실패 횟수만 — 다음 실행에 재시도, 같은 건 3회면 차단 */
  function fail(state, item, now) {
    need(state, item, now); mine(state, item);
    var s = copy(state), f = own(s.fails, item.id) ? s.fails[item.id] : null;
    s.fails[item.id] = { n: f && f.ref === item.ref ? Math.min(f.n + 1, MAX_FAILS) : 1, at: now, ref: item.ref }; s.pending = null;
    return s;
  }
  return Object.freeze({ evaluate: evaluate, begin: begin, commit: commit, fail: fail, parseState: parseState, checkState: checkState, snapshotOk: snapshotOk, quiet: quiet, emptyState: emptyState, idInfo: idInfo,
    FILES: FILES, MAX_SEND: MAX_SEND, MAX_TEXT: MAX_TEXT, MAX_FAILS: MAX_FAILS, MAX_KEYS: MAX_KEYS });
});
