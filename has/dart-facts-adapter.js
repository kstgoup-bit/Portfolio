/* DART(OpenDART) 연간 재무 → fundamental-filter normalize() 모양 변환. 순수 계산 모듈(네트워크·저장소·키 없음).
 * 입력은 호출자가 가져다 준 '단일회사 전체 재무제표(fnlttSinglAcntAll)' 응답 모양 JSON뿐이다. 이 모듈은 아무것도 호출하지 않는다.
 * 규격 근거(검증 수준): 공식 안내 페이지(opendart.fss.or.kr/guide)는 2026-11-26 이 환경에서 열지 못했다(robots 읽기 실패).
 *   확인한 것은 제3자 문서 2건(k-skill k-dart.md, AlgoLab 블로그 2026-09-24)이 서로 일치하는 항목뿐이다 → 아래 규격은 '미검증 추정'이며
 *   순태씨 또는 지피가 공식 문서로 대조하기 전까지 운영 연결 금지. 대조할 항목: reprt_code 11011(사업보고서), fs_div CFS/OFS,
 *   list[] 필드(rcept_no·reprt_code·bsns_year·corp_code·sj_div·account_id·account_nm·account_detail·thstrm_amount·currency),
 *   status '000'(정상)·'013'(자료 없음), 금액이 문자열(쉼표 포함)·"-"·""로 올 수 있음, account_id가 표준 XBRL ID 또는 "-".
 * 원칙(SEC 어댑터와 동일): 실패하면 값을 추측하지 않고 그 해를 빼거나 전체를 거부한다(fail closed). 계정은 account_id로만 고르고
 *   이름(account_nm) 일치로 고르지 않는다. 같은 항목에 서로 다른 금액이 둘 이상이면 충돌로 보고 값을 비운다.
 * 한계(1단계): 부채(debt)·이자비용은 DART 표준 ID가 불명확해 비운다(null) → 해당 판정은 '제외'로 남는다. 분기·TTM 없음.
 * 투자 자문 아님. 합성(synthetic) 입력은 가상 자료이며 DART 근거가 아니다. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.HASDartFacts = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var VERSION = 'has-fundamental-v1'; // fundamental-filter VERSION과 같아야 validNormalized 통과(시험이 대조)
  var MAX_YEARS = 5, MAX_ROWS = 4000;
  // field → [허용 sj_div, 허용 account_id 목록]. account_detail이 '-'(또는 빈 값)인 행만 쓴다(세부 항목·부문 행 제외).
  var SPECS = {
    revenue: [['IS', 'CIS'], ['ifrs-full_Revenue']],
    operatingIncome: [['IS', 'CIS'], ['dart_OperatingIncomeLoss']],
    netIncome: [['IS', 'CIS'], ['ifrs-full_ProfitLoss']],
    ocf: [['CF'], ['ifrs-full_CashFlowsFromUsedInOperatingActivities']],
    capex: [['CF'], ['ifrs-full_PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities']],
    equity: [['BS'], ['ifrs-full_Equity']],
    cash: [['BS'], ['ifrs-full_CashAndCashEquivalents']]
  };
  var NOTICE = '미검증 변환 초안: 공식 규격 대조 전. DART 응답을 호출자가 제공했다는 사실만 있고 원문 일치는 확인되지 않았다. 부채·이자비용은 비어 있다.';
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function plain(o) { return o !== null && typeof o === 'object' && !Array.isArray(o); }
  function day(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s; }
  // P3-R1: 시각은 UTC 'YYYY-MM-DDTHH:MM:SS(.sss)Z'만, 날짜·시각 모두 엄격(2월 30일·24:00·60초 정규화 금지). toNormalized·checkNormalized 공통 계약.
  function instant(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?Z$/.test(s) && day(s.slice(0, 10)); }
  function amount(x) {
    if (typeof x !== 'string') return undefined;                        // 숫자 자료형·undefined는 DART 모양이 아님 → 거부
    var t = x.trim();
    if (t === '' || t === '-') return null;                              // 값 없음
    if (!/^-?(\d{1,3}(,\d{3})+|\d+)$/.test(t)) return undefined;        // 괄호·소수·단위 글자 등은 해석하지 않음
    var n = Number(t.replace(/,/g, ''));
    return Number.isSafeInteger(n) ? n : undefined;
  }
  function synthMark(x) { return typeof x === 'string' && /synthetic|invented|not a real issuer|\((?:합성|가상)\)/i.test(x); }
  function markedSynthetic(x, depth) {
    if (depth > 8 || x === null || typeof x !== 'object') return false;
    return Object.keys(x).some(function (k) {
      var v = x[k];
      return (k === 'synthetic' && v === true) || (typeof v === 'string' && synthMark(v)) || (v !== null && typeof v === 'object' && markedSynthetic(v, depth + 1));
    });
  }
  function fail(reason, issues) { return { ok: false, reason: reason, issues: issues || [], notice: NOTICE }; }
  function filedOf(rcept) { // rcept_no는 14자리, 앞 8자리가 접수일(제3자 문서 설명 — 공식 대조 필요). 날짜가 아니면 거부.
    if (typeof rcept !== 'string' || !/^\d{14}$/.test(rcept)) return null;
    var d = rcept.slice(0, 4) + '-' + rcept.slice(4, 6) + '-' + rcept.slice(6, 8);
    return day(d) ? d : null;
  }
  function pickField(rows, field) { // → {val, conflict, ids}
    var spec = SPECS[field], seen = [], ids = {};
    rows.forEach(function (r) {
      if (spec[0].indexOf(r.sj_div) < 0 || spec[1].indexOf(r.account_id) < 0) return;
      if (!(r.account_detail === undefined || r.account_detail === '-' || r.account_detail === '')) return;
      var a = amount(r.thstrm_amount);
      if (a === undefined) { seen.push({ bad: true }); return; }
      seen.push({ val: a, id: r.account_id });
    });
    if (!seen.length) return { val: null, conflict: false };
    if (seen.some(function (s) { return s.bad; })) return { val: null, conflict: true, candidates: [] };
    var vals = seen.map(function (s) { return s.val; });
    var nn = vals.filter(function (v) { return v !== null; });
    if (!nn.length) return { val: null, conflict: false };
    // P3-R3: 후보는 '서로 다른 값'을 처음 나온 순서로 최대 4개(5번째 이후 다른 값은 생략 — 잘림). 빈 후보 = 해석 못 한 원시 금액이 있었음.
    var uniq = nn.filter(function (v, i) { return nn.indexOf(v) === i; });
    if (uniq.length > 1) return { val: null, conflict: true, candidates: uniq.slice(0, 4) };
    seen.forEach(function (s) { if (s.id) ids[s.id] = 1; });
    return { val: nn[0], conflict: false, ids: Object.keys(ids) };
  }
  /* input = {version:1, mode:'synthetic'|'imported',
   *   instrument:{ticker:'005930', market:'KR', currency:'KRW'},
   *   corp:{corpCode:'8자리', name:'...', fiscalYearEnd:'12-31'},
   *   identityReview:{reviewed:true, ticker, corpCode, reviewedOn:'YYYY-MM-DD', fiscalYearEnd:'12-31'},   // 종목코드↔corp_code·결산일 사람 확인(추정 금지)
   *   reports:[{bsnsYear:'2025', fsDiv:'CFS', response:{status:'000', list:[...]}}, ...]}  */
  function toNormalized(input, nowISO) {
    var issues = [];
    function issue(code, year) { issues.push({ code: code, year: year || null }); }
    if (!plain(input) || input.version !== 1 || ['synthetic', 'imported'].indexOf(input.mode) < 0) return fail('invalid-envelope');
    if (!instant(nowISO)) return fail('invalid-now');
    var today = nowISO.slice(0, 10);
    if (input.mode === 'imported' && markedSynthetic(input, 0)) return fail('synthetic-origin-mismatch');
    var inst = input.instrument, corp = input.corp, rev = input.identityReview;
    if (!plain(inst) || typeof inst.ticker !== 'string' || !/^[0-9A-Z]{6}$/.test(inst.ticker) || inst.market !== 'KR' || inst.currency !== 'KRW') return fail('invalid-instrument');
    if (!plain(corp) || typeof corp.corpCode !== 'string' || !/^\d{8}$/.test(corp.corpCode) || typeof corp.name !== 'string' || !corp.name.trim() || corp.name.length > 120) return fail('invalid-corp');
    // 12월 결산이 아닌 회사는 1단계에서 지원하지 않는다(결산일을 응답에서 읽을 수 없음).
    if (corp.fiscalYearEnd !== '12-31') return fail('fiscal-year-end-unsupported');
    if (!plain(rev) || rev.reviewed !== true || rev.ticker !== inst.ticker || rev.corpCode !== corp.corpCode || !day(rev.reviewedOn) || rev.reviewedOn > today) return fail('identity-review-required');
    // P3: 결산일은 응답에서 읽을 수 없으므로 사람이 확인한 값과 결속돼야 한다(호출자가 12-31을 고정해 넣는 것으로는 부족).
    if (rev.fiscalYearEnd !== corp.fiscalYearEnd) return fail('fiscal-year-end-unreviewed');
    if (!Array.isArray(input.reports) || input.reports.length < 1 || input.reports.length > MAX_YEARS) return fail('report-count');
    var byYear = {}, dupYears = {};
    input.reports.forEach(function (rp) { if (plain(rp) && typeof rp.bsnsYear === 'string') { if (own(byYear, rp.bsnsYear)) dupYears[rp.bsnsYear] = 1; byYear[rp.bsnsYear] = rp; } });
    var years = [];
    input.reports.forEach(function (rp) {
      var y = plain(rp) && typeof rp.bsnsYear === 'string' ? rp.bsnsYear : null;
      if (!y || !/^20\d{2}$/.test(y)) { issue('invalid-year', y); return; }
      if (own(dupYears, y)) { issue('duplicate-year', y); return; }
      if (rp.fsDiv !== 'CFS') { issue('consolidated-required', y); return; }   // 개별(OFS)은 연결과 섞이지 않게 1단계에서 받지 않음
      var resp = rp.response;
      if (!plain(resp) || resp.status !== '000' || !Array.isArray(resp.list)) { issue(plain(resp) && resp.status === '013' ? 'no-data' : 'bad-status', y); return; }
      if (resp.list.length < 1 || resp.list.length > MAX_ROWS || !resp.list.every(plain)) { issue('row-limit-or-shape', y); return; }
      var end = y + '-12-31';
      if (end >= today) { issue('year-not-ended', y); return; }
      var rows = resp.list, filed = null, accn = null, ok = true, noCur = false;
      rows.forEach(function (r) {
        if (r.corp_code !== corp.corpCode || r.bsns_year !== y || r.reprt_code !== '11011') ok = false;
        if (r.currency === undefined || r.currency === null || r.currency === '') noCur = true; else if (r.currency !== 'KRW') ok = false; // P3: 통화 누락을 KRW로 간주하지 않음
        var f = filedOf(r.rcept_no);
        if (f === null) ok = false;
        else if (accn === null) { accn = r.rcept_no; filed = f; }
        else if (r.rcept_no !== accn) ok = false; // P3: 한 보고서 안 접수번호(14자리 전체)가 하나라도 다르면 거부(같은 날짜 다른 번호 포함)
      });
      if (!ok || filed === null) { issue('identity-or-report-mismatch', y); return; }
      if (noCur) { issue('currency-missing', y); return; }
      if (filed < end || filed > today) { issue('filed-date-invalid', y); return; }
      var rec = { end: end, filed: filed, revenue: null, operatingIncome: null, netIncome: null, ocf: null, capex: null, interest: null, equity: null, cash: null, debt: null, sources: {}, conflicts: [] };
      Object.keys(SPECS).forEach(function (k) {
        var p = pickField(rows, k);
        if (p.conflict) { rec.conflicts.push({ field: k, candidates: (p.candidates || []).map(function (v) { return { tag: SPECS[k][1][0], val: v, filed: filed, accn: accn }; }) }); return; }
        if (p.val === null) return;
        var v = p.val;
        if (k === 'capex') v = Math.abs(v); // 부호 표기가 보고서마다 다를 수 있어 '지출 크기'로 통일(공식 확인 필요). 원 단위 정수.
        rec[k] = v;
        rec.sources[k] = { tag: p.ids[0], filed: filed, accn: accn, agree: p.ids.slice(1) }; // 모든 행이 같은 접수번호일 때만 여기 도달
      });
      if (rec.revenue === null && rec.netIncome === null) { issue('no-core-metrics', y); return; }
      years.push(rec);
    });
    years.sort(function (a, b) { return a.end < b.end ? 1 : -1; });
    if (!years.length) return fail('no-usable-year', issues);
    return {
      ok: true, version: VERSION, financial: false, cik: null, name: (input.mode === 'synthetic' ? 'SYNTHETIC ' : '') + corp.name.trim(), ticker: inst.ticker,
      years: years.slice(0, MAX_YEARS), source: 'DART', corpCode: corp.corpCode, synthetic: input.mode === 'synthetic', verification: 'unverified',
      issues: issues, notice: NOTICE
    };
  }
  /* P3: 캐시 등에서 되읽은 결과가 이 모듈의 imported 출력 모양 그대로인지 검사(내용이 DART 원문과 같다는 보증은 아님 — 구조 검사일 뿐).
   * expect = {ticker, corpCode, name}. 통과해도 verification은 'unverified' 그대로다.
   * P3-R1: asOfISO는 '그 결과를 만든 시점'(캐시면 수집 기준시각 fetchedAt)이어야 한다. 조회 시각을 넘기면 수집 뒤 공시가 섞인 위조를 못 거른다.
   *   날짜 비교는 일 단위(접수일에 시각 없음)라 같은 날의 선후는 판단하지 않는다. */
  var TOP_KEYS = ['ok', 'version', 'financial', 'cik', 'name', 'ticker', 'years', 'source', 'corpCode', 'synthetic', 'verification', 'issues', 'notice'];
  var YEAR_KEYS = ['end', 'filed', 'revenue', 'operatingIncome', 'netIncome', 'ocf', 'capex', 'interest', 'equity', 'cash', 'debt', 'sources', 'conflicts'];
  var ISSUE_CODES = ['invalid-year', 'duplicate-year', 'consolidated-required', 'no-data', 'bad-status', 'row-limit-or-shape', 'year-not-ended', 'identity-or-report-mismatch', 'currency-missing', 'filed-date-invalid', 'no-core-metrics'];
  function sameKeys(o, keys) { var k = Object.keys(o); return k.length === keys.length && keys.every(function (x) { return own(o, x); }); }
  function checkNormalized(n, expect, asOfISO) {
    function no(r) { return { ok: false, reason: r }; }
    if (!plain(expect) || typeof expect.ticker !== 'string' || typeof expect.corpCode !== 'string' || typeof expect.name !== 'string') return no('invalid-expect');
    if (!instant(asOfISO)) return no('invalid-now');
    var today = asOfISO.slice(0, 10);
    if (!plain(n) || !sameKeys(n, TOP_KEYS)) return no('shape');
    if (n.ok !== true || n.version !== VERSION || n.financial !== false || n.cik !== null || n.source !== 'DART' || n.synthetic !== false || n.verification !== 'unverified' || n.notice !== NOTICE) return no('envelope');
    if (n.ticker !== expect.ticker || n.corpCode !== expect.corpCode || n.name !== expect.name.trim() || markedSynthetic(n, 0)) return no('identity');
    if (!Array.isArray(n.issues) || n.issues.length > MAX_YEARS || !n.issues.every(function (i) { return plain(i) && sameKeys(i, ['code', 'year']) && ISSUE_CODES.indexOf(i.code) >= 0 && (i.year === null || (typeof i.year === 'string' && i.year.length <= 8)); })) return no('issues');
    if (!Array.isArray(n.years) || n.years.length < 1 || n.years.length > MAX_YEARS) return no('years');
    var prev = null, bad = null, recYears = {};
    n.years.forEach(function (r) { if (plain(r) && typeof r.end === 'string') recYears[r.end.slice(0, 4)] = 1; });
    // P3-R3: 정상 레코드가 있는 해에 제외 사유가 붙을 수 없다(toNormalized는 해마다 레코드 또는 사유 중 하나만 만든다).
    if (n.issues.some(function (i) { return i.year !== null && own(recYears, i.year); })) return no('issues');
    n.years.forEach(function (r) {
      if (bad) return;
      if (!plain(r) || !sameKeys(r, YEAR_KEYS) || typeof r.end !== 'string' || !/^20\d{2}-12-31$/.test(r.end) || r.end >= today || (prev !== null && r.end >= prev)) { bad = 'year-shape'; return; }
      prev = r.end;
      if (!day(r.filed) || r.filed < r.end || r.filed > today) { bad = 'filed'; return; }
      if (r.interest !== null || r.debt !== null) { bad = 'unsupported-field'; return; }
      var ks = Object.keys(SPECS), accn = null;
      if (!ks.every(function (k) { return r[k] === null || Number.isSafeInteger(r[k]); }) || (r.capex !== null && r.capex < 0)) { bad = 'value'; return; }
      if (r.revenue === null && r.netIncome === null) { bad = 'no-core-metrics'; return; }
      if (!plain(r.sources) || !Array.isArray(r.conflicts)) { bad = 'sources'; return; }
      var srcOk = Object.keys(r.sources).every(function (k) { return own(SPECS, k); }) && ks.every(function (k) {
        var s = r.sources[k];
        if (r[k] === null) return !own(r.sources, k);
        if (!plain(s) || !sameKeys(s, ['tag', 'filed', 'accn', 'agree']) || SPECS[k][1].indexOf(s.tag) < 0 || s.filed !== r.filed || filedOf(s.accn) !== r.filed) return false;
        if (accn === null) accn = s.accn; else if (s.accn !== accn) return false;
        return Array.isArray(s.agree) && s.agree.every(function (t) { return SPECS[k][1].indexOf(t) >= 0 && t !== s.tag; });
      });
      if (!srcOk) { bad = 'sources'; return; }
      var seenF = {};
      if (!r.conflicts.every(function (c) {
        // P3-R3: 후보는 0개(해석 못 한 금액) 또는 서로 다른 값 2~4개만 생성된다. 1개·같은 값 반복·5개 이상은 만들어질 수 없다.
        if (!plain(c) || !sameKeys(c, ['field', 'candidates']) || !own(SPECS, c.field) || own(seenF, c.field) || r[c.field] !== null || !Array.isArray(c.candidates) || c.candidates.length === 1 || c.candidates.length > 4) return false;
        seenF[c.field] = 1;
        var vals = [];
        return c.candidates.every(function (x) {
          if (!(plain(x) && sameKeys(x, ['tag', 'val', 'filed', 'accn']) && x.tag === SPECS[c.field][1][0] && Number.isSafeInteger(x.val) && x.filed === r.filed && filedOf(x.accn) === r.filed)) return false;
          if (accn === null) accn = x.accn; else if (x.accn !== accn) return false;
          if (vals.indexOf(x.val) >= 0) return false;
          vals.push(x.val); return true;
        });
      })) bad = 'conflicts';
    });
    return bad ? no(bad) : { ok: true };
  }
  return Object.freeze({ VERSION: VERSION, toNormalized: toNormalized, checkNormalized: checkNormalized, isUtcInstant: instant, isDay: day });
});
