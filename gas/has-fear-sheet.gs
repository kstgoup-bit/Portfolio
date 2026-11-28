// =====================================================================
// HAS 추가분: 곡소리 Top10 → 구글 시트 (매일 아침 클로 검토용).
// 기존 has-universe-screen.gs가 만든 공개 요약(PUBLIC)을 읽어 국내·미국 각각 Top10을 시트에 적는다.
// 읽기 전용: 곡소리 계산·doGet·KIS 코드는 바꾸지 않는다. 웹앱 응답도 추가하지 않는다(시트에만 씀).
// 시트에는 공개 목록(core) 종목만 쓴다. 보유·계좌·금액 정보는 쓰지 않는다. 키·토큰 없음.
//
// CR-FIN-P2(원본 보호) — 설정과 쓰기를 나눈다.
//  · 설정(hasFearSheetSetup, 사람이 직접 한 번): 저장된 시트 ID가 없을 때만 새 시트를 만든다.
//    ID가 있는데 열지 못하면(권한·일시 장애) 중단한다 — 새 시트를 만들거나 ID를 덮어쓰지 않는다.
//    빠진 탭만 추가하고, 빈 탭에만 머리글을 쓴다. 기본 탭(시트1/Sheet1)은 지우지 않는다.
//    기존 행의 값·서식은 바꾸지 않는다(국내 티커 앞 0 일괄 재기록 없음).
//  · 쓰기(hasFearSheetWrite, 예약 실행): 시트·탭·트리거를 만들거나 지우지 않는다.
//    잠금을 읽기부터 쓰기 끝까지 쥔다. history는 같은 세대가 어느 행에든 있으면 추가하지 않는다.
//    latest는 지우지 않고 한 번의 setValues로 교체한다 — 실패하면 직전 최신본이 남는다.
//    머리글이 다르거나 예상 밖 열이 있으면 쓰지 않고 중단한다.
// 시험: hasFearSheetWrite 실행 → 로그에 결과 요약. 앞 0 빠진 과거 국내 티커는 hasFearSheetPadKrReport로
// 개수만 확인(읽기 전용) — 고칠지 여부는 사람이 정한다.
// 시트 탭: 'latest'(매번 교체), 'history'(같은 계산 세대는 한 번만 추가).
// =====================================================================
var HAS_FEAR_SHEET_PROP = 'HAS_FEAR_SHEET_ID';
var HAS_FEAR_SHEET_LIMIT = 10;
var HAS_FEAR_SHEET_HEADER = ['기록시각(KST)', '계산시각(UTC)', '세대', '시장', '순위', '티커', '하락률%', '가격', '통화', '가격기준일', '자료출처', '판단'];
var HAS_FEAR_SHEET_TABS = ['latest', 'history'];

function hasFearSheetSetup() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty(HAS_FEAR_SHEET_PROP), ss;
  if (id) ss = hasFearSheetOpen_(id);
  else {
    ss = SpreadsheetApp.create('HAS 곡소리 Top10 (자동 기록)');
    props.setProperty(HAS_FEAR_SHEET_PROP, ss.getId());
  }
  HAS_FEAR_SHEET_TABS.forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sh.getLastRow() === 0) sh.getRange(1, 1, 1, HAS_FEAR_SHEET_HEADER.length).setValues([HAS_FEAR_SHEET_HEADER]);
    hasFearSheetCheckHeader_(sh, name);
  });
  // 같은 함수 트리거가 이미 있으면 지우고 하나만 둔다(설정에서만, 사람이 실행할 때).
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'hasFearSheetWrite') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('hasFearSheetWrite').timeBased().everyDays(1).atHour(6).nearMinute(30)
    .inTimezone('Asia/Seoul').create();
  Logger.log('시트 주소: ' + ss.getUrl());
  Logger.log('매일 06시대(한국시간) 자동 기록을 등록했어요. 첫 기록은 hasFearSheetWrite를 따로 실행하세요.');
  return ss;
}

// 저장된 ID의 시트를 연다. 실패하면 중단(새로 만들지 않음, ID 유지).
function hasFearSheetOpen_(id) {
  var ss = null;
  try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; }
  if (!ss) throw Error('fear-sheet-open-failed');
  return ss;
}

function hasFearSheetCheckHeader_(sh, name) {
  var w = HAS_FEAR_SHEET_HEADER.length;
  if (sh.getLastRow() < 1) throw Error('fear-sheet-not-setup:' + name);
  if (sh.getLastColumn() > w) throw Error('fear-sheet-unexpected-columns:' + name);
  var row = sh.getRange(1, 1, 1, w).getValues()[0];
  for (var i = 0; i < w; i++) if (String(row[i]) !== HAS_FEAR_SHEET_HEADER[i]) throw Error('fear-sheet-header-mismatch:' + name);
}

// 읽기 전용: 숫자로 저장돼 앞 0이 빠진 과거 국내 티커(6800 → 006800 이어야 함) 개수만 센다. 값은 바꾸지 않는다.
function hasFearSheetPadKrReport() {
  var id = PropertiesService.getScriptProperties().getProperty(HAS_FEAR_SHEET_PROP);
  if (!id) throw Error('fear-sheet-not-setup');
  var ss = hasFearSheetOpen_(id), out = {};
  HAS_FEAR_SHEET_TABS.forEach(function (name) {
    var sh = ss.getSheetByName(name), n = sh ? sh.getLastRow() - 1 : 0, bad = 0;
    if (n > 0) sh.getRange(2, 4, n, 3).getValues().forEach(function (r) {
      if (r[0] === 'KR' && /^\d{1,5}$/.test(String(r[2]))) bad++;
    });
    out[name] = bad;
  });
  Logger.log('앞 0 빠진 국내 티커(읽기 전용 확인): latest ' + out.latest + '행 · history ' + out.history + '행');
  return out;
}

function hasFearSheetWrite() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) { Logger.log('곡소리 계산이 실행 중이라 이번엔 건너뜀'); return { status: 'busy' }; }
  try { return hasFearSheetWriteLocked_(Date.now()); } finally { lock.releaseLock(); }
}

function hasFearSheetWriteLocked_(now) {
  var id = PropertiesService.getScriptProperties().getProperty(HAS_FEAR_SHEET_PROP);
  if (!id) throw Error('fear-sheet-not-setup');
  var ss = hasFearSheetOpen_(id), latest = ss.getSheetByName('latest'), hist = ss.getSheetByName('history');
  if (!latest || !hist) throw Error('fear-sheet-not-setup');
  hasFearSheetCheckHeader_(latest, 'latest');
  hasFearSheetCheckHeader_(hist, 'history');
  var pub = hasScreenRead_('PUBLIC');
  if (!pub) { Logger.log('아직 공개된 곡소리 계산이 없음(screen-not-published)'); return { status: 'not-published' }; }
  HASUniverseScreen.validateSummary(pub, now);
  var w = HAS_FEAR_SHEET_HEADER.length;
  var ranked = HASUniverseScreen.rank(pub, now).filter(function (r) { return r.scope === 'core'; });
  var stamp = Utilities.formatDate(new Date(now), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
  var rows = [];
  ['KR', 'US'].forEach(function (m) {
    ranked.filter(function (r) { return r.market === m; }).slice(0, HAS_FEAR_SHEET_LIMIT).forEach(function (r, i) {
      rows.push([stamp, pub.generatedAt, pub.generation, m, i + 1, String(r.ticker),
        Math.round(r.drawdownPct * 100) / 100, r.price, r.currency || '', r.asOf || '', r.source || '', r.opinion || '']);
    });
  });
  // history 먼저: 같은 세대가 어느 행에든 있으면 추가하지 않는다(과거 세대 재실행 중복 방지).
  var last = hist.getLastRow(), dup = false;
  if (last > 1) dup = hist.getRange(2, 3, last - 1, 1).getValues().some(function (r) { return String(r[0]) === pub.generation; });
  if (rows.length && !dup) {
    hist.getRange(last + 1, 6, rows.length, 1).setNumberFormat('@');   // 새 행의 티커만 글자 형식(국내 앞 0 보존)
    hist.getRange(last + 1, 1, rows.length, w).setValues(rows);
  }
  // latest: 지우지 않고 한 번에 교체. 남는 이전 행은 빈칸으로 덮는다. 실패하면 직전 최신본이 그대로 남는다.
  var body = rows.length ? rows : [[stamp, pub.generatedAt, pub.generation, '', '', '', '', '', '', '', '', '후보 없음(자료가 오래됐거나 부족)']];
  var block = [HAS_FEAR_SHEET_HEADER.slice()].concat(body), oldRows = latest.getLastRow();
  while (block.length < oldRows) block.push(HAS_FEAR_SHEET_HEADER.map(function () { return ''; }));
  latest.getRange(2, 6, block.length - 1, 1).setNumberFormat('@');
  latest.getRange(1, 1, block.length, w).setValues(block);
  var ageH = Math.round((now - Date.parse(pub.generatedAt)) / 36e5);
  var kr = rows.filter(function (x) { return x[3] === 'KR'; }).length, us = rows.filter(function (x) { return x[3] === 'US'; }).length;
  Logger.log('계산 시각 ' + pub.generatedAt + '(' + ageH + '시간 전), 국내 ' + kr + '개 · 미국 ' + us + '개 기록' +
    (dup ? ' (history는 같은 세대라 추가 안 함)' : ''));
  return { status: 'written', kr: kr, us: us, historyAppended: !!(rows.length && !dup) };
}
