// =====================================================================
// HAS 추가분: 곡소리 Top10 → 구글 시트 (매일 아침 클로 검토용).
// 기존 has-universe-screen.gs가 만든 공개 요약(PUBLIC)을 읽어 국내·미국 각각 Top10을 시트에 적는다.
// 읽기 전용: 곡소리 계산·doGet·KIS 코드는 바꾸지 않는다. 웹앱 응답도 추가하지 않는다(시트에만 씀).
// 시트에는 공개 목록(core) 종목만 쓴다. 보유·계좌·금액 정보는 쓰지 않는다. 키·토큰 없음.
//
// CR-FIN-P2(원본 보호) + P2-R1~R3
//  · 설정(hasFearSheetSetup, 사람이 직접): 쓰기와 같은 스크립트 잠금. 바꾸기 전에 트리거·탭·머리글·관리 영역을 먼저 검사.
//    저장된 ID가 없을 때만 새 시트를 만든다. ID가 있는데 열지 못하면 중단(새 시트·ID 교체 없음).
//    빠진 탭만 추가, 빈 탭에만 머리글. 기본 탭은 지우지 않는다. latest 관리 영역(A2:L21) 글자 열의 서식은 설정에서만 맞춘다.
//    트리거: 정상 1개면 그대로 둔다(삭제·재생성 없음). 없으면 1개 만든다. 2개 이상·종류 이상이면 아무것도 바꾸지 않고 중단.
//  · 쓰기(hasFearSheetWrite, 예약 실행): 시트·탭·트리거·속성을 만들거나 바꾸지 않는다.
//    모든 검사(머리글·수식·관리 영역·서식·문자열 계약·세대 순서·history 완전성)를 끝낸 뒤에만 쓴다.
//    latest는 A1:L21 고정 영역만 한 번의 setValues로 교체하고, latest 서식은 바꾸지 않는다.
//    세대 순서: generatedAt 실제 순간으로 비교 — 이전 세대 재전달은 보류, 같은 시각 다른 세대·같은 세대 다른 시각/내용은 충돌로 중단.
//    history: 같은 세대 행이 있으면 행 수·시장·티커·순위·원본이 모두 같을 때만 완료로 본다. 불완전·충돌이면 바꾸지 않고 중단(복구 필요).
//    history 기록 → flush → latest 기록 → flush → 잠금 해제. flush 실패는 '기록 확정 여부 미확인'으로 실패 처리.
//  · 한계: 스크립트 잠금은 이 스크립트 실행끼리만 막는다. 사람이 시트를 직접 편집하는 것은 잠금 범위 밖이다.
//    실제 setValues의 원자성(실패 시 일부만 써질 수 있는지)은 확인하지 않았다 — 실패 후에는 시트를 확인해야 한다.
// 시험: hasFearSheetWrite 실행 → 로그에 결과 요약. 앞 0 빠진 과거 국내 티커는 hasFearSheetPadKrReport로 개수만 확인(읽기 전용).
// =====================================================================
var HAS_FEAR_SHEET_PROP = 'HAS_FEAR_SHEET_ID';
var HAS_FEAR_SHEET_LIMIT = 10;
var HAS_FEAR_SHEET_HEADER = ['기록시각(KST)', '계산시각(UTC)', '세대', '시장', '순위', '티커', '하락률%', '가격', '통화', '가격기준일', '자료출처', '판단'];
var HAS_FEAR_SHEET_TABS = ['latest', 'history'];
var HAS_FEAR_SHEET_W = 12;
var HAS_FEAR_SHEET_LATEST_ROWS = 1 + 2 * HAS_FEAR_SHEET_LIMIT;   // latest 관리 영역 A1:L21
var HAS_FEAR_SHEET_TEXT_GROUPS = [[1, 4], [6, 1], [9, 4]];        // 글자 형식 열: A~D, F, I~L (E 순위·G 하락률·H 가격은 숫자)
var HAS_FEAR_SHEET_SOURCES = ['yahoo-chart-v8-via-gas'];          // 허용 자료출처(그 외는 쓰기 전 보류)
var HAS_FEAR_SHEET_CURRENCY = { KR: 'KRW', US: 'USD' };

function hasFearSheetRelease_(lock) { try { lock.releaseLock(); } catch (e) { Logger.log('잠금 해제 실패(실행 종료 시 자동 해제): ' + e); } }

function hasFearSheetSetup() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) { Logger.log('다른 기록·설정이 실행 중이라 설정을 건너뜀'); return { status: 'busy' }; }
  try { return hasFearSheetSetupLocked_(); } finally { hasFearSheetRelease_(lock); }
}

function hasFearSheetSetupLocked_() {
  // 1) 바꾸기 전 사전 검사(트리거·기존 탭)
  var trig = ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === 'hasFearSheetWrite'; });
  if (trig.length > 1) throw Error('fear-sheet-trigger-duplicates:' + trig.length + ' (자동으로 지우지 않음 — 사람이 정리)');
  if (trig.length === 1 && trig[0].getEventType() !== ScriptApp.EventType.CLOCK) throw Error('fear-sheet-trigger-unexpected');
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty(HAS_FEAR_SHEET_PROP), ss;
  if (id) {
    ss = hasFearSheetOpen_(id);
    HAS_FEAR_SHEET_TABS.forEach(function (name) {
      var sh = ss.getSheetByName(name);
      if (sh && sh.getLastRow() > 0) hasFearSheetCheckTab_(sh, name);
    });
  } else {
    ss = SpreadsheetApp.create('HAS 곡소리 Top10 (자동 기록)');
    try { props.setProperty(HAS_FEAR_SHEET_PROP, ss.getId()); }
    catch (e) { throw Error('fear-sheet-id-save-failed: 새 시트는 만들어졌지만 ID 저장 실패 — ' + ss.getUrl()); }
  }
  // 2) 변경: 빠진 탭 추가 → 빈 탭 머리글 → latest 관리 영역 글자 서식
  HAS_FEAR_SHEET_TABS.forEach(function (name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sh.getLastRow() === 0) sh.getRange(1, 1, 1, HAS_FEAR_SHEET_W).setValues([HAS_FEAR_SHEET_HEADER]);
    hasFearSheetCheckTab_(sh, name);
  });
  var latest = ss.getSheetByName('latest');
  if (!hasFearSheetLatestFormatOk_(latest)) hasFearSheetTextFormat_(latest, 2, HAS_FEAR_SHEET_LATEST_ROWS - 1);
  hasFearSheetFlush_('setup');
  // 3) 트리거: 정상 1개면 유지, 없을 때만 생성(삭제 없음 — 생성 실패 시 기존 상태 그대로)
  if (!trig.length) {
    ScriptApp.newTrigger('hasFearSheetWrite').timeBased().everyDays(1).atHour(6).nearMinute(30)
      .inTimezone('Asia/Seoul').create();
    Logger.log('매일 06시대(한국시간) 자동 기록을 등록했어요.');
  } else Logger.log('기존 자동 기록 트리거 1개를 그대로 둠');
  Logger.log('시트 주소: ' + ss.getUrl() + ' — 첫 기록은 hasFearSheetWrite를 따로 실행하세요.');
  return { status: 'ready', triggerCreated: !trig.length };
}

// 저장된 ID의 시트를 연다. 실패하면 중단(새로 만들지 않음, ID 유지).
function hasFearSheetOpen_(id) {
  var ss = null;
  try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; }
  if (!ss) throw Error('fear-sheet-open-failed');
  return ss;
}

// 머리글(값·수식)·열 범위 검사. latest는 관리 영역(A1:L21) 밖 자료·영역 안 수식도 검사.
function hasFearSheetCheckTab_(sh, name) {
  var w = HAS_FEAR_SHEET_W;
  if (sh.getLastRow() < 1) throw Error('fear-sheet-not-setup:' + name);
  if (sh.getLastColumn() > w) throw Error('fear-sheet-unexpected-columns:' + name);
  var row = sh.getRange(1, 1, 1, w).getValues()[0];
  for (var i = 0; i < w; i++) if (String(row[i]) !== HAS_FEAR_SHEET_HEADER[i]) throw Error('fear-sheet-header-mismatch:' + name);
  var rowsToCheck = name === 'latest' ? HAS_FEAR_SHEET_LATEST_ROWS : 1;
  if (name === 'latest' && sh.getLastRow() > HAS_FEAR_SHEET_LATEST_ROWS) throw Error('fear-sheet-outside-managed-area:latest');
  var f = sh.getRange(1, 1, rowsToCheck, w).getFormulas();
  if (f.some(function (r) { return r.some(function (x) { return x !== ''; }); })) throw Error('fear-sheet-formula-in-managed-area:' + name);
}

function hasFearSheetLatestFormatOk_(latest) {
  var f = latest.getRange(2, 1, HAS_FEAR_SHEET_LATEST_ROWS - 1, HAS_FEAR_SHEET_W).getNumberFormats();
  return f.every(function (r) {
    return HAS_FEAR_SHEET_TEXT_GROUPS.every(function (g) { for (var c = g[0]; c < g[0] + g[1]; c++) if (r[c - 1] !== '@') return false; return true; });
  });
}

function hasFearSheetTextFormat_(sh, r0, n) {
  HAS_FEAR_SHEET_TEXT_GROUPS.forEach(function (g) { sh.getRange(r0, g[0], n, g[1]).setNumberFormat('@'); });
}

function hasFearSheetFlush_(what) {
  try { SpreadsheetApp.flush(); }
  catch (e) { throw Error('fear-sheet-flush-failed:' + what + ' (기록 확정 여부 미확인 — 시트 확인 필요)'); }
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

// --- 값 계약(수식으로 해석될 수 있는 문자열은 쓰기 전 보류) ---
function hasFearSheetText_(v, re, field) {
  if (typeof v !== 'string' || !re.test(v) || /^[=+\-@]/.test(v)) throw Error('fear-sheet-unsafe-value:' + field);
  return v;
}
function hasFearSheetNum_(v, field, positive) {
  if (typeof v !== 'number' || !isFinite(v) || (positive && v <= 0)) throw Error('fear-sheet-unsafe-value:' + field);
  return v;
}
function hasFearSheetIsDate_(v) { return Object.prototype.toString.call(v) === '[object Date]'; }
function hasFearSheetInstant_(v) {
  if (hasFearSheetIsDate_(v)) return v.getTime();
  return typeof v === 'string' && v ? Date.parse(v) : NaN;
}
// 비교용 정규화(기록시각 A열 제외). 시트가 날짜로 바꾼 셀(Date)은 실제 순간/날짜로 맞춘다.
function hasFearSheetKey_(r, tz) {
  return r.slice(1).map(function (v, j) {
    var col = j + 2;
    if (col === 2) { var t = hasFearSheetInstant_(v); return isFinite(t) ? new Date(t).toISOString() : 'bad:' + String(v); }
    if (col === 10 && hasFearSheetIsDate_(v)) return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
    return String(v);
  }).join('\u0001');
}
function hasFearSheetBlank_(r) { return r.every(function (v) { return v === '' || v == null; }); }

function hasFearSheetWrite() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) { Logger.log('다른 기록·계산이 실행 중이라 이번엔 건너뜀'); return { status: 'busy' }; }
  try { return hasFearSheetWriteLocked_(Date.now()); } finally { hasFearSheetRelease_(lock); }
}

function hasFearSheetWriteLocked_(now) {
  var w = HAS_FEAR_SHEET_W, N = HAS_FEAR_SHEET_LATEST_ROWS;
  // 1) 읽기·검사만(변경 없음)
  var id = PropertiesService.getScriptProperties().getProperty(HAS_FEAR_SHEET_PROP);
  if (!id) throw Error('fear-sheet-not-setup');
  var ss = hasFearSheetOpen_(id), latest = ss.getSheetByName('latest'), hist = ss.getSheetByName('history');
  if (!latest || !hist) throw Error('fear-sheet-not-setup');
  hasFearSheetCheckTab_(latest, 'latest');
  hasFearSheetCheckTab_(hist, 'history');
  if (!hasFearSheetLatestFormatOk_(latest)) throw Error('fear-sheet-latest-format-not-managed (설정을 다시 실행해야 함)');
  var tz = ss.getSpreadsheetTimeZone();
  var pub = hasScreenRead_('PUBLIC');
  if (!pub) { Logger.log('아직 공개된 곡소리 계산이 없음(screen-not-published)'); return { status: 'not-published' }; }
  HASUniverseScreen.validateSummary(pub, now);
  var gen = hasFearSheetText_(pub.generation, /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/, 'generation');
  var genAt = hasFearSheetText_(pub.generatedAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/, 'generatedAt');
  var nt = Date.parse(genAt);
  if (!isFinite(nt)) throw Error('fear-sheet-unsafe-value:generatedAt');
  var ranked = HASUniverseScreen.rank(pub, now).filter(function (r) { return r.scope === 'core'; });
  var stamp = Utilities.formatDate(new Date(now), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
  var rows = [];
  ['KR', 'US'].forEach(function (m) {
    ranked.filter(function (r) { return r.market === m; }).slice(0, HAS_FEAR_SHEET_LIMIT).forEach(function (r, i) {
      var tick = hasFearSheetText_(r.ticker, m === 'KR' ? /^[0-9][0-9A-Z]{5}$/ : /^[A-Z][A-Z0-9]*(?:[.\-][A-Z0-9]+)*$/, 'ticker');
      if (r.currency !== HAS_FEAR_SHEET_CURRENCY[m]) throw Error('fear-sheet-unsafe-value:currency');
      if (HAS_FEAR_SHEET_SOURCES.indexOf(r.source) < 0) throw Error('fear-sheet-unsafe-value:source');
      if (r.opinion !== '판단 보류') throw Error('fear-sheet-unsafe-value:opinion');
      rows.push([stamp, genAt, gen, m, i + 1, tick,
        Math.round(hasFearSheetNum_(r.drawdownPct, 'drawdownPct') * 100) / 100, hasFearSheetNum_(r.price, 'price', true),
        r.currency, hasFearSheetText_(r.asOf, /^\d{4}-\d{2}-\d{2}$/, 'asOf'), r.source, r.opinion]);
    });
  });
  var body = rows.length ? rows : [[stamp, genAt, gen, '', '', '', '', '', '', '', '', '후보 없음(자료가 오래됐거나 부족)']];
  var want = body.map(function (r) { return hasFearSheetKey_(r, tz); });

  // 2) latest 세대 순서(실제 순간 비교, 세대 ID 사전순 비교 없음)
  var latestSame = false, lr = latest.getLastRow();
  var cur = lr > 1 ? latest.getRange(2, 1, lr - 1, w).getValues().filter(function (r) { return !hasFearSheetBlank_(r); }) : [];
  if (cur.length) {
    var cg = String(cur[0][2]), ct = hasFearSheetInstant_(cur[0][1]);
    if (!cg || !isFinite(ct) || cur.some(function (r) { return String(r[2]) !== cg || hasFearSheetInstant_(r[1]) !== ct; }))
      throw Error('fear-sheet-latest-unrecognized (바꾸지 않음 — 확인 필요)');
    if (cg === gen && ct !== nt) throw Error('fear-sheet-conflict:same-generation-other-time');
    if (cg !== gen && ct === nt) throw Error('fear-sheet-conflict:same-time-other-generation');
    if (nt < ct) {
      Logger.log('이전 세대(' + genAt + ')가 다시 전달돼 보류 — 최신본(' + new Date(ct).toISOString() + ') 유지, 아무것도 쓰지 않음');
      return { status: 'held', reason: 'older-generation' };
    }
    if (cg === gen) {
      var have = cur.map(function (r) { return hasFearSheetKey_(r, tz); });
      if (have.join('\n') !== want.join('\n')) throw Error('fear-sheet-conflict:same-generation-other-content');
      latestSame = true;
    }
  }

  // 3) history 세대 완전성(행 수·시장·티커·순위·원본 모두 일치해야 완료)
  var last = hist.getLastRow(), mine = [];
  if (last > 1) hist.getRange(2, 1, last - 1, w).getValues().forEach(function (r) {
    if (String(r[2]) === gen) mine.push(hasFearSheetKey_(r, tz));
    else if (r[2] !== '' && hasFearSheetInstant_(r[1]) === nt) throw Error('fear-sheet-conflict:history-same-time-other-generation');
  });
  var histWant = rows.map(function (r) { return hasFearSheetKey_(r, tz); });
  var histDone = false;
  if (mine.length) {
    if (mine.join('\n') !== histWant.join('\n')) throw Error('fear-sheet-history-incomplete:' + gen + ' (바꾸지 않음 — 복구 필요)');
    histDone = true;
  }

  // 4) 쓰기: history → flush → latest → flush
  var appended = false;
  if (!histDone && rows.length) {
    hasFearSheetTextFormat_(hist, last + 1, rows.length);   // 마지막 행 아래 새 칸의 서식만(기존 행 서식·값 변경 없음)
    hist.getRange(last + 1, 1, rows.length, w).setValues(rows);
    hasFearSheetFlush_('history');
    appended = true;
  }
  if (!latestSame) {
    var block = [HAS_FEAR_SHEET_HEADER.slice()].concat(body);
    while (block.length < N) block.push(HAS_FEAR_SHEET_HEADER.map(function () { return ''; }));
    latest.getRange(1, 1, N, w).setValues(block);
    hasFearSheetFlush_('latest');
  }
  var ageH = Math.round((now - nt) / 36e5);
  var kr = rows.filter(function (x) { return x[3] === 'KR'; }).length, us = rows.filter(function (x) { return x[3] === 'US'; }).length;
  Logger.log('계산 시각 ' + genAt + '(' + ageH + '시간 전), 국내 ' + kr + '개 · 미국 ' + us + '개' +
    (latestSame ? ' (latest 같은 세대·같은 내용이라 그대로)' : ' latest 교체') +
    (appended ? ', history 추가' : ' (history는 같은 세대 완료라 추가 안 함)'));
  return { status: latestSame && !appended ? 'unchanged' : 'written', kr: kr, us: us, historyAppended: appended, latestReplaced: !latestSame };
}
