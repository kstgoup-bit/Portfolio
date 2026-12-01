// =====================================================================
// HAS 능동 알림 → 텔레그램 (초안 · 배포 안 함 · 순태씨 승인 전 붙여넣기·토큰 입력·시험 발송·트리거 금지)
// 순태씨 2026-12-01: '능동형 AI 투자 참모 작업 진행해', 알림 채널 = 텔레그램. 지피 CR-ALERT-1~3 반영판.
// 규칙은 has/alert-rules.js(HASAlertRules)를 같은 GAS 프로젝트에 파일로 붙여 넣어 그대로 쓴다(앱·시험과 같은 코드).
// 보내는 내용: 'HAS 확인 필요' 수준의 자료 상태 안내만. 종목·보유량·비중·금액·계좌·판단·근거 원문은 보내지 않는다. 행동(매수·매도) 문구 없음.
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

function hasAlertGo_(props, token, chat) {   // 계속해도 되는지: 정지 없음 + 설정 그대로 + 읽기 오류 없음 → '' | 멈춤 사유
  var stop = hasAlertProp_(props, 'HAS_ALERT_STOP');
  if (stop === undefined) return '설정 읽기 오류';
  if (stop !== null) return '긴급 정지';   // 빈 문자열 포함 어떤 값이든 정지
  var t = hasAlertProp_(props, 'HAS_TG_TOKEN'), c = hasAlertProp_(props, 'HAS_TG_CHAT');
  if (t === undefined || c === undefined) return '설정 읽기 오류';
  if (t !== token || c !== chat) return '수신 설정 변경';
  return '';
}

function hasAlertSave_(props, state) {   // 저장 후 다시 읽어 같은지 확인(내구 저장 확인)
  var text = JSON.stringify(state);
  try { props.setProperty('HAS_ALERT_STATE', text); return props.getProperty('HAS_ALERT_STATE') === text; } catch (e) { return false; }
}

function hasAlertRun() {   // 예약 실행(1시간 간격 예정) — 승인 전 트리거 만들지 않음
  var props = PropertiesService.getScriptProperties();
  var stop0 = hasAlertProp_(props, 'HAS_ALERT_STOP');
  if (stop0 !== null) { hasAlertLog_('긴급 정지 또는 설정 읽기 오류 — 중단'); return; }
  var lock = LockService.getScriptLock(), got = false;
  try { got = lock.tryLock(30000); } catch (e) { got = false; }
  if (!got) { hasAlertLog_('잠금 실패 — 중단'); return; }
  try {
    var token = hasAlertProp_(props, 'HAS_TG_TOKEN'), chat = hasAlertProp_(props, 'HAS_TG_CHAT');   // 잠금 뒤에 읽은 값만 사용
    if (!token || !chat) { hasAlertLog_('토큰·채팅 ID 없음 또는 읽기 오류 — 중단'); return; }
    var why = hasAlertGo_(props, token, chat);
    if (why) { hasAlertLog_(why + ' — 중단(잠금 뒤 확인)'); return; }
    var raw = hasAlertProp_(props, 'HAS_ALERT_STATE');
    if (raw === undefined) { hasAlertLog_('설정 읽기 오류 — 중단'); return; }
    var parsed = HASAlertRules.parseState(raw);
    if (!parsed.ok) { hasAlertLog_(parsed.reason === 'state-absent' ? '알림 상태 없음 — 자동 초기화 안 함, 승인된 최초 설정(hasAlertSetup) 필요 · 발송 중단' : '알림 상태 손상 — 발송 중단(수동 확인)'); return; }
    var files = HAS_ALERT_FILES.map(hasAlertReadReview_), now = Date.now();
    var out = HASAlertRules.evaluate({ now: now, state: parsed.state, files: files });
    if (!out.ok) { hasAlertLog_('평가 실패 ' + out.reason + ' — 발송 중단(수동 확인)'); return; }
    var state = out.state;
    if (!hasAlertSave_(props, state)) { hasAlertLog_('상태 저장 실패 — 발송 중단'); return; }
    if (out.unresolved.length) hasAlertLog_('지난 실행 결과 미기록 ' + out.unresolved.length + '건 = 수신 불명으로 기록(재시도 안 함, 텔레그램에서 직접 확인)');
    var sent = 0, stop = '';
    for (var i = 0; i < out.send.length; i++) {
      var m = out.send[i];
      why = hasAlertGo_(props, token, chat);
      if (why) { stop = why; break; }
      var next = HASAlertRules.begin(state, m, now);
      if (!hasAlertSave_(props, next)) { stop = '발송 전 기록 실패(이번 건 호출 안 함)'; break; }
      state = next;
      why = hasAlertGo_(props, token, chat);   // 지피 CR-ALERT-R3-1: pending 저장 중 바뀐 정지·설정을 외부 호출 직전에 다시 확인
      if (why) {
        var back = HASAlertRules.cancel(state, m, now);
        if (hasAlertSave_(props, back)) { state = back; stop = why + '(호출 안 함, 발송 의도 취소)'; }
        else stop = why + '(호출 안 함, 취소 기록 실패 — 다음 실행 수신 불명 처리)';
        break;
      }
      var r = hasAlertSend_(token, chat, m.text);
      state = r === 'fail' ? HASAlertRules.fail(state, m, now) : HASAlertRules.commit(state, m, now, r);
      if (!hasAlertSave_(props, state)) { stop = '결과 저장 실패(다음 실행에 수신 불명으로 기록)'; break; }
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
    hasAlertLog_(hasAlertSave_(props, JSON.parse(HASAlertRules.initialState())) ? '알림 상태 최초 설정 완료' : '알림 상태 저장 실패');
  } finally { try { lock.releaseLock(); } catch (e) {} }
}
