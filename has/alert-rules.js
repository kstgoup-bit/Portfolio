/* 능동 알림 규칙(순태씨 2026-12-01 '능동형 AI 투자 참모 작업 진행해', 채널 = 텔레그램) — 지피 CR-ALERT-1~3 반영판.
 * 순수 함수: 입력(검토 파일 읽기 결과·직전 알림 상태) → 보낼 알림 목록 + 새 상태. 네트워크·저장·주문 없음.
 * 1단계 범위(CR-ALERT-1): '자료 상태 안내'와 '새 검토 안내'만 보낸다. 보유량·비중·금액·계좌·근거 원문(요지·이유·반론·출처)은 알림에 넣지 않는다.
 *   (순태씨 2026-12-02 12시대 결정) 새 검토 안내에는 종목과 판단을 적고 근거는 'HAS 참조'로 둔다. 판단 문구는 앱 카드 표시와 똑같은 정책 —
 *   매수 쪽은 재무·시세 검증 전 '판단 보류'(D4), 합의 상태는 카드의 consensus 기록으로(앱 HASReviewCards.consensusOf와 같은 규칙, 시험으로 대조).
 *   알림용 별도 투자판단 로직은 없다(파일의 판단을 그대로 옮길 뿐, 발송 여부는 판단과 무관). 사용자 wait 등 기존 판단은 그대로.
 * 비중·현금 알림(2단계)은 승인 전 비활성 — 입력으로 받지 않는다.
 * 상태(state, v:3 — 지피 CR-ALERT-R3-2): {v:3, seen:{파일:관측 고수위 ms}, sent:{파일:전달 세대 ms}, notified:{id:{at,outcome,ref}}, fails:{id:{n,at,ref}}, pending:null|{id,at,ref}}.
 *   seen = 검증된 정상 관측 reviewedAt의 단조 증가 고수위(발송 여부와 무관하게 관측 즉시 올림, 후퇴 판정 기준).
 *   sent = 새 검토 안내를 실제 전달(확정 성공)·수신 불명 처리한 세대(첫 관측은 조용히 기준선). seen > sent 이면 미전달 세대가 남아 있어 아침·재시도에 그 세대로 안내.
 *   v:2 이전 상태는 손상으로 본다(배포된 적 없음 — 임의 초기화 없이 발송 중단).
 *   id 공간은 고정(파일 3 × (장애 5 + 새 검토 1) = 18개): 'feed|파일|장애' · 'update|파일'. 그 밖의 키·값·미래 시각(ref 포함)·서로 모순된 기록은 손상 → ok:false(발송 중단, 초기화·대량 재발송 금지, 수동 확인).
 *   상태 없음(속성 부재)도 자동 초기화하지 않는다(state-absent) — 최초 1회 명시적 설정(GAS hasAlertSetup)으로만 만든다. 빈 문자열 = 손상.
 * 중복·재시도 계약(시간 경과로 풀리지 않음):
 *   - 장애 알림은 (파일·장애)별로 한 번. 확정 성공이든 수신 불명이든 기록은 '정상 확인된 새 세대'(그 파일의 reviewedAt이 알림 당시 기준선 ref보다 새로 정상 관측)에서만 해소.
 *     일시 회복(같은 기준 시각)·시간 경과·다른 장애로 바뀜(A→B→A)은 해소가 아니다. 장애 리마인더(반복 알림)는 없음 — 필요하면 별도 정책 승인.
 *   - 새 검토 안내는 세대(reviewedAt)마다 한 번. 확정 성공·불명 모두 전달 세대(sent)를 그 세대로 올려 같은 세대를 다시 보내지 않음.
 *     관측 고수위보다 오래된 응답(A<B<C에서 C 관측 뒤 B)은 미발송·차단 중이어도 regressed — 안내 후보가 아니며 C의 실패·차단을 덮어쓰거나 풀지 않는다.
 *   - 확정 실패는 같은 건(id·ref)에 3회면 차단(blocked) — 해소(장애) 또는 새 세대(안내)에서만 풀림. 기간 정리 없음.
 *   - pending: GAS가 발송 직전 begin으로 내구 저장. 다음 평가에 pending이 남아 있으면(발송 뒤 중단·저장 실패) 수신 불명으로 기록하고 자동 재시도하지 않음(unresolved로 알림 → 수동 확인).
 *     호출하지 않은 것이 확실할 때만(pending 저장 뒤 정지·설정 변경 확인) cancel로 pending을 지운다(보낸 기록·실패 횟수 없음).
 * 발송 확정은 GAS가 결과를 본 뒤 commit/fail로 반영한다(이 모듈은 발송을 가정하지 않음). 정확히 1회는 보장하지 않는다. 조용한 시간(22:00~07:00 KST)엔 자료 장애 외 보류. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.HASAlertRules = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var H = 3600000, KST_MS = 9 * H, SKEW_MS = 5 * 60000, MAX_FAILS = 3, MAX_SEND = 5, MAX_TEXT = 1500, MAX_LINES = 10, MAX_KEYS = 60;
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
  function emptyState() { return { v: 3, seen: {}, sent: {}, notified: {}, fails: {}, pending: null }; }
  function exact(o, keys) { var k; for (k in o) if (keys.indexOf(k) < 0) return false; return keys.every(function (x) { return own(o, x); }); }
  /* 형식 + 의미 계약(지피 CR-ALERT-R3-3). now가 주어지면 모든 시각·ref가 now+5분 이내여야 함(시계 후퇴·미래 ref 억제 방지).
   *  seen·sent 같은 파일 집합, sent ≤ seen.  장애 기록 ref = 그 파일 seen(없으면 0) — 장애는 관측 고수위에 결속, 새 정상 세대가 오면 해소되어 사라짐.
   *  새 검토 안내 기록 ref ≤ sent, 실패 ref ∈ (sent, seen], 장애는 같은 id에 성공·실패 공존 불가, 안내는 실패 ref > 성공 ref.
   *  pending: 장애 = 같은 id 성공 기록 없음·ref = seen(없으면 0), 안내 = ref = seen > sent(최신 관측 세대만), 둘 다 같은 id·ref 3회 차단 기록과 공존 불가(지피 CR-ALERT-R4-2). */
  function checkState(s, now) {
    if (!plain(s) || !exact(s, ['v', 'seen', 'sent', 'notified', 'fails', 'pending']) || s.v !== 3 || !plain(s.seen) || !plain(s.sent) || !plain(s.notified) || !plain(s.fails)) return false;
    var lim = num(now) ? now + SKEW_MS : Infinity, n = 0, k;
    function t(v) { return ms(v) && v <= lim; }
    function hw(file) { return own(s.seen, file) ? s.seen[file] : 0; }
    function refOk(info, ref, kind) {   // kind: 'ok'(성공 기록) | 'fail' | 'pending'
      if (!t(ref)) return false;
      if (info.kind === 'feed') return ref === hw(info.file);
      if (!own(s.seen, info.file)) return false;
      return kind === 'ok' ? ref <= s.sent[info.file] : ref > s.sent[info.file] && ref <= s.seen[info.file];
    }
    for (k in s.seen) { n++; if (!own(FILES, k) || !t(s.seen[k]) || !own(s.sent, k)) return false; }
    for (k in s.sent) { n++; if (!own(s.seen, k) || !t(s.sent[k]) || s.sent[k] > s.seen[k]) return false; }
    for (k in s.notified) { n++; var x = s.notified[k], xi = idInfo(k); if (!xi || !plain(x) || !exact(x, ['at', 'outcome', 'ref']) || !t(x.at) || (x.outcome !== 'ok' && x.outcome !== 'unknown') || !refOk(xi, x.ref, 'ok')) return false; }
    for (k in s.fails) { n++; var f = s.fails[k], fi = idInfo(k); if (!fi || !plain(f) || !exact(f, ['n', 'at', 'ref']) || !t(f.at) || !Number.isInteger(f.n) || f.n < 1 || f.n > MAX_FAILS || !refOk(fi, f.ref, 'fail')) return false;
      if (own(s.notified, k) && (fi.kind === 'feed' || f.ref <= s.notified[k].ref)) return false; }   // 같은 건 성공·실패 동시 = 모순
    if (s.pending !== null) { var q = s.pending, qi = plain(q) ? idInfo(q.id) : null; if (!qi || !exact(q, ['id', 'at', 'ref']) || !t(q.at) || !refOk(qi, q.ref, 'pending')) return false;
      if (qi.kind === 'feed' && own(s.notified, q.id)) return false;   // 이미 보낸 장애를 다시 보내는 중 = 모순
      if (qi.kind === 'update' && q.ref !== s.seen[qi.file]) return false;   // 지피 CR-ALERT-R4-2: 안내 의도는 최신 관측 세대만(중간 세대 = evaluate가 만들지 않음)
      if (own(s.fails, q.id) && s.fails[q.id].ref === q.ref && s.fails[q.id].n >= MAX_FAILS) return false; }   // 같은 건 3회 차단 중 발송 의도 = 모순(불명 확정으로 차단 우회 방지)
    return n <= MAX_KEYS;   // 고정 id 공간(최대 3+3+18+18)이라 넘으면 손상 — 무조건 초기화 대신 안전 중단
  }
  /* 상태 읽기: null/undefined(속성 없음) = state-absent(자동 초기화 안 함, hasAlertSetup 필요), 빈 문자열·형식 오류 = state-corrupt */
  function parseState(raw) {
    if (raw === null || raw === undefined) return { ok: false, reason: 'state-absent' };
    if (typeof raw !== 'string' || raw.length < 1 || raw.length > 9000) return { ok: false, reason: 'state-corrupt' };
    var s; try { s = JSON.parse(raw); } catch (e) { return { ok: false, reason: 'state-corrupt' }; }
    return checkState(s) ? { ok: true, state: s } : { ok: false, reason: 'state-corrupt' };
  }
  /* 최초 설정용 빈 상태 문자열(명시적 설정 절차에서만 사용) */
  function initialState() { return JSON.stringify(emptyState()); }
  function copy(s) { return JSON.parse(JSON.stringify(s)); }
  function clip(t) { return t.length > MAX_TEXT ? t.slice(0, MAX_TEXT - 1) + '…' : t; }
  var TAIL = '자세한 내용은 HAS 앱에서만 확인 · AI 참고 안내이며 투자 자문 아님 · 최종 결정은 순태씨';
  /* 카드 표시 문구 — has/review-cards.js(VERDICT·HELD·CONS·consensusOf)와 같아야 한다(tests/alert-rules.test.cjs가 대조). */
  var VLABEL = { 'buy-review': '🟢 매수 검토', 'add-review': '🟢 추가 매수 검토', 'hold-long': '🔵 장기보유', 'wait': '🟡 관망·보류', 'trim-review': '🟠 비중 축소 검토', 'sell-review': '🔴 매도 검토' };
  var VHELD = { 'buy-review': '🧠 매수 후보 · 판단 보류(재무·시세 검증 전)', 'add-review': '🧠 추가 매수 후보 · 판단 보류(재무·시세 검증 전)' };
  var CLABEL = { agreed: '🤝 지피 합의', solo: '🧑 클로 단독 의견', disagree: '⚖ 의견 불일치로 보류', 'no-response': '⌛ 지피 응답 없음 · 보류', expired: '⏰ 합의 기한(7일) 지남 · 다시 확인 필요', mismatch: '🧑 클로 단독 (합의 기록이 이 판단과 맞지 않음)' };
  function kstDay(iso) { var t = Date.parse(iso); if (!Number.isFinite(t)) return ''; return new Date(t + KST_MS).toISOString().slice(0, 10); }
  function consensusOf(c, d, now) {
    var x = c && c.consensus; if (!x) return 'solo';
    if (typeof x !== 'object' || ['agreed', 'disagree', 'no-response'].indexOf(x.status) < 0) return 'mismatch';
    var m = typeof x.review === 'string' && /^GPT-REVIEW-ai-review-(\d{4})(\d{2})(\d{2})-\d{4}\.md$/.exec(x.review), day = kstDay(d.reviewedAt);
    if (!m || x.date !== m[1] + '-' + m[2] + '-' + m[3] || x.date !== day || x.ticker !== c.ticker || x.market !== c.market || x.verdict !== c.verdict) return 'mismatch';
    if (x.status !== 'agreed') return x.status;
    var age = (now - Date.parse(x.date + 'T00:00:00+09:00')) / 86400000;
    return age >= 0 && age <= 7 ? 'agreed' : 'expired';
  }
  /* 지피 CR-ALERT-DETAIL-3(합의 안전 경계): 알림에서는 'agreed'를 확정 합의처럼 보이지 않게 '합의 기록(미검증) · 클로 의견'으로 낮춘다.
   * 현재 consensus는 앱 표시용 구조 검사일 뿐 지피 원판단·SHA 인증이 아님 — 엄격 합의 계약(strict-consensus) 전환 때 앱과 함께 바꾼다. 나머지 상태는 앱 카드와 같다. */
  var ALERT_CLABEL = { agreed: '🤝 지피 합의 기록(미검증) · 클로 의견' };
  function cardLabel(c, d, now) { var k = consensusOf(c, d, now); return (VHELD[c.verdict] || VLABEL[c.verdict]) + ' · ' + (ALERT_CLABEL[k] || CLABEL[k]); }
  /* 지피 CR-ALERT-DETAIL-2: 카드 이름은 한 줄의 종목명만 — 제어·서식(방향 제어·폭 없는 문자)·줄 구분 문자, 링크·도메인·@, 판단·근거처럼 보이는 문구가 있으면
   * 이름을 쓰지 않고 검증된 시장·종목코드만 표시(생략 사유 표시). 정상 이름은 24글자(코드 포인트, 서로게이트 안 쪼갬)까지. */
  var NAME_MAX = 24;
  var NAME_BAD = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Co}\p{Cs}]|:\/\/|www\.|@|https?:|[🟢🔵🟡🟠🔴🧠🤝🧑⚖⌛⏰•…]|매수|매도|판단|근거|합의|보류|비중|투자 자문|HAS /iu;
  /* 지피 CR-ALERT-DETAIL-R2-1: TLD 목록에 의존하지 않는 보수적 도메인 모양 — NFKC 정규화(전각 → 반각) 뒤 '글자·숫자 + 점(. 。) + 글자로 시작하는 2글자 이상'(점 뒤 띄어쓰기 없음, 최상위 도메인은 숫자로 시작하지 않음).
   * 'Inc. Class B'처럼 점 뒤 띄어쓰기·'S.p.A'처럼 한 글자 마디·'3.5배' 같은 소수는 정상 이름으로 남는다. (이름은 아래 nameOf에서 점 치환으로 표시 — 순태씨 2026-12-02.) */
  var DOMAIN_LIKE = /[\p{L}\p{N}][.\u3002]\p{L}[\p{L}\p{N}]/u;
  function nameOf(c) {
    var n = c.name;
    if (typeof n !== 'string') return { bad: true };
    n = n.normalize('NFKC');
    if (NAME_BAD.test(n)) return { bad: true };
    if (n === c.ticker) return { text: '' };
    if (n.indexOf(c.ticker + ' ') === 0) n = n.slice(c.ticker.length + 1);
    /* 순태씨 2026-12-02 '2번': 도메인 모양 이름은 통째로 빼지 않고 점(. 。)만 '·'로 바꿔 읽을 수 있게(Amazon.com → Amazon·com, 링크로 안 눌림).
     * 경로 모양(/ \)까지 있으면(t.me/x) 링크 흉내가 강하므로 계속 생략. 바꾼 뒤에도 도메인 모양이면 생략(방어). */
    var dotted = false;
    if (DOMAIN_LIKE.test(n)) { if (/[\/\\]/.test(n)) return { bad: true }; n = n.replace(/[.\u3002]/g, '\u00b7'); dotted = true; if (DOMAIN_LIKE.test(n)) return { bad: true }; }
    n = n.replace(/\s+/g, ' ').trim(); if (!n) return { text: '' };
    var cp = Array.from(n); return { text: cp.length > NAME_MAX ? cp.slice(0, NAME_MAX - 1).join('') + '…' : n, dotted: dotted };
  }
  /* 지피 CR-ALERT-DETAIL-R2-1: 티커는 식별자·상태 키·판정 계약 그대로, 알림 출력에서만 도메인 모양(EVIL.COM)이면 점을 '·'로 바꾸고 안내. BRK.B 같은 한 글자 마디는 그대로. */
  function tickerText(t) { return DOMAIN_LIKE.test(t) ? { text: t.replace(/\./g, '·'), changed: true } : { text: t }; }
  function cardLine(c, d, now) {
    var nm = nameOf(c), tk = tickerText(c.ticker), id = '[' + c.market + ' ' + tk.text + ']';
    return '• ' + id + (tk.changed ? ' (코드 점 표시 변경)' : '') + (nm.bad ? ' (종목명 형식 이상 — 이름 생략)' : nm.text ? ' ' + nm.text + (nm.dotted ? ' (이름 점 표시 변경)' : '') : '') + ' ' + cardLabel(c, d, now);
  }
  /* 매도·축소 → 매수 쪽(보류) → 장기보유 → 관망 순, 같은 순위는 파일 순서. 최대 10줄.
   * 지피 CR-ALERT-DETAIL-1: 끝을 자르지 않는다 — budget(머리·꼬리 뒤 남은 길이) 안에 '완전한 행'만 넣고, 생략 줄 자리를 먼저 확보. 생략 수 = 전체 - 포함 수. */
  var ORDER = ['sell-review', 'trim-review', 'buy-review', 'add-review', 'hold-long', 'wait'];
  function cardLines(d, now, budget) {
    var room = num(budget) ? budget : MAX_TEXT;
    var cs = d.cards.map(function (c, i) { return { c: c, i: i }; }).sort(function (a, b) { return (ORDER.indexOf(a.c.verdict) - ORDER.indexOf(b.c.verdict)) || (a.i - b.i); });
    var more = function (n) { return '… 외 ' + n + '종목'; }, reserve = more(cs.length).length + 1, out = [], used = 0;
    for (var i = 0; i < cs.length && out.length < MAX_LINES; i++) {
      var ln = cardLine(cs[i].c, d, now), add = (out.length ? 1 : 0) + ln.length, rest = cs.length - i - 1;
      if (used + add + (rest > 0 ? reserve : 0) > room) break;
      out.push(ln); used += add;
    }
    if (out.length < cs.length) out.push(more(cs.length - out.length));
    return out.join('\n');
  }
  var UPDATE_TAIL = '근거: HAS 참조\nAI 참고 안내이며 투자 자문 아님 · 최종 결정은 순태씨';
  /* 새 검토 안내 본문: 머리·꼬리(근거: HAS 참조·자문 아님)를 먼저 확보하고 남은 길이 안에서만 카드 행(지피 CR-ALERT-DETAIL-1) — 끝 자르기 없음. */
  function updateText(meta, at, d, now) {
    var head = 'HAS 새 검토 — ' + meta.label + '(기준 ' + kstLabel(at) + ')\n', tail = '\n' + UPDATE_TAIL;
    return head + cardLines(d, now, MAX_TEXT - head.length - tail.length) + tail;
  }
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
  /* 결과 반영(내부): 'ok'·'unknown' = 보낸 것으로 기록(안내면 전달 세대 sent를 그 세대로 — 관측 고수위 seen은 건드리지 않음), pending 해제 */
  function record(s, id, ref, now, outcome) {
    s.notified[id] = { at: now, outcome: outcome, ref: ref }; delete s.fails[id];
    var info = idInfo(id); if (info.kind === 'update' && ref > s.sent[info.file]) s.sent[info.file] = ref;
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
      /* 정상 관측(c.at ≥ 고수위): 그 세대가 장애 당시 고수위보다 새로우면 그 파일의 장애 기록·차단 해소 */
      for (k in st.notified) { var ni = idInfo(k); if (ni.kind === 'feed' && ni.file === f.file && c.at > st.notified[k].ref) delete st.notified[k]; }
      for (k in st.fails) { var fi = idInfo(k); if (fi.kind === 'feed' && fi.file === f.file && c.at > st.fails[k].ref) delete st.fails[k]; }
      if (!own(st.seen, f.file)) { st.seen[f.file] = c.at; st.sent[f.file] = c.at; continue; }   // 첫 정상 관측: 기준선만 조용히 기록
      if (c.at > st.seen[f.file]) st.seen[f.file] = c.at;   // 관측 고수위는 발송 여부와 무관하게 즉시 올림(지피 CR-ALERT-R3-2)
      if (c.at > st.sent[f.file]) cands.push({ id: 'update|' + f.file, ref: c.at, level: 'info',
        text: updateText(meta, c.at, f.doc, now) });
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
  /* 발송 직전 의도 기록: pending이 비어 있어야 함. GAS는 이 상태를 저장·확인한 뒤에만 외부 호출.
   * 차단된 건(같은 id·ref 3회 확정 실패)·최신 관측보다 오래된 안내 세대는 checkState에서 거부(지피 CR-ALERT-R4-2). */
  function begin(state, item, now) {
    need(state, item, now); if (state.pending !== null) throw new Error('pending-busy');
    var s = copy(state); s.pending = { id: item.id, at: now, ref: item.ref };
    if (!checkState(s)) throw new Error('bad-input');   // 상태 계약과 맞지 않는 발송 의도(관측 없는 파일·이미 전달한 세대 등) 거부
    return s;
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
    if (f && f.ref > item.ref) throw new Error('stale-item');   // 더 새 세대의 실패·차단을 옛 세대로 덮어쓰지 않음
    s.fails[item.id] = { n: f && f.ref === item.ref ? Math.min(f.n + 1, MAX_FAILS) : 1, at: now, ref: item.ref }; s.pending = null;
    return s;
  }
  /* 호출하지 않은 것이 확실할 때(pending 저장 뒤 긴급 정지·수신 설정 변경·읽기 오류 확인) 발송 의도 취소: 보낸 기록·실패 횟수 없이 pending만 비움(지피 CR-ALERT-R3-1).
   * GAS는 이 상태 저장에 실패하면 pending을 그대로 두고, 다음 실행이 보수적으로 수신 불명 처리한다. */
  function cancel(state, item, now) { need(state, item, now); mine(state, item); var s = copy(state); s.pending = null; return s; }
  return Object.freeze({ evaluate: evaluate, begin: begin, commit: commit, fail: fail, cancel: cancel, parseState: parseState, checkState: checkState, initialState: initialState, snapshotOk: snapshotOk, quiet: quiet, cardLabel: cardLabel, cardLines: cardLines, cardLine: cardLine, updateText: function (file, at, d, now) { return updateText(FILES[file], at, d, now); }, emptyState: emptyState, idInfo: idInfo,
    FILES: FILES, MAX_SEND: MAX_SEND, MAX_TEXT: MAX_TEXT, MAX_LINES: MAX_LINES, MAX_FAILS: MAX_FAILS, MAX_KEYS: MAX_KEYS });
});
