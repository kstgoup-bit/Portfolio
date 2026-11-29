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
//  · P2-R4~R5(기존 형식만 사용, 새 저널·메타데이터·스키마 없음):
//    기존 latest는 관리 행 구조(2행부터 연속·시장별 순위 1..n·최대10·값 계약) 또는 '후보 없음' 단독 행이어야 하고,
//    관리 행이면 같은 세대 history 전체와 정확히 같아야 한다(사람 수정·legacy·근거 없는 행 → 바꾸지 않고 중단, 별도 승인 대상).
//    history 세대 묶음을 시각으로 정렬해, latest보다 앞선 세대(history만 기록된 미확정 세대)가 있으면
//    [R4 당시: 같은 원본 재실행만 latest 복구 — R6에서 폐기, 지금은 자동 복구 없이 중단] 다른 세대(과거·미래 모두)도 중단한다. 근거 묶음에 수식·한 세대 여러 시각·
//    구조 불일치가 있으면 완료로 보지 않는다. 세대·시각을 읽을 수 없는 history 행이 있으면 순서 판단 불가로 중단(과거 행은 고치지 않음).
//    latest 관리 영역에 셀 메모·병합이 있으면 중단. 글꼴·색 등 다른 사용자 서식은 검사하지 않음(setValues는 바꾸지 않음).
//  · P2-R6: history만 앞선 미확정 세대는 같은 세대·같은 시각·같은 내용이어도 자동 복구하지 않는다.
//    기존 형식에는 당초 시도 원본(전체 행 수·내용)과 독립 결속되는 근거가 없어, 부분 기록과 '원래 짧은 원본'을 구별할 수 없다.
//    → 'fear-sheet-recovery-required'로 아무것도 바꾸지 않고 중단(사람 확인·수동 복구 대상). 내용이 다르면 'history-incomplete'.
//    이미 latest·history 둘 다 확정된 같은 세대 재실행(unchanged)과는 구별한다. 정상 첫 기록·이후 정상 세대는 그대로 진행.
//  · P2-R7: 관리 행은 A열(기록시각)이 한 묶음 안에서 같아야 하고, latest와 같은 세대 history의 A열도 정확히 같아야 인정.
//    재시도 입력의 새 기록시각은 내용 대조(A열 제외)와 분리. C열(세대)은 문자열만(숫자 123 ≠ 문자열 '123' — 숫자면 중단).
//    날짜 정규화는 B열(Date → 실제 순간)과 J열(Date → 시트 시간대의 yyyy-MM-dd)만. 설정은 값이 없는 기존 탭도 바꾸기 전에 메모·병합·수식을 검사.
//  · P2-R8: history 추가가 실제로 필요할 때만, 첫 서식 변경·쓰기 전에 정확한 추가 대상(마지막 값 행 아래 rows.length×12)의
//    값·수식·셀 메모·겹치는 병합을 읽어 검사한다. 하나라도 있거나 읽기 실패면 아무것도 바꾸지 않고 중단(대상 밖은 검사·변경 안 함).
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
var HAS_FEAR_SHEET_NONE = '후보 없음(자료가 오래됐거나 부족)';
var HAS_FEAR_SHEET_GEN_RE = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/;
var HAS_FEAR_SHEET_AT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
var HAS_FEAR_SHEET_TICK_RE = { KR: /^[0-9][0-9A-Z]{5}$/, US: /^[A-Z][A-Z0-9]*(?:[.\-][A-Z0-9]+)*$/ };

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
      else if (sh) hasFearSheetCheckArea_(sh, name);   // 값이 없는 탭도 첫 변경 전에 관리 영역(메모·병합·수식) 검사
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
  if (name === 'latest' && sh.getLastRow() > HAS_FEAR_SHEET_LATEST_ROWS) throw Error('fear-sheet-outside-managed-area:latest');
  hasFearSheetCheckArea_(sh, name);
}
// 관리 영역(latest A1:L21, history 머리글 A1:L1)의 수식 검사, latest·빈 탭은 셀 메모·병합도 검사(사람이 남긴 것으로 보고 중단).
function hasFearSheetCheckArea_(sh, name) {
  var w = HAS_FEAR_SHEET_W, n = name === 'latest' ? HAS_FEAR_SHEET_LATEST_ROWS : 1, rg = sh.getRange(1, 1, n, w);
  var any = function (m) { return m.some(function (r) { return r.some(function (x) { return x !== ''; }); }); };
  if (any(rg.getFormulas())) throw Error('fear-sheet-formula-in-managed-area:' + name);
  if (name === 'latest' || sh.getLastRow() === 0) {
    if (any(rg.getNotes())) throw Error('fear-sheet-note-in-managed-area:' + name);
    if (rg.getMergedRanges().length) throw Error('fear-sheet-merge-in-managed-area:' + name);
  }
}

// R8: history 추가 대상(r0행부터 n행×12열)이 완전히 비었는지 읽기만으로 확인. 값·수식·셀 메모·겹치는 병합이 있거나 읽기 실패면 중단.
function hasFearSheetCheckAppendTarget_(sh, r0, n) {
  var any = function (m) { return m.some(function (r) { return r.some(function (x) { return x !== '' && x != null; }); }); };
  var v, f, notes, merged;
  try {
    var rg = sh.getRange(r0, 1, n, HAS_FEAR_SHEET_W);
    v = rg.getValues(); f = rg.getFormulas(); notes = rg.getNotes(); merged = rg.getMergedRanges();
  } catch (e) { throw Error('fear-sheet-history-target-unreadable:row' + r0 + ' (바꾸지 않음 — 확인 필요)'); }
  var what = any(v) ? 'value' : any(f) ? 'formula' : any(notes) ? 'note' : merged && merged.length ? 'merge' : '';
  if (what) throw Error('fear-sheet-history-target-not-empty:' + what + ':row' + r0 + ' (추가할 칸에 사람이 남긴 것이 있어 바꾸지 않음 — 확인 필요)');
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
  return typeof v === 'string' && HAS_FEAR_SHEET_AT_RE.test(v) ? Date.parse(v) : NaN;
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
// 관리 행 구조 검사(읽기 전용). 'rows'(정상 순위 행) | 'none'(후보 없음 단독 행) | null(관리 데이터로 입증 못 함).
// 허용 타입: A 'yyyy-MM-dd HH:mm' 문자열(묶음 안 모두 같음), B ISO Z 문자열 또는 Date, C 문자열(숫자 불가), E 정수 순위, G 유한 숫자,
// H 양수, J 'yyyy-MM-dd' 문자열 또는 Date. 그 외 문자열.
function hasFearSheetShape_(rows) {
  var a = rows[0][0], g = rows[0][2], t = hasFearSheetInstant_(rows[0][1]);
  if (typeof a !== 'string' || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(a)) return null;
  if (typeof g !== 'string' || !HAS_FEAR_SHEET_GEN_RE.test(g) || !isFinite(t)) return null;
  if (rows.some(function (r) { return r[2] !== g || hasFearSheetInstant_(r[1]) !== t || r[0] !== a; })) return null;
  if (rows[0][11] === HAS_FEAR_SHEET_NONE) return rows.length === 1 && rows[0].slice(3, 11).every(function (v) { return v === ''; }) ? 'none' : null;
  var n = { KR: 0, US: 0 }, phase = 'KR';
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i], m = r[3];
    if (m !== 'KR' && m !== 'US') return null;
    if (m === 'KR' && phase === 'US') return null;   // 국내 뒤 미국 순서만
    phase = m; n[m]++;
    if (r[4] !== n[m] || n[m] > HAS_FEAR_SHEET_LIMIT) return null;
    if (typeof r[5] !== 'string' || !HAS_FEAR_SHEET_TICK_RE[m].test(r[5])) return null;
    if (typeof r[6] !== 'number' || !isFinite(r[6]) || typeof r[7] !== 'number' || !isFinite(r[7]) || r[7] <= 0) return null;
    if (r[8] !== HAS_FEAR_SHEET_CURRENCY[m] || HAS_FEAR_SHEET_SOURCES.indexOf(r[10]) < 0 || r[11] !== '판단 보류') return null;
    if (!hasFearSheetIsDate_(r[9]) && !(typeof r[9] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r[9]))) return null;
  }
  return 'rows';
}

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
  var gen = hasFearSheetText_(pub.generation, HAS_FEAR_SHEET_GEN_RE, 'generation');
  var genAt = hasFearSheetText_(pub.generatedAt, HAS_FEAR_SHEET_AT_RE, 'generatedAt');
  var nt = Date.parse(genAt);
  if (!isFinite(nt)) throw Error('fear-sheet-unsafe-value:generatedAt');
  var ranked = HASUniverseScreen.rank(pub, now).filter(function (r) { return r.scope === 'core'; });
  var stamp = Utilities.formatDate(new Date(now), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
  var rows = [];
  ['KR', 'US'].forEach(function (m) {
    ranked.filter(function (r) { return r.market === m; }).slice(0, HAS_FEAR_SHEET_LIMIT).forEach(function (r, i) {
      var tick = hasFearSheetText_(r.ticker, HAS_FEAR_SHEET_TICK_RE[m], 'ticker');
      if (r.currency !== HAS_FEAR_SHEET_CURRENCY[m]) throw Error('fear-sheet-unsafe-value:currency');
      if (HAS_FEAR_SHEET_SOURCES.indexOf(r.source) < 0) throw Error('fear-sheet-unsafe-value:source');
      if (r.opinion !== '판단 보류') throw Error('fear-sheet-unsafe-value:opinion');
      rows.push([stamp, genAt, gen, m, i + 1, tick,
        Math.round(hasFearSheetNum_(r.drawdownPct, 'drawdownPct') * 100) / 100, hasFearSheetNum_(r.price, 'price', true),
        r.currency, hasFearSheetText_(r.asOf, /^\d{4}-\d{2}-\d{2}$/, 'asOf'), r.source, r.opinion]);
    });
  });
  var body = rows.length ? rows : [[stamp, genAt, gen, '', '', '', '', '', '', '', '', HAS_FEAR_SHEET_NONE]];
  var want = body.map(function (r) { return hasFearSheetKey_(r, tz); });

  // 2) 기존 latest 구조(읽기만): 2행부터 빈 행 없이 이어진 관리 행(정상 순위·시장별 최대10·값 계약) 또는 '후보 없음' 단독 행
  var lr = latest.getLastRow(), cur = [], gap = false;
  if (lr > 1) latest.getRange(2, 1, lr - 1, w).getValues().forEach(function (r) {
    if (hasFearSheetBlank_(r)) { gap = true; return; }
    if (gap) throw Error('fear-sheet-latest-unrecognized (빈 행 뒤 값 — 바꾸지 않음, 확인 필요)');
    cur.push(r);
  });
  var kind = cur.length ? hasFearSheetShape_(cur) : 'empty';
  if (!kind) throw Error('fear-sheet-latest-unrecognized (바꾸지 않음 — 확인 필요)');
  var cg = cur.length ? cur[0][2] : null, ct = cur.length ? hasFearSheetInstant_(cur[0][1]) : -Infinity;

  // 3) history 세대별 묶음(읽기만). 세대·시각을 알 수 없는 행이 있으면 순서를 판단할 수 없어 중단(과거 행은 고치지 않음)
  var last = hist.getLastRow(), groups = Object.create(null);
  if (last > 1) {
    var hr = hist.getRange(2, 1, last - 1, w), hv = hr.getValues(), hf = hr.getFormulas();
    hv.forEach(function (r, i) {
      if (hasFearSheetBlank_(r)) return;
      var t = hasFearSheetInstant_(r[1]);
      if (typeof r[2] !== 'string' || r[2] === '' || !isFinite(t)) throw Error('fear-sheet-history-unrecognized:row' + (i + 2) + ' (바꾸지 않음 — 확인 필요)');
      var g = r[2], G = groups[g] || (groups[g] = { gen: g, rows: [], times: Object.create(null), nTimes: 0, max: -Infinity, formula: false });
      G.rows.push(r);
      if (!G.times[t]) { G.times[t] = true; G.nTimes++; }
      if (t > G.max) G.max = t;
      if (hf[i].some(function (x) { return x !== ''; })) G.formula = true;
    });
  }
  function groupKeys(G) {   // 복구·대조 근거로 쓸 묶음: 수식 없음·한 시각·관리 행 구조일 때만 키, 아니면 null
    if (G.formula) throw Error('fear-sheet-formula-in-history:' + G.gen + ' (바꾸지 않음 — 확인 필요)');
    if (G.nTimes !== 1 || hasFearSheetShape_(G.rows) !== 'rows') return null;
    return G.rows.map(function (r) { return hasFearSheetKey_(r, tz); }).join('\n');
  }
  var curKeys = cur.map(function (r) { return hasFearSheetKey_(r, tz); }).join('\n');
  var stamps = function (rs) { return rs.map(function (r) { return r[0]; }).join('\n'); };

  // 4) latest가 history로 뒷받침되는지: 관리 행이면 같은 세대 history 전체와 정확히 같아야 함(사람 수정·legacy·근거 없는 행 → 중단)
  if (kind === 'rows') {
    var CG = groups[cg], ck = CG ? groupKeys(CG) : null;
    // A열 기록시각도 history 원래 기록과 정확히 같아야 함(같은 실행에서 함께 기록되므로 정상 경로는 항상 같음)
    if (!CG || ck === null || CG.max !== ct || ck !== curKeys || stamps(CG.rows) !== stamps(cur))
      throw Error('fear-sheet-latest-not-backed:' + cg + ' (history와 다름 — 사람 수정·legacy일 수 있어 바꾸지 않음, 확인 필요)');
  } else if (kind === 'none' && groups[cg]) {
    throw Error('fear-sheet-latest-not-backed:' + cg + ' (후보 없음인데 history에 같은 세대 — 확인 필요)');
  }

  // 5) history만 앞선 미확정 세대(history 기록 뒤 latest 실패·응답 유실): 자동 복구하지 않고 중단(R6). 다른 세대도 중단.
  var top = null, tie = false;
  Object.keys(groups).forEach(function (g) {
    var G = groups[g];
    if (!top || G.max > top.max) { top = G; tie = false; } else if (G.max === top.max) tie = true;
  });
  if (top && tie) throw Error('fear-sheet-conflict:history-same-time-other-generation');
  var pending = top && top.gen !== cg && top.max >= ct ? top : null;
  if (pending && pending.max === ct) throw Error('fear-sheet-conflict:history-same-time-other-generation');
  var histWant = rows.map(function (r) { return hasFearSheetKey_(r, tz); }).join('\n');
  var latestSame = false, histDone = false;
  if (pending) {
    if (pending.gen !== gen)
      throw Error('fear-sheet-pending-generation:' + pending.gen + ' (history에만 있고 latest 미확정 — 다른 세대는 쓰지 않음, 확인 필요)');
    if (pending.nTimes !== 1 || pending.max !== nt) throw Error('fear-sheet-conflict:same-generation-other-time');
    if (groupKeys(pending) !== histWant) throw Error('fear-sheet-history-incomplete:' + gen + ' (바꾸지 않음 — 복구 필요)');
    // 내용이 같아도 당초 시도 원본이 이 행들뿐이었는지 입증할 근거가 기존 형식에 없음(부분 기록 = 짧은 원본과 구별 불가) → 자동 복구 안 함
    throw Error('fear-sheet-recovery-required:' + gen + ' (history에만 있고 latest 미확정 — 원본 완전성 입증 불가, 바꾸지 않음, 사람 확인 필요)');
  } else {
    // 6) latest 세대 순서(실제 순간 비교, 세대 ID 사전순 비교 없음)
    if (cur.length) {
      if (cg === gen && ct !== nt) throw Error('fear-sheet-conflict:same-generation-other-time');
      if (cg !== gen && ct === nt) throw Error('fear-sheet-conflict:same-time-other-generation');
      if (nt < ct) {
        Logger.log('이전 세대(' + genAt + ')가 다시 전달돼 보류 — 최신본(' + new Date(ct).toISOString() + ') 유지, 아무것도 쓰지 않음');
        return { status: 'held', reason: 'older-generation' };
      }
      if (cg === gen) {
        if (curKeys !== want.join('\n')) throw Error('fear-sheet-conflict:same-generation-other-content');
        latestSame = true;
      }
    }
    // 7) history 같은 세대 완전성(행 수·시장·티커·순위·원본 모두 일치해야 완료), 같은 시각 다른 세대는 충돌
    Object.keys(groups).forEach(function (g) {
      if (g !== gen && groups[g].times[nt]) throw Error('fear-sheet-conflict:history-same-time-other-generation');
    });
    var MG = groups[gen];
    if (MG) {
      if (MG.nTimes !== 1 || MG.max !== nt) throw Error('fear-sheet-conflict:same-generation-other-time');
      if (groupKeys(MG) !== histWant) throw Error('fear-sheet-history-incomplete:' + gen + ' (바꾸지 않음 — 복구 필요)');
      histDone = true;
    }
  }

  // 4) 쓰기: history → flush → latest → flush
  var appended = false;
  if (!histDone && rows.length) hasFearSheetCheckAppendTarget_(hist, last + 1, rows.length);   // R8: 바꾸기 전 추가 대상 검사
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
