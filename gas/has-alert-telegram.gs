// =====================================================================
// HAS 능동 알림 → 텔레그램 (초안 · 배포 안 함 · 순태씨 승인 전 붙여넣기·토큰 입력·시험 발송·트리거 금지)
// 순태씨 2026-12-01: '능동형 AI 투자 참모 작업 진행해', 알림 채널 = 텔레그램. 지피 CR-ALERT-1~3 반영판.
// 규칙은 has/alert-rules.js(HASAlertRules)를 같은 GAS 프로젝트에 파일로 붙여 넣어 그대로 쓴다(앱·시험과 같은 코드).
// 보내는 내용: 자료 상태 안내 + 새 검토 안내(순태씨 2026-12-02: 종목·판단은 앱 카드와 같은 문구로 적고 근거는 'HAS 참조', 매수 쪽은 '판단 보류').
//   보유량·비중·금액·계좌·근거 원문(요지·이유·반론·출처)은 보내지 않는다. 문구는 HASAlertRules가 만든다.
// 비밀값: 봇 토큰·채팅 ID는 저장소에 두지 않는다(승인 뒤 순태씨가 스크립트 속성 HAS_TG_TOKEN, HAS_TG_CHAT 에 직접). 없으면 중단.
//   토큰이 든 주소·예외 문구·응답 원문은 로그에 남기지 않는다(결과 분류 코드만).
// 읽기 전용: 공개 검토 파일(reviews/*-latest.json) 3개만. 계좌·금액·보유 기록·백업은 읽지 않는다. 주문·매매 기능 없음.
// 발송 결과: 확정 성공(HTTP 200 + ok:true + message_id) → 기록 / 확정 실패(429·4xx + ok:false) → 실패 횟수만(같은 건 3회면 차단)
//   / 수신 불명(예외·5xx·200인데 형식 다름) → 보낸 것으로 기록·자동 재시도 안 함·로그로 수동 확인.
// 발송 의도(지피 CR-ALERT-R2-1): 건마다 발송 직전 pending(식별자·세대·시각)을 저장하고 다시 읽어 확인한 뒤에만 호출(실패하면 호출 0).
//   호출 뒤 실행이 끊기거나(시간 초과·중단) 결과 저장이 실패하면 pending이 남고, 다음 실행은 그 건을 수신 불명으로 기록해 자동 재시도하지 않는다.
//   텔레그램 발송과 저장은 원자적이지 않아 '정확히 1회'는 보장하지 않는다(최대 1회 시도 + 불명은 수동 확인).
// 알림 상태(HAS_ALERT_STATE)가 손상·시계 이상·빈 문자열이면 초기화하지 않고 발송 중단(수동 확인 — 대량 재발송 방지).
//   상태가 아예 없으면(속성 부재) 자동으로 만들지 않고 중단한다. 최초 1회만 순태씨 승인 뒤 hasAlertSetup()을 직접 실행해 만든다(이미 있으면 덮어쓰지 않음).
//   운영 전제: 상태를 잃으면(삭제·소실) 실행은 계속 멈춰 있고, 다시 만드는 것은 별도 승인된 수동 복구로만 한다.
// 긴급 정지(지피 CR-ALERT-R2-3·R3-1): 스크립트 속성 HAS_ALERT_STOP 이 '있으면'(빈 문자열 포함 어떤 값이든) 정지. 속성 읽기 오류도 정지.
//   확인 시점: 잠금 전 · 잠금 뒤 · 각 건 pending 저장 전 · pending 저장·재읽기 확인 뒤(외부 호출 직전). 토큰·채팅 ID도 같은 시점마다 다시 읽어 바뀌면 중단.
//   pending 저장 뒤 정지·변경·읽기 오류를 확인하면 호출 0 → pending 취소를 저장(호출 안 한 것이 확실한 경우만). 취소 저장도 실패하면 pending이 남아 다음 실행이 수신 불명으로 기록(재시도 없음).
//   남는 경쟁 구간: 마지막 확인과 UrlFetchApp 호출 사이(비원자적)에 바뀐 정지·설정은 이번 건에 반영되지 않는다. 이미 텔레그램으로 나간 요청은 취소할 수 없다.
// 상태 보전(지피 CR-ALERT-R4-1): 처음 읽은 HAS_ALERT_STATE 원문을 '예상 상태'로 삼고, 매 저장 직전 현재 속성이 예상과 정확히 같은지 대조한다.
//   없음·빈 문자열·다른 내용·읽기 오류면 쓰지 않고(외부 변경을 덮지 않음) 중단. 저장·재읽기 성공 뒤에만 예상 상태를 새 문자열로 바꾼다.
//   pending 저장 뒤 외부 호출 직전에도 상태가 예상 pending 그대로인지 다시 확인 — 다르면 호출 0, 취소 저장도 하지 않음(바꾼 쪽 상태 보존).
//   호출 뒤 결과 저장 때 상태가 바뀌어 있으면 결과를 쓰지 않고 '수신 불명 — 텔레그램에서 직접 확인'으로 남기고 추가 발송 중단.
//   잠금(LockService)은 잠금을 쓰는 실행끼리만 막고, 사람이 편집기에서 바꾸는 속성은 막지 못한다. 대조와 쓰기 사이에도 비원자적 틈이 남는다.
//   수동 복구 절차: ① HAS_ALERT_STOP 추가 ② Apps Script '실행' 목록에서 hasAlertRun 실행 중인 것이 없음을 확인 ③ 상태 확인·복구(별도 승인) ④ STOP 제거.
//   상태가 없을 때 새로 만드는 것은 기존대로 hasAlertSetup 수동 1회만.
// 복구 필요 표시(지피 CR-ALERT-R5-1): 위 대조에서 상태 변경·소실·읽기 오류를 감지하면(조회 중·pending 저장·호출 직전·취소·결과 저장,
//   발송 뒤 결과 저장 실패로 pending 보전을 확인 못 한 경우 포함) 상태 원문은 그대로 두고 스크립트 속성 HAS_ALERT_RECOVERY 를 남긴다.
//   이 속성이 '있으면'(어떤 값이든) 또는 읽기 오류면 이후 모든 실행이 잠금 전·잠금 뒤·pending 저장 전·호출 직전에 멈춘다
//   — 형식상 정상인 옛 상태로 바뀌어도 수동 해제 전에는 다시 보내지 않는다. 이미 있으면 덮지 않고, HAS_ALERT_STOP·토큰·채팅 ID는 건드리지 않는다.
//   값 = '시각(ms) 사유코드'(비밀값 없음). 정상 상태에서 남은 pending의 수신 불명 처리 경로는 그대로(표시 안 함).
//   한계: 표시 저장 자체가 실패하면 이번 실행만 멈추고 다음 실행 중지는 보장 못 함(로그 경고 — 즉시 HAS_ALERT_STOP 수동 추가).
//   사람이 표시를 지우거나 실행이 표시 저장 전에 끊기는 경우도 막지 못한다(원자적 보장 아님).
//   해제 절차(별도 승인): ① HAS_ALERT_STOP 추가 ② 실행 중인 hasAlertRun 없음 확인 ③ 텔레그램에서 수신 여부 확인 ④ 상태 확인·복구
//   ⑤ HAS_ALERT_RECOVERY 삭제 ⑥ HAS_ALERT_STOP 제거.
// =====================================================================
var HAS_ALERT_PAGES = 'https://kstgoup-bit.github.io/Portfolio/reviews/';   // 확인 필요(미검증): 실제 Pages 주소
var HAS_ALERT_FILES = ['latest.json', 'fear-us-latest.json', 'holdings-latest.json'];
var HAS_ALERT_MAX_BYTES = 1000000;

function hasAlertLog_(msg) { console.log('has-alert: ' + msg); }

function hasAlertReadReview_(file) {   // → {file, status:'ok'|'missing'|'invalid', doc}
  var res;
  try { res = UrlFetchApp.fetch(HAS_ALERT_PAGES + file + '?t=' + Date.now(), { muteHttpExceptions: true, followRedirects: false }); } catch (e) { return { file: file, status: 'missing' }; }
  try {
    if (res.getResponseCode() !== 200) return { file: file, status: 'missing' };
    var text = res.getContentText();
    if (typeof text !== 'string' || text.length > HAS_ALERT_MAX_BYTES) return { file: file, status: 'invalid' };
    return { file: file, status: 'ok', doc: JSON.parse(text) };
  } catch (e) { return { file: file, status: 'invalid' }; }
}

function hasAlertSend_(token, chat, text) {   // → 'ok' | 'fail' | 'unknown'
  var res, code, body = null;
  try {
    res = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', { method: 'post', muteHttpExceptions: true, followRedirects: false,
      payload: { chat_id: chat, text: text, disable_web_page_preview: 'true' } });
  } catch (e) { return 'unknown'; }   // 예외 문구에 토큰 주소가 있을 수 있어 남기지 않음
  try { code = res.getResponseCode(); } catch (e) { return 'unknown'; }
  try { body = JSON.parse(res.getContentText()); } catch (e) { body = null; }
  if (code === 200 && body && body.ok === true && body.result && typeof body.result.message_id === 'number') return 'ok';
  if ((code === 429 || (code >= 400 && code < 500)) && body && body.ok === false) return 'fail';
  return 'unknown';
}

function hasAlertProp_(props, key) {   // → 값 | null(없음) | undefined(읽기 오류)
  try { return props.getProperty(key); } catch (e) { return undefined; }
}

function hasAlertGo_(props, token, chat) {   // 계속해도 되는지: 정지 없음 + 복구 표시 없음 + 설정 그대로 + 읽기 오류 없음 → '' | 멈춤 사유
  var stop = hasAlertProp_(props, 'HAS_ALERT_STOP');
  if (stop === undefined) return '설정 읽기 오류';
  if (stop !== null) return '긴급 정지';   // 빈 문자열 포함 어떤 값이든 정지
  var rec = hasAlertProp_(props, 'HAS_ALERT_RECOVERY');   // 지피 CR-ALERT-R5-1
  if (rec === undefined) return '설정 읽기 오류';
  if (rec !== null) return '복구 필요 표시(수동 해제 전 중지)';
  var t = hasAlertProp_(props, 'HAS_TG_TOKEN'), c = hasAlertProp_(props, 'HAS_TG_CHAT');
  if (t === undefined || c === undefined) return '설정 읽기 오류';
  if (t !== token || c !== chat) return '수신 설정 변경';
  return '';
}

function hasAlertSame_(props, expect) {   // 현재 상태 속성이 예상 문자열과 정확히 같은지(없음·읽기 오류 = 다름)
  var cur = hasAlertProp_(props, 'HAS_ALERT_STATE');
  return typeof cur === 'string' && cur === expect;
}

function hasAlertSave_(props, state, expect) {   // → 새 문자열(성공) | 'changed'(예상과 다름 — 쓰지 않음) | ''(저장·재읽기 실패)
  if (!hasAlertSame_(props, expect)) return 'changed';   // 지피 CR-ALERT-R4-1: 다른 곳에서 지우거나 바꾼 상태를 덮지 않음
  var text = JSON.stringify(state);
  try { props.setProperty('HAS_ALERT_STATE', text); return props.getProperty('HAS_ALERT_STATE') === text ? text : ''; } catch (e) { return ''; }
}

function hasAlertLatch_(props, code) {   // 지피 CR-ALERT-R5-1: 복구 필요 표시 → 로그 꼬리말(저장·이미 있음·실패)
  var cur = hasAlertProp_(props, 'HAS_ALERT_RECOVERY');
  if (cur !== null && cur !== undefined) return ' · 복구 필요 표시 이미 있음(다음 실행 중지 유지)';
  var v = String(Date.now()) + ' ' + code;
  try { props.setProperty('HAS_ALERT_RECOVERY', v); if (props.getProperty('HAS_ALERT_RECOVERY') === v) return ' · 복구 필요 표시 저장(수동 해제 전 다음 실행 중지)'; } catch (e) {}
  return ' · 경고: 복구 필요 표시 저장 실패 — 다음 실행 중지 보장 못 함, 즉시 HAS_ALERT_STOP 수동 추가 필요';
}

function hasAlertSaveSetup_(props, text) {   // 최초 설정 전용(상태 없음 확인 뒤)
  try { props.setProperty('HAS_ALERT_STATE', text); return props.getProperty('HAS_ALERT_STATE') === text; } catch (e) { return false; }
}

function hasAlertRun() {   // 예약 실행(1시간 간격 예정) — 승인 전 트리거 만들지 않음
  var props = PropertiesService.getScriptProperties();
  var stop0 = hasAlertProp_(props, 'HAS_ALERT_STOP');
  if (stop0 !== null) { hasAlertLog_('긴급 정지 또는 설정 읽기 오류 — 중단'); return; }
  var rec0 = hasAlertProp_(props, 'HAS_ALERT_RECOVERY');   // 지피 CR-ALERT-R5-1
  if (rec0 !== null) { hasAlertLog_('복구 필요 표시 또는 설정 읽기 오류 — 중단(수동 해제 전 발송 안 함)'); return; }
  var lock = LockService.getScriptLock(), got = false;
  try { got = lock.tryLock(30000); } catch (e) { got = false; }
  if (!got) { hasAlertLog_('잠금 실패 — 중단'); return; }
  try {
    var token = hasAlertProp_(props, 'HAS_TG_TOKEN'), chat = hasAlertProp_(props, 'HAS_TG_CHAT');   // 잠금 뒤에 읽은 값만 사용
    if (!token || !chat) { hasAlertLog_('토큰·채팅 ID 없음 또는 읽기 오류 — 중단'); return; }
    var why = hasAlertGo_(props, token, chat);
    if (why) { hasAlertLog_(why + ' — 중단(잠금 뒤 확인)'); return; }
    var raw = hasAlertProp_(props, 'HAS_ALERT_STATE');
    if (raw === undefined) { hasAlertLog_('알림 상태 읽기 오류 — 중단' + hasAlertLatch_(props, 'state-read-error')); return; }
    var parsed = HASAlertRules.parseState(raw);
    if (!parsed.ok) { hasAlertLog_(parsed.reason === 'state-absent' ? '알림 상태 없음 — 자동 초기화 안 함, 승인된 최초 설정(hasAlertSetup) 필요 · 발송 중단' : '알림 상태 손상 — 발송 중단(수동 확인)'); return; }
    var files = HAS_ALERT_FILES.map(hasAlertReadReview_), now = Date.now();
    var out = HASAlertRules.evaluate({ now: now, state: parsed.state, files: files });
    if (!out.ok) { hasAlertLog_('평가 실패 ' + out.reason + ' — 발송 중단(수동 확인)'); return; }
    var state = out.state, expect = raw, w;
    w = hasAlertSave_(props, state, expect);
    if (w === 'changed') { hasAlertLog_('조회 중 알림 상태가 바뀌거나 사라짐 — 덮어쓰지 않고 발송 중단(수동 확인)' + hasAlertLatch_(props, 'state-changed-scan')); return; }
    if (!w) { hasAlertLog_('상태 저장 실패 — 발송 중단'); return; }
    expect = w;
    if (out.unresolved.length) hasAlertLog_('지난 실행 결과 미기록 ' + out.unresolved.length + '건 = 수신 불명으로 기록(재시도 안 함, 텔레그램에서 직접 확인)');
    var sent = 0, stop = '';
    for (var i = 0; i < out.send.length; i++) {
      var m = out.send[i];
      why = hasAlertGo_(props, token, chat);
      if (why) { stop = why; break; }
      var next = HASAlertRules.begin(state, m, now);
      w = hasAlertSave_(props, next, expect);
      if (w === 'changed') { stop = '알림 상태가 바뀌거나 사라짐(이번 건 호출 안 함, 덮어쓰지 않음)' + hasAlertLatch_(props, 'state-changed-pending'); break; }
      if (!w) { stop = '발송 전 기록 실패(이번 건 호출 안 함)'; break; }
      state = next; expect = w;
      why = hasAlertGo_(props, token, chat);   // 지피 CR-ALERT-R3-1: pending 저장 중 바뀐 정지·설정을 외부 호출 직전에 다시 확인
      if (why) {
        var back = HASAlertRules.cancel(state, m, now);
        w = hasAlertSave_(props, back, expect);
        if (w === 'changed') stop = why + '(호출 안 함, 알림 상태가 바뀌어 취소 기록 안 함 — 수동 확인)' + hasAlertLatch_(props, 'state-changed-cancel');
        else if (w) { state = back; expect = w; stop = why + '(호출 안 함, 발송 의도 취소)'; }
        else stop = why + '(호출 안 함, 취소 기록 실패 — 다음 실행 수신 불명 처리)';
        break;
      }
      if (!hasAlertSame_(props, expect)) { stop = '외부 호출 직전 알림 상태가 바뀌거나 사라짐(호출 안 함, 덮어쓰지 않음 — 수동 확인)' + hasAlertLatch_(props, 'state-changed-precall'); break; }   // 지피 CR-ALERT-R4-1
      var r = hasAlertSend_(token, chat, m.text);
      var after = r === 'fail' ? HASAlertRules.fail(state, m, now) : HASAlertRules.commit(state, m, now, r);
      w = hasAlertSave_(props, after, expect);
      if (w === 'changed') { stop = '발송 뒤 알림 상태가 바뀌거나 사라짐 — 결과 기록 안 함, 수신 불명(텔레그램에서 직접 확인), 추가 발송 중단' + hasAlertLatch_(props, 'state-changed-after-send'); break; }
      if (!w) {   // pending이 그대로 남아 있으면 다음 실행이 수신 불명 처리(정상 복구 경로), 확인 못 하면 복구 필요 표시
        stop = hasAlertSame_(props, expect) ? '결과 저장 실패(다음 실행에 수신 불명으로 기록)' : '결과 저장 실패·pending 보전 확인 불가 — 수신 불명(텔레그램에서 직접 확인)' + hasAlertLatch_(props, 'state-unconfirmed-after-send');
        break;
      }
      state = after; expect = w;
      if (r === 'ok') { sent++; continue; }
      stop = r === 'fail' ? '확정 실패' : '수신 불명(텔레그램에서 직접 확인)'; break;
    }
    hasAlertLog_('발송 ' + sent + '/' + out.send.length + ' 보류 ' + out.held.length + ' 차단 ' + out.blocked.length + (stop ? ' · 멈춤: ' + stop : ''));
  } finally { try { lock.releaseLock(); } catch (e) {} }
}

function hasAlertSetup() {   // 최초 1회 수동 설정(순태씨 승인 뒤 직접 실행) — 상태가 없을 때만 빈 상태를 만든다. 발송·조회·트리거 없음.
  var props = PropertiesService.getScriptProperties(), lock = LockService.getScriptLock(), got = false;
  try { got = lock.tryLock(30000); } catch (e) { got = false; }
  if (!got) { hasAlertLog_('잠금 실패 — 설정 안 함'); return; }
  try {
    var raw = hasAlertProp_(props, 'HAS_ALERT_STATE');
    if (raw !== null) { hasAlertLog_(raw === undefined ? '설정 읽기 오류 — 설정 안 함' : '알림 상태가 이미 있음 — 덮어쓰지 않음(손상이면 별도 승인된 수동 복구)'); return; }
    hasAlertLog_(hasAlertSaveSetup_(props, HASAlertRules.initialState()) ? '알림 상태 최초 설정 완료' : '알림 상태 저장 실패');
  } finally { try { lock.releaseLock(); } catch (e) {} }
}
