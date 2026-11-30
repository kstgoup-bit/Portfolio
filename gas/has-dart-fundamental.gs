/* 배포 제안(초안) ONLY — 순태씨 GAS 승인·OpenDART 키 발급 전에는 어디에도 배포·실행하지 않는다. 기존 doGet·history·screen·SEC 코드는 변경하지 않는다.
 * 요청: ?type=dart-fundamental&tickers=267260,071970&callback=cb  (국내 6자리 종목코드, 한 번에 최대 3개)
 * 응답: {ok:true, asOf, items:{'267260':<has/dart-facts-adapter.js toNormalized() 결과 또는 {ok:false,reason}>}} 또는 {error:'...'}
 * 배포 시 함께 붙여넣을 파일: has/dart-facts-adapter.js(파일명 dart-facts-adapter.gs, 전역 HASDartFacts) + 이 파일 + has-history-request.gs(hasHistoryCallback_).
 * 인증키: OpenDART 키는 스크립트 속성 HAS_DART_KEY에만 둔다(코드·채팅·깃허브·응답에 넣지 않는다). 키가 없으면 요청 0건, 응답에도 키·요청 주소를 싣지 않는다.
 * 종목 신원: 종목코드→corp_code는 아래 HAS_DART_CORPS에 순태씨가 DART 공시검색으로 직접 확인해 적은 것만 쓴다(자동 추정·이름 일치 금지).
 *   목록에 없는 종목은 요청 0건 'unknown-ticker'. 아래 값은 전부 자리표시자이며 실제 회사코드가 아니다.
 * 개인정보: 요청에는 종목코드만 받는다. 보유·계좌·금액 정보는 GAS로 보내지 않는다. 주문·매매 없음. 비용: OpenDART는 무료지만 일 한도가 있다
 *   (제3자 문서 기준 약 20,000건 — 공식 확인 필요, 미검증). 종목당 연간 보고서 5건 요청 → 한 번에 최대 15건.
 * 이용률: 스크립트 잠금(요청 끝까지) 1건씩·250ms 간격. 응답 status가 000·013 말고 나오면(키 오류 010/011/012·한도 020 등) 남은 요청을 모두 멈추고
 *   그 사유 코드만 돌려준다(재시도 없음). 응답 본문·요청 주소는 돌려주지 않는다.
 * 미검증: 실제 응답 크기·실행시간·UrlFetch 할당량·공식 규격(has/dart-facts-adapter.js 머리말 참조).
 */
var HAS_DART_KEY_PROP = 'HAS_DART_KEY';
var HAS_DART_MAX_TICKERS = 3;
var HAS_DART_YEARS = 5;
var HAS_DART_MIN_GAP_MS = 250;
var HAS_DART_LOCK_WAIT_MS = 10000;
var HAS_DART_CACHE_SECONDS = 21600;             // 변환 결과(작음)만 캐시. 원본 응답은 캐시하지 않는다(100KB 한도).
var HAS_DART_MAX_RESPONSE_CHARS = 200000;
var HAS_DART_TICKER_RE = /^[0-9]{6}$/;
var HAS_DART_CACHE_SCHEMA = 'has-dart-cache-v1';
// 순태씨가 직접 확인해 채운다. 형식: '종목코드': {corpCode:'8자리', name:'회사명', fiscalYearEnd:'12-31', reviewedOn:'YYYY-MM-DD'}
//   fiscalYearEnd는 DART 공시(사업보고서 표지·기업개황)에서 결산일을 직접 확인해 적는다. 빠지면 요청 0건(12-31 자동 가정 금지). 1단계는 12-31만 지원.
var HAS_DART_CORPS = {
  // '000000': {corpCode: '00000000', name: '예시전자', fiscalYearEnd: '12-31', reviewedOn: '2026-01-01'}   ← 자리표시자(주석)
};

function hasDartParseTickers_(raw) {
  if (typeof raw !== 'string' || raw.length > 64) return null;
  var seen = {}, out = [], parts = raw.split(',');
  for (var i = 0; i < parts.length; i++) {
    var t = parts[i].trim();
    if (!HAS_DART_TICKER_RE.test(t)) return null;
    if (!seen[t]) { seen[t] = 1; out.push(t); }
  }
  return out.length >= 1 && out.length <= HAS_DART_MAX_TICKERS ? out : null;
}

/* P3-R2: 회사 확인값은 캐시 읽기·요청 전에 전부 검사한다. 불량이면 요청 0건·캐시 반환 0건(자동 추정·보정 없음).
 * 이름: 앞뒤 공백 없는 1~120자, 제어문자 없음. 검토일: 실제 존재하는 날짜이고 오늘(UTC) 이후가 아님. 결산일: 1단계는 '12-31'만.
 * → {corp} 또는 {reason:'unknown-ticker'|'identity-review-invalid'|'fiscal-year-end-unreviewed'} */
function hasDartCorpOf_(ticker, todayUtc) {
  if (!HAS_DART_TICKER_RE.test(ticker) || !Object.prototype.hasOwnProperty.call(HAS_DART_CORPS, ticker)) return { reason: 'unknown-ticker' };
  var c = HAS_DART_CORPS[ticker];
  if (!c || typeof c !== 'object' || Array.isArray(c) || typeof c.corpCode !== 'string' || !/^\d{8}$/.test(c.corpCode) ||
      typeof c.name !== 'string' || c.name.length < 1 || c.name.length > 120 || c.name !== c.name.trim() || /[\u0000-\u001f\u007f]/.test(c.name) ||
      !HASDartFacts.isDay(c.reviewedOn) || !HASDartFacts.isDay(todayUtc) || c.reviewedOn > todayUtc) return { reason: 'identity-review-invalid' };
  if (c.fiscalYearEnd !== '12-31') return { reason: 'fiscal-year-end-unreviewed' };
  return { corp: c };
}

/* P3-R3: GAS는 늘 직전 5개 연도(수집 해 기준)를 요청하므로, 캐시 값은 그 5개 해를 '정상 레코드 하나' 또는 '허용된 제외 사유 하나'로
 * 정확히 한 번씩 설명해야 한다. GAS 입력으로는 생길 수 없는 사유(invalid-year·duplicate-year·consolidated-required·bad-status·year-not-ended)는 거부.
 * (직접 어댑터 호출은 1~5년 가변이므로 이 규칙은 GAS 캐시에만 적용.) */
var HAS_DART_CACHE_ISSUE_CODES = ['no-data', 'row-limit-or-shape', 'identity-or-report-mismatch', 'currency-missing', 'filed-date-invalid', 'no-core-metrics'];
function hasDartCacheCoverage_(v, fetchedYear) {
  var need = {}, seen = {}, i, y;
  for (y = fetchedYear - 1; y >= fetchedYear - HAS_DART_YEARS; y--) need[String(y)] = 1;
  for (i = 0; i < v.years.length; i++) {
    y = v.years[i].end.slice(0, 4);
    if (!need[y] || seen[y]) return false;
    seen[y] = 1;
  }
  for (i = 0; i < v.issues.length; i++) {
    var it = v.issues[i];
    if (typeof it.year !== 'string' || !need[it.year] || seen[it.year] || HAS_DART_CACHE_ISSUE_CODES.indexOf(it.code) < 0) return false;
    seen[it.year] = 1;
  }
  for (y in need) if (!seen[y]) return false;
  return true;
}

/* P3: 캐시 봉투 검사. 세 필드 일치만으로 받지 않는다 — 스키마·회사 확인값·수집시각(미래·TTL 초과·다른 해 거부)·연도 범위·정규화 구조 전부.
 * 하나라도 어긋나면 null(→ 재수집). 통과해도 verification:'unverified'는 그대로다.
 * P3-R1: fetchedAt = 그 실행의 '시작 시각'(보수적 기준시각, 실제 수집 완료 시각 아님). 구조 검사는 조회 시각이 아니라 fetchedAt 기준으로 한다
 *   (수집 기준일 뒤 접수일·검토일이 든 봉투 거부). 조회 시각 검사(미래 아님·TTL 안)는 따로 한다. 접수일은 일 단위라 같은 날 선후는 판단하지 않는다.
 *   연도 경계는 초안 정책대로 UTC(KST 아님 — 확정 전). */
function hasDartCacheRead_(raw, t, corp, nowMs, thisYear) {
  var o;
  try { o = JSON.parse(raw); } catch (e) { return null; }
  if (!o || typeof o !== 'object' || Array.isArray(o) || o.schema !== HAS_DART_CACHE_SCHEMA || o.ticker !== t || o.corpCode !== corp.corpCode || o.name !== corp.name || o.fiscalYearEnd !== corp.fiscalYearEnd || o.reviewedOn !== corp.reviewedOn) return null;
  if (typeof o.fetchedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(o.fetchedAt) || !HASDartFacts.isUtcInstant(o.fetchedAt)) return null; // 2월 30일·24:00 등 거부
  var at = Date.parse(o.fetchedAt);
  if (!isFinite(at) || new Date(at).toISOString().replace(/\.000Z$/, 'Z') !== o.fetchedAt) return null;
  if (at > nowMs || nowMs - at > HAS_DART_CACHE_SECONDS * 1000 || new Date(at).getUTCFullYear() !== thisYear) return null;
  if (o.reviewedOn > o.fetchedAt.slice(0, 10)) return null; // 수집 뒤에 검토한 확인값으로 봉투를 만들 수 없다
  var v = o.value;
  if (!HASDartFacts.checkNormalized(v, { ticker: t, corpCode: corp.corpCode, name: corp.name }, o.fetchedAt).ok) return null;
  if (!hasDartCacheCoverage_(v, thisYear)) return null;
  return o;
}

/* 한 건 요청. 실패는 예외 대신 {halt:'코드'} 또는 {skip:'코드'}. 요청 주소·본문은 밖으로 내보내지 않는다. */
function hasDartFetchYear_(key, corpCode, year, state) {
  var gap = state.last + HAS_DART_MIN_GAP_MS - Date.now();
  if (gap > 0) Utilities.sleep(gap);
  state.last = Date.now();
  var url = 'https://opendart.fss.or.kr/api/fnlttSinglAcntAll.json?crtfc_key=' + encodeURIComponent(key) + '&corp_code=' + corpCode + '&bsns_year=' + year + '&reprt_code=11011&fs_div=CFS';
  var res;
  try { res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: false }); } catch (e) { return { halt: 'dart-fetch-failed' }; }
  var code = res.getResponseCode();
  if (code !== 200) return { halt: 'dart-http-' + code };
  var body;
  try { body = JSON.parse(res.getContentText()); } catch (e) { return { halt: 'dart-bad-json' }; }
  var st = body && typeof body.status === 'string' ? body.status : '';
  if (st === '013') return { year: { bsnsYear: String(year), fsDiv: 'CFS', response: { status: '013', list: [] } } };
  if (st !== '000') return { halt: /^\d{3}$/.test(st) ? 'dart-status-' + st : 'dart-status-unknown' };
  return { year: { bsnsYear: String(year), fsDiv: 'CFS', response: { status: '000', message: '', list: Array.isArray(body.list) ? body.list : [] } } };
}

function hasDartCollect_(tickers) {
  var key = PropertiesService.getScriptProperties().getProperty(HAS_DART_KEY_PROP);
  if (typeof key !== 'string' || key.length !== 40 || !/^[0-9a-fA-F]+$/.test(key)) return { error: 'dart-key-missing' };
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(HAS_DART_LOCK_WAIT_MS)) return { error: 'dart-busy' };
  try {
    var cache = CacheService.getScriptCache(), items = {}, state = { last: 0 }, halted = null;
    var nowD = new Date(), nowMs = nowD.getTime(), thisYear = nowD.getUTCFullYear(), now = nowD.toISOString().replace(/\.\d{3}Z$/, 'Z');
    for (var i = 0; i < tickers.length; i++) {
      var t = tickers[i], cr = hasDartCorpOf_(t, now.slice(0, 10)), corp = cr.corp;
      if (!corp) { items[t] = { ok: false, reason: cr.reason }; continue; }
      if (halted) { items[t] = { ok: false, reason: halted }; continue; }
      var ckey = 'HAS_DART_F_' + t + '_' + corp.corpCode, hit = cache.get(ckey);
      if (hit) { var env = hasDartCacheRead_(hit, t, corp, nowMs, thisYear); if (env) { items[t] = hasDartWithMeta_(env.value, env.fetchedAt, true); continue; } }
      var reports = [], stop = null;
      for (var y = thisYear - 1; y >= thisYear - HAS_DART_YEARS; y--) {
        var r = hasDartFetchYear_(key, corp.corpCode, y, state);
        if (r.halt) { stop = r.halt; break; }
        reports.push(r.year);
      }
      if (stop) { halted = stop; items[t] = { ok: false, reason: stop }; continue; }
      var n = HASDartFacts.toNormalized({
        version: 1, mode: 'imported', instrument: { ticker: t, market: 'KR', currency: 'KRW' },
        corp: { corpCode: corp.corpCode, name: corp.name, fiscalYearEnd: '12-31' },
        identityReview: { reviewed: true, ticker: t, corpCode: corp.corpCode, reviewedOn: corp.reviewedOn, fiscalYearEnd: corp.fiscalYearEnd }, reports: reports
      }, now);
      items[t] = n && n.ok === true ? hasDartWithMeta_(n, now, false) : n;
      if (n && n.ok === true) {
        var envOut = { schema: HAS_DART_CACHE_SCHEMA, ticker: t, corpCode: corp.corpCode, name: corp.name, fiscalYearEnd: corp.fiscalYearEnd, reviewedOn: corp.reviewedOn, fetchedAt: now, value: n };
        try { cache.put(ckey, JSON.stringify(envOut), HAS_DART_CACHE_SECONDS); } catch (e) { /* 캐시 실패는 무시 */ }
      }
    }
    return { ok: true, asOf: now.slice(0, 10), items: items };
  } finally { lock.releaseLock(); }
}

/* 응답 항목에 수집시각·캐시 여부를 붙인다(원 객체는 바꾸지 않음). asOf(응답 날짜)와 수집시각이 다를 수 있음을 화면이 구분하게 한다. */
function hasDartWithMeta_(n, fetchedAt, fromCache) {
  var o = {};
  for (var k in n) if (Object.prototype.hasOwnProperty.call(n, k)) o[k] = n[k];
  o.fetchedAt = fetchedAt; o.fromCache = fromCache;
  return o;
}

function hasDartFundamentalResponse_(e, callback) {
  var data;
  try {
    var tickers = hasDartParseTickers_(e && e.parameter && e.parameter.tickers);
    data = tickers ? hasDartCollect_(tickers) : { error: 'bad-request' };
  } catch (err) { data = { error: 'dart-fundamental-failed' }; }
  var json = JSON.stringify(data);
  if (json.length > HAS_DART_MAX_RESPONSE_CHARS) json = JSON.stringify({ error: 'dart-fundamental-too-large' });
  json = json.replace(/[<>&\u2028\u2029]/g, function (c) { return '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4); });
  var cb = hasHistoryCallback_(callback) ? callback : null;
  var out = ContentService.createTextOutput(cb ? cb + '(' + json + ')' : json);
  out.setMimeType(cb ? ContentService.MimeType.JAVASCRIPT : ContentService.MimeType.JSON);
  return out;
}
/* 연결 한 줄(기존 doGet 맨 위, 순태씨 승인 후에만):
 *   if (e.parameter && e.parameter.type === 'dart-fundamental') return hasDartFundamentalResponse_(e, e.parameter.callback);
 */
