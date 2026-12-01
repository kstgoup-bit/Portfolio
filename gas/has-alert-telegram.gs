// =====================================================================
// HAS 능동 알림 → 텔레그램 (초안 · 배포 안 함 · 순태씨 승인 전 붙여넣기·토큰 입력·시험 발송·트리거 금지)
// 순태씨 2026-12-01: '능동형 AI 투자 참모 작업 진행해', 알림 채널 = 텔레그램. 지피 CR-ALERT-1~3 반영판.
// 규칙은 has/alert-rules.js(HASAlertRules)를 같은 GAS 프로젝트에 파일로 붙여 넣어 그대로 쓴다(앱·시험과 같은 코드).
// 보내는 내용: 'HAS 확인 필요' 수준의 자료 상태 안내만. 종목·보유량·비중·금액·계좌·판단·근거 원문은 보내지 않는다. 행동(매수·매도) 문구 없음.
// 비밀값: 봇 토큰·채팅 ID는 저장소에 두지 않는다(승인 뒤 순태씨가 스크립트 속성 HAS_TG_TOKEN, HAS_TG_CHAT 에 직접). 없으면 중단.
//   토큰이 든 주소·예외 문구·응답 원문은 로그에 남기지 않는다(결과 분류 코드만).
// 읽기 전용: 공개 검토 파일(reviews/*-latest.json) 3개만. 계좌·금액·보유 기록·백업은 읽지 않는다. 주문·매매 기능 없음.
// 발송 결과: 확정 성공(HTTP 200 + ok:true + message_id) → 기록 / 확정 실패(429·4xx + ok:false) → 실패 횟수만(같은 상태 3회면 중단)
//   / 수신 불명(예외·5xx·200인데 형식 다름) → 중복 방지 위해 보낸 것으로 기록·자동 재시도 안 함·로그로 수동 확인.
//   텔레그램 발송과 저장은 원자적이지 않아 '정확히 1회'는 보장하지 않는다. 발송 1건마다 바로 저장하고, 저장 실패·실패·불명이면 남은 발송 중단.
// 알림 상태(HAS_ALERT_STATE)가 손상되면 초기화하지 않고 발송 중단(수동 확인 — 대량 재발송 방지).
// 긴급 정지: 스크립트 속성 HAS_ALERT_STOP 에 아무 값이나 넣으면 즉시 아무것도 하지 않는다.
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

function hasAlertSave_(props, state) {
  try { props.setProperty('HAS_ALERT_STATE', JSON.stringify(state)); return true; } catch (e) { return false; }
}

function hasAlertRun() {   // 예약 실행(1시간 간격 예정) — 승인 전 트리거 만들지 않음
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('HAS_ALERT_STOP')) { hasAlertLog_('긴급 정지 중'); return; }
  var token = props.getProperty('HAS_TG_TOKEN'), chat = props.getProperty('HAS_TG_CHAT');
  if (!token || !chat) { hasAlertLog_('토큰·채팅 ID 없음 — 중단'); return; }
  var lock = LockService.getScriptLock(), got = false;
  try { got = lock.tryLock(30000); } catch (e) { got = false; }
  if (!got) { hasAlertLog_('잠금 실패 — 중단'); return; }
  try {
    var parsed = HASAlertRules.parseState(props.getProperty('HAS_ALERT_STATE'));
    if (!parsed.ok) { hasAlertLog_('알림 상태 손상 — 발송 중단(수동 확인)'); return; }
    var files = HAS_ALERT_FILES.map(hasAlertReadReview_), now = Date.now();
    var out = HASAlertRules.evaluate({ now: now, state: parsed.state, files: files });
    if (!out.ok) { hasAlertLog_('평가 실패 ' + out.reason); return; }
    var state = out.state;
    if (!hasAlertSave_(props, state)) { hasAlertLog_('상태 저장 실패 — 발송 중단'); return; }
    var sent = 0, stop = '';
    for (var i = 0; i < out.send.length; i++) {
      var m = out.send[i], r = hasAlertSend_(token, chat, m.text);
      state = r === 'fail' ? HASAlertRules.fail(state, m, now) : HASAlertRules.commit(state, m, now, r);
      if (!hasAlertSave_(props, state)) { stop = '저장 실패(방금 건 중복 가능)'; break; }
      if (r === 'ok') { sent++; continue; }
      stop = r === 'fail' ? '확정 실패' : '수신 불명(텔레그램에서 직접 확인)'; break;
    }
    hasAlertLog_('발송 ' + sent + '/' + out.send.length + ' 보류 ' + out.held.length + ' 중단 ' + out.blocked.length + (stop ? ' · 멈춤: ' + stop : ''));
  } finally { try { lock.releaseLock(); } catch (e) {} }
}
