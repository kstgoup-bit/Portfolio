// =====================================================================
// HAS 능동 알림 → 텔레그램 (초안 · 배포 안 함 · 순태씨 승인 전 붙여넣기·트리거 금지)
// 순태씨 2026-12-01: '능동형 AI 투자 참모 작업 진행해', 알림 채널 = 텔레그램.
// 규칙은 has/alert-rules.js(HASAlertRules)를 같은 GAS 프로젝트에 파일로 붙여 넣어 그대로 쓴다(앱·시험과 같은 코드).
// 비밀값: 봇 토큰·채팅 ID는 저장소에 두지 않는다. 순태씨가 GAS 편집기 > 프로젝트 설정 > 스크립트 속성에
//   HAS_TG_TOKEN, HAS_TG_CHAT 두 개를 직접 넣는다. 없으면 아무것도 보내지 않고 중단.
// 읽기 전용: 공개 검토 파일(reviews/*.json)만 읽는다. 계좌·금액·보유 기록은 읽지 않는다(비중 알림은 순태씨 별도 승인 뒤 2단계).
// 주문·매매 기능 없음. 보내는 문장은 '검토' 알림이며 투자 자문 아님.
// =====================================================================
var HAS_ALERT_PAGES = 'https://kstgoup-bit.github.io/Portfolio/';   // 확인 필요(미검증): 실제 Pages 주소
var HAS_ALERT_REVIEWS = ['reviews/latest.json', 'reviews/fear-us-latest.json', 'reviews/holdings-latest.json'];

function hasAlertRun() {   // 예약 실행(1시간 간격 예정) — 승인 전 트리거 만들지 않음
  var props = PropertiesService.getScriptProperties(), token = props.getProperty('HAS_TG_TOKEN'), chat = props.getProperty('HAS_TG_CHAT');
  if (!token || !chat) { console.log('has-alert: 토큰·채팅 ID 없음 — 중단'); return; }
  var lock = LockService.getScriptLock(); if (!lock.tryLock(30000)) { console.log('has-alert: 잠금 실패 — 중단'); return; }
  try {
    var reviews = [], feeds = [];
    HAS_ALERT_REVIEWS.forEach(function (p) {
      var j = null;
      try { var r = UrlFetchApp.fetch(HAS_ALERT_PAGES + p + '?t=' + Date.now(), { muteHttpExceptions: true }); if (r.getResponseCode() === 200) j = JSON.parse(r.getContentText()); } catch (e) {}
      if (j) reviews.push(j);
      feeds.push({ name: '검토 파일 ' + p.replace('reviews/', ''), updatedAt: j && Date.parse(j.reviewedAt) || undefined, maxAgeHours: 24 * 8 });
    });
    var sent = {}; try { sent = JSON.parse(props.getProperty('HAS_ALERT_SENT') || '{}'); } catch (e) { sent = {}; }
    var out = HASAlertRules.evaluate({ now: Date.now(), sent: sent, reviews: reviews, feeds: feeds });
    if (!out.ok) { console.log('has-alert: ' + out.reason); return; }
    var okAll = true;
    out.send.forEach(function (m) {
      var res = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', { method: 'post', muteHttpExceptions: true,
        payload: { chat_id: chat, text: m.text, disable_web_page_preview: 'true' } });
      if (res.getResponseCode() !== 200) { okAll = false; delete out.sent[m.id]; console.log('has-alert: 발송 실패 ' + res.getResponseCode()); }
    });
    props.setProperty('HAS_ALERT_SENT', JSON.stringify(out.sent));   // 실패한 건은 기록하지 않아 다음 실행에 다시 시도
    console.log('has-alert: 발송 ' + out.send.length + ' 보류 ' + out.held.length + (okAll ? '' : ' (일부 실패)'));
  } finally { lock.releaseLock(); }
}

function hasAlertTest() {   // 순태씨가 토큰을 넣은 뒤 직접 한 번 실행: 시험 문장 1건만 보냄
  var props = PropertiesService.getScriptProperties(), token = props.getProperty('HAS_TG_TOKEN'), chat = props.getProperty('HAS_TG_CHAT');
  if (!token || !chat) throw new Error('스크립트 속성 HAS_TG_TOKEN, HAS_TG_CHAT 를 먼저 넣어 주세요');
  var r = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', { method: 'post', muteHttpExceptions: true, payload: { chat_id: chat, text: 'HAS 알림 시험 — 이 메시지가 보이면 연결 성공' } });
  console.log('has-alert-test: ' + r.getResponseCode());
}
