/* HAS: AI 검토 카드(클로가 조사해 reviews/latest.json으로 올린 의견)를 곡소리 화면에 보여준다.
 * 같은 사이트의 정적 JSON만 읽는다(GAS·키·저장소 사용 없음). 가격·신호·투자기록을 바꾸지 않는다.
 * 의견은 투자 자문이 아니며 최종 결정은 순태씨가 한다. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.HASReviewCards = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var VERDICT = {
    'buy-review': ['🟢 매수 검토', '#1b5e20'], 'add-review': ['🟢 추가 매수 검토', '#1b5e20'], 'hold-long': ['🔵 장기보유', '#0d47a1'],
    'wait': ['🟡 관망·보류', '#8a4b00'], 'trim-review': ['🟠 비중 축소 검토', '#a33a00'], 'sell-review': ['🔴 매도 검토', '#8b2020']
  };
  // 지피 사후 검토 CR-4·순태씨 D4 승인(2026-11-25): 재무(DART/SEC)·시세 검증과 지피 합의가 연결되기 전에는
  // 매수 쪽 판단을 녹색 '매수 검토'로 보이지 않고 '클로 단독 의견 · 판단 보류'로 표시한다. JSON·과거 기록은 그대로.
  var HELD = { 'buy-review': ['🧠 매수 후보 · 판단 보류(재무·시세 검증 전)', '#333'], 'add-review': ['🧠 추가 매수 후보 · 판단 보류(재무·시세 검증 전)', '#333'] };
  var HELD_NOTE = '⚠ 매수 후보 카드는 클로가 조사한 의견입니다. 앱이 재무(DART·SEC)·시세 검증을 아직 못 해 매수 판단은 보류합니다. 지피 합의 여부는 카드마다 따로 표시합니다. 이유·반론은 참고용으로만 보세요.';
  function shown(k) { return HELD[k] || VERDICT[k]; }
  // CR-A1: 판단 보류 중 차트 관문은 단계 이름만 중립으로 보인다('정찰병 10%·30% 더 가능' 같은 행동 안내·행동 색 없음). 산식·캐시는 그대로.
  var GATE_NEUTRAL = { falling: '하락 추세', basing: '바닥 다지기', stage2: '20일선 회복', stage3: '60일선 회복·저점 상승', unknown: '차트 자료 부족' };
  function gateShown(gr) { return { label: (GATE_NEUTRAL[gr && gr.stage] || GATE_NEUTRAL.unknown) + ' · 타이밍 참고(판단 보류)', color: '#333' }; }
  // 합의 상태(지피 CR-5, 순태씨 D5 승인 2026-11-25). 카드의 consensus 기록이 이 카드의 종목·판단·검토일·지피 검토 파일과
  // 모두 맞을 때만 '지피 합의'. 기록이 없거나 어긋나면 '클로 단독'(일괄 승격 없음). 합의여도 재무·시세 검증 전 매수 쪽 판단 보류(D4)는 유지.
  var CONSENSUS_DAYS = 7;
  var CONS = {
    agreed: ['🤝 지피 합의', '#0d47a1'], solo: ['🧑 클로 단독 의견', '#333'], disagree: ['⚖ 의견 불일치로 보류', '#8b2020'],
    'no-response': ['⌛ 지피 응답 없음 · 보류', '#8a4b00'], expired: ['⏰ 합의 기한(7일) 지남 · 다시 확인 필요', '#8a4b00'], mismatch: ['🧑 클로 단독 (합의 기록이 이 판단과 맞지 않음)', '#333']
  };
  function kstDay(iso) { var t = Date.parse(iso); if (!Number.isFinite(t)) return ''; return new Date(t + 9 * 3600000).toISOString().slice(0, 10); }
  function consensusOf(c, d, now) {
    var x = c && c.consensus; if (!x) return 'solo';
    if (!x || typeof x !== 'object' || ['agreed', 'disagree', 'no-response'].indexOf(x.status) < 0) return 'mismatch';
    var m = typeof x.review === 'string' && /^GPT-REVIEW-ai-review-(\d{4})(\d{2})(\d{2})-\d{4}\.md$/.exec(x.review), day = kstDay(d.reviewedAt);
    if (!m || x.date !== m[1] + '-' + m[2] + '-' + m[3] || x.date !== day || x.ticker !== c.ticker || x.market !== c.market || x.verdict !== c.verdict) return 'mismatch';
    if (x.status !== 'agreed') return x.status;
    var age = ((now == null ? Date.now() : now) - Date.parse(x.date + 'T00:00:00+09:00')) / 86400000;
    return age >= 0 && age <= CONSENSUS_DAYS ? 'agreed' : 'expired';
  }
  // 지피 1130 CR-B3: 상세·요약·보유 띠에 같은 표시 정책. 합의(agreed)된 비매수 판단만 '현재 합의' 판단으로 세고,
  // 단독·불일치·무응답·만료·기록 불일치는 그 상태로만 센다(행동 집계 제외). 매수 쪽은 합의여도 판단 보류(D4, 건수 없음).
  // 합의 표시도 카드 JSON에 적힌 검토 파일 이름 기준일 뿐 앱이 파일 원문을 확인한 것은 아니다(발행 단계 검사: tests/review-cards-policy.test.cjs).
  var STATUS_ORDER = ['solo', 'mismatch', 'expired', 'no-response', 'disagree'];
  function policyOf(c, d, now) { var cs = consensusOf(c, d, now); return { cs: cs, held: !!HELD[c.verdict], action: cs === 'agreed' && !HELD[c.verdict] }; }
  function tally(d, now) {
    var agreed = {}, st = {}, held = 0;
    d.cards.forEach(function (c) { var p = policyOf(c, d, now); if (p.held) held++; else if (p.action) agreed[c.verdict] = (agreed[c.verdict] || 0) + 1; else st[p.cs] = (st[p.cs] || 0) + 1; });
    return { agreed: agreed, status: st, held: held };
  }
  function plainLabel(x) { return x.replace(/^\S+ /, ''); }
  function tallyParts(t, plain) {
    var lab = function (x) { return plain ? plainLabel(x) : x; };
    return Object.keys(VERDICT).filter(function (k) { return t.agreed[k]; }).map(function (k) { return lab(CONS.agreed[0]) + ' ' + plainLabel(VERDICT[k][0]) + ' ' + t.agreed[k]; })
      .concat(STATUS_ORDER.filter(function (k) { return t.status[k]; }).map(function (k) { return lab(CONS[k][0]) + ' ' + t.status[k]; }))
      .concat(t.held ? ['매수 쪽 판단 보류'] : []);
  }
  function str(x, max) { return typeof x === 'string' && x.length > 0 && x.length <= max; }
  function list(a, max, len) { return Array.isArray(a) && a.length <= max && a.every(function (x) { return str(x, len); }); }
  function https(u) { try { var p = new URL(u); return p.protocol === 'https:' && !p.username && !p.password; } catch (e) { return false; } }
  function validate(doc) {
    if (!doc || doc.v !== 1 || !str(doc.reviewedAt, 40) || !Number.isFinite(Date.parse(doc.reviewedAt)) || !str(doc.notice, 600) || !Array.isArray(doc.cards) || doc.cards.length > 40) return null;
    var cards = doc.cards.filter(function (c) {
      return c && /^[0-9A-Z][0-9A-Z.\-]{0,14}$/.test(c.ticker) && (c.market === 'KR' || c.market === 'US') && str(c.name, 60) &&
        Object.prototype.hasOwnProperty.call(VERDICT, c.verdict) && str(c.headline, 200) && list(c.reasons, 8, 200) && list(c.risks, 8, 200) &&
        Array.isArray(c.sources) && c.sources.length <= 6 && c.sources.every(function (s) { return s && str(s.title, 120) && https(s.url); });
    });
    cards.forEach(function (c) { if (!(Number.isInteger(c.rank) && c.rank > 0 && c.rank < 100)) delete c.rank; if (!list(c.watch, 6, 200)) delete c.watch; });
    return { reviewedAt: doc.reviewedAt, reviewer: str(doc.reviewer, 40) ? doc.reviewer : 'AI', basis: str(doc.basis, 200) ? doc.basis : '', context: str(doc.context, 600) ? doc.context : '', notice: doc.notice, cards: cards };
  }
  var state = { doc: null, error: '', loading: false, loaded: false }, mounts = [];
  var hold = { doc: null }, us = { doc: null }, gateBusy = {}, gateAuto = {};
  function loadUS() {
    if (us.tried || typeof fetch !== 'function') return; us.tried = true;
    fetch('./reviews/fear-us-latest.json', { cache: 'no-store', credentials: 'omit' }).then(function (r) { if (!r.ok) throw Error(); return r.json(); })
      .then(function (d) { us.doc = validate(d); }).catch(function () { us.doc = null; }).then(function () { renderAll(); ensureLink(); });
  }
  function loadHoldings() {
    if (typeof fetch !== 'function') return;
    fetch('./reviews/holdings-latest.json', { cache: 'no-store', credentials: 'omit' }).then(function (r) { if (!r.ok) throw Error(); return r.json(); })
      .then(function (d) { hold.doc = validate(d); }).catch(function () { hold.doc = null; }).then(ensureLink);
  }
  function openHoldings() {
    if (!hold.doc || typeof document === 'undefined') return; var old = document.getElementById('hasHoldReview'); if (old) old.remove();
    var bg = node('div', null, 'position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:9998;display:flex;align-items:center;justify-content:center;padding:12px'); bg.id = 'hasHoldReview';
    var panel = node('section', null, 'background:#fff;border-radius:16px;padding:16px;width:100%;max-width:520px;max-height:90vh;overflow:auto;box-sizing:border-box'); panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true');
    var body = node('div'); render(body, hold.doc, '🧠 내 보유 종목 AI 검토', 'holdings-review'); panel.appendChild(body);
    var foot = node('div', null, 'position:sticky;bottom:-16px;margin:0 -16px -16px;padding:10px 16px 16px;background:#fff;border-top:1px solid #ddd');
    var close = node('button', '닫기', 'width:100%;min-height:44px;font-size:15px'); close.type = 'button'; close.addEventListener('click', function () { bg.remove(); }); foot.appendChild(close); panel.appendChild(foot);
    bg.addEventListener('click', function (e) { if (e.target === bg) bg.remove(); }); bg.appendChild(panel); document.body.appendChild(bg); panel.scrollTop = 0;
  }
  function load() {
    if (state.loading || typeof fetch !== 'function') return;
    state.loading = true; renderAll();
    fetch('./reviews/latest.json', { cache: 'no-store', credentials: 'omit' }).then(function (r) { if (!r.ok) throw Error(); return r.json(); })
      .then(function (d) { state.doc = validate(d); state.error = state.doc ? '' : '검토 카드 형식이 맞지 않아 표시하지 않습니다.'; })
      .catch(function () { state.error = '검토 카드를 불러오지 못했습니다(인터넷 연결 확인).'; })
      .then(function () { state.loading = false; state.loaded = true; renderAll(); ensureLink(); });
  }
  // 재무 확인 블록(has/fin-panel.js): 카드마다 자리(slot)를 만들고 그 자리만 채운다(판단 라벨·합의 표시는 바꾸지 않음, 근거 추가만).
  // 모듈은 처음 필요할 때 지연 로드: 두 파일 모두 로드돼야 준비 완료, 실패·15초 초과는 보류 안내, 60초 뒤 다시 시도(최대 3회). 실패해도 카드 표시는 그대로.
  var fin = { state: 0, tries: 0, at: 0, queue: [], gen: 0 };
  // CR-FIN-R2(지피 2026-11-28 0930): 로드 시도마다 세대(gen)를 올리고, 끝난(성공·실패·시간 초과·예외) 세대의 타이머·onload/onerror·태그를 정리한다.
  // 카드는 '검증된 준비 상태'(state 3)일 때만 모듈을 쓴다 — 실패·시간 초과 세대 뒤 늦게 생긴 전역 객체는 다음 정상 로드 전까지 쓰지 않는다.
  // 페이지가 처음부터 두 모듈을 실은 경우(state 0 + 전역 존재)만 바로 준비 완료로 본다. 자동 재시도는 실패 60초 뒤 카드를 다시 그릴 때, 최대 3회 시도.
  function finReady() { return typeof window !== 'undefined' && window.HASFinPanel && window.HASReviewFinGate; }
  // CR-FIN-R3(지피 2026-11-28 1130): 보류 안내는 슬롯이 실제 화면에 붙은 뒤 일관되게 준다. 동기 실패(스크립트 삽입 예외)는 지금 그리는 카드가
  // 화면에 붙은 다음(마이크로태스크)으로 미뤄 처리하고, 그때도 화면에 없는 자리(닫힌 팝업·다시 그린 카드)만 뺀다. attach 예외도 빈 자리로 두지 않는다.
  function later(f) { if (typeof queueMicrotask === 'function') queueMicrotask(f); else Promise.resolve().then(f); }
  function finFailNote(q, now, attachErr) { if ((!now && !q.slot.isConnected) || (q.c.verdict !== 'buy-review' && q.c.verdict !== 'add-review')) return; q.slot.replaceChildren(node('div', '📊 재무 확인: ' + (attachErr ? '재무 블록을 표시하지 못함' : '재무 모듈을 불러오지 못함') + ' · 판단 보류', 'margin-top:6px;padding:8px 10px;border:1px solid #c9d3e0;border-radius:8px;background:#fafcff;font-size:14px;font-weight:700;color:#333', attachErr ? 'fin-attach-error' : 'fin-module-error')); }
  function finAttach(q, now) { try { window.HASFinPanel.attach(q.slot, q.c, { consensus: q.cs }); } catch (e) { try { finFailNote(q, now, true); } catch (e2) { /* 카드 표시 보호 */ } } }
  function finDrain(ok) {
    var qs = fin.queue; fin.queue = [];
    qs.forEach(function (q) { if (!q.slot.isConnected) return; if (ok) finAttach(q, true); else finFailNote(q, true); });
  }
  function finLoadModules() {
    var gen = ++fin.gen, done = false, timer = null, tags = [];
    var finish = function (ok) {
      if (done || gen !== fin.gen) return; done = true; clearTimeout(timer);
      var good = !!(ok && finReady());                                                  // onload 성공이어도 전역이 없으면 실패와 같은 계약(태그 제거·state 2)
      tags.forEach(function (sc) { sc.onload = sc.onerror = null; if (!good) { try { sc.remove(); } catch (e) { /* 무시 */ } } });
      fin.state = good ? 3 : 2; fin.at = Date.now(); finDrain(good);
    };
    try {
      fin.state = 1; fin.tries++; fin.at = Date.now(); var left = 2;
      timer = setTimeout(function () { finish(false); }, 15000);
      ['has/review-fin-gate.js', 'has/fin-panel.js'].forEach(function (f) {
        var prev = document.querySelector('script[data-fin-src="' + f + '"]'); if (prev) { prev.onload = prev.onerror = null; prev.remove(); }
        var sc = document.createElement('script'); sc.src = './' + f; sc.async = false; sc.setAttribute('data-fin-src', f); tags.push(sc);
        sc.onload = function () { if (--left === 0) finish(true); }; sc.onerror = function () { finish(false); }; document.head.appendChild(sc);
      });
    } catch (e) { later(function () { finish(false); }); }                            // 동기 예외: 지금 그리는 카드가 화면에 붙은 뒤 보류 안내
  }
  function finHook(art, c, cs) {
    if (typeof document === 'undefined') return;
    var slot = node('div', null, null, 'fin-slot'); art.appendChild(slot);
    if (fin.state === 0 && finReady()) fin.state = 3;                                 // 페이지가 처음부터 모듈을 실은 경우
    var q = { slot: slot, c: c, cs: cs };
    if (fin.state === 3) { finAttach(q, true); return; }
    if (fin.state === 2 && (fin.tries >= 3 || Date.now() - fin.at < 60000)) { finFailNote(q, true); return; }
    fin.queue.push(q); if (fin.state !== 1) finLoadModules();
  }
  function node(tag, text, css, tid) { var e = document.createElement(tag); if (text != null) e.textContent = text; if (css) e.style.cssText = css; if (tid) e.setAttribute('data-testid', tid); return e; }
  function kst(iso) { try { return new Date(iso).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return iso; } }
  var BAND = { 'buy-review': '#1b5e20', 'add-review': '#1b5e20', 'hold-long': '#0d47a1', 'wait': '#c77700', 'trim-review': '#a33a00', 'sell-review': '#8b2020' };
  // 지피 CR-CARD-VISUAL-2(12-04 0930): 판단 색은 합의된 비매수(p.action)만. 매수 쪽은 판단 보류(D4) 중립 띠, 합의 전 비매수는 상태 중립 띠(원판단을 색으로 노출하지 않음).
  var BAND_HELD = '#555', BAND_PENDING = '#9e9e9e';
  function bandOf(p, c, reb) { return reb ? '#5b2a86' : p.action ? (BAND[c.verdict] || BAND_PENDING) : p.held ? BAND_HELD : BAND_PENDING; }
  var TINT = { '#1b5e20': '#e8f5e9', '#0d47a1': '#e3f0ff', '#8a4b00': '#fff4e0', '#a33a00': '#fff0e6', '#8b2020': '#ffebee', '#333': '#f1f1f1' };
  // 반등 관찰(순태씨 2026-12-03): 07:45 합의 반영이 risks 맨 앞에 넣는 '반등 관찰…' 한 줄로 표시한다(숫자는 그 줄 원문 그대로, 앱이 만들지 않음).
  // 지피 CR-CARD-VISUAL-1: '+20% 초과면 추격 주의' 같은 조건문·미검증 문구는 확정 경고가 아니다. 줄에 측정값('대비 +N%', 기준 문구 '초과·이내' 아님)이 있고
  // 미검증·미표시·확인 표시가 없을 때만 확정(N>20 'chase', 이하 'within'), 나머지는 '상승폭 확인 필요'(중립). 숫자는 만들지 않는다.
  // 지피 CR-CARD-VISUAL-R2-1(12-04 1130): 자유문에서 수치를 추정하지 않는다. 엄격한 측정 문법 '저점 <값>(<MM-DD>) 대비 ±N%(<MM-DD> 종가)'이 정확히 1개이고
  // 조건문(…면·경우·가정 등)·미검증·미확인·미확정·추정 표현이 없을 때만 확정(N>20 'chase', 이하 'within'). 0개·2개 이상(상충 포함)·조건문은 'check'(중립).
  var REB_UNSURE = /미검증|미표시|미확인|미확정|추정|확인 필요|상승폭 확인|불일치|달라|가정|예상|만약|경우|면(?=[\s(),.·]|$)/;
  var REB_MEASURED = /저점\s*\$?\d[\d,]*(?:\.\d+)?\s*(?:원|달러)?\s*\(\d{1,2}-\d{1,2}\)\s*대비\s*([+-]\d+(?:\.\d+)?)%\s*\(\d{1,2}-\d{1,2}\s*종가\)/g;
  function reboundState(r) {
    if (REB_UNSURE.test(r)) return 'check';
    var ms = r.match(REB_MEASURED); if (!ms || ms.length !== 1) return 'check';
    var n = parseFloat(/대비\s*([+-]\d+(?:\.\d+)?)%/.exec(ms[0])[1]); return !isFinite(n) ? 'check' : n > 20 ? 'chase' : 'within';
  }
  function reboundOf(c) { var r = c.risks && c.risks[0]; if (!(c.verdict === 'buy-review' || c.verdict === 'add-review') || typeof r !== 'string' || r.indexOf('반등 관찰') !== 0) return null; var st = reboundState(r); return { text: r, state: st, chase: st === 'chase' }; }
  function chip(t, color, bg, tid) { return node('span', t, 'display:inline-block;font-size:13px;font-weight:700;color:' + color + ';background:' + bg + ';border:1.5px solid ' + color + ';border-radius:999px;padding:2px 9px', tid); }
  function trow(tb, k, val, color, tid) { tb.appendChild(node('div', k, 'background:#f5f6f8;color:#333;font-size:13px;font-weight:700;padding:6px 8px;border-bottom:1px solid #e3e5e8')); tb.appendChild(node('div', val, 'padding:6px 8px;border-bottom:1px solid #e3e5e8;font-weight:700;color:' + (color || '#222'), tid)); }
  function pos(x) { return typeof x === 'number' && isFinite(x) && x > 0; }
  function ymd(x) { if (typeof x !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(x)) return false; var t = new Date(x + 'T00:00:00Z'); return !isNaN(t) && t.toISOString().slice(0, 10) === x; }
  function fmt(x, m) { return m === 'US' ? '$' + x.toFixed(2) : Math.round(x).toLocaleString('ko-KR') + '원'; }
  // 분할매수 단계 위치 막대: 판단 보류(D4·CR-A1) 중이라 비율·행동 문구 없이 단계 이름과 현재 위치만 중립 색으로 보인다.
  var STEPS = ['바닥 다지기', '20일선 회복', '60일선 회복', '다음 실적'], STEP_AT = { basing: 0, stage2: 1, stage3: 2 };
  function ladder(stage) {
    var w = node('div', null, 'margin:2px 0 8px', 'review-ladder'), at = Object.prototype.hasOwnProperty.call(STEP_AT, stage) ? STEP_AT[stage] : -1;
    w.appendChild(node('div', '분할매수 단계 위치' + (at < 0 ? ' · 아직 시작 전(' + (stage === 'falling' ? '하락 추세' : '차트 자료 부족') + ')' : '') + ' · 참고(판단 보류)', 'font-size:12px;font-weight:700;color:#333;margin-bottom:3px'));
    var g = node('div', null, 'display:grid;grid-template-columns:repeat(4,1fr);gap:3px');
    STEPS.forEach(function (n, i) { g.appendChild(node('div', n, 'font-size:12px;text-align:center;padding:4px 1px;border-radius:4px;font-weight:700;color:' + (i === at ? '#fff' : '#333') + ';background:' + (i === at ? '#333' : i < at ? '#c8cbd0' : '#e9ebee'), i === at ? 'review-ladder-now' : null)); });
    w.appendChild(g); return w;
  }
  function bul(title, arr, mark, color) {
    var w = node('div', null, 'margin:4px 0'); w.appendChild(node('div', title, 'font-size:13px;font-weight:800;color:#333'));
    arr.forEach(function (x) { var r = node('div', null, 'font-size:14px;padding:1px 0 1px 18px;position:relative'); r.appendChild(node('span', mark, 'position:absolute;left:2px;font-weight:900;color:' + color)); r.appendChild(document.createTextNode(x)); w.appendChild(r); });
    return w;
  }
  var ORDER = { 'buy-review': 0, 'add-review': 0, 'trim-review': 1, 'sell-review': 1, 'hold-long': 2, 'wait': 3 };
  function render(box, d0, title, testid) {
    box.replaceChildren(); box.setAttribute('data-testid', testid || 'review-cards'); box.style.cssText = 'margin-top:16px;color:#333;font-size:15px;line-height:1.6;overflow-wrap:anywhere';
    box.appendChild(node('h3', title || '🧠 AI 검토 카드 (곡소리 Top10)', 'margin:8px 0'));
    var d = d0 === undefined ? state.doc : d0;
    if (d0 === undefined) { if (state.loading && !state.doc) { box.appendChild(node('p', '검토 카드를 불러오는 중…')); return; } if (state.error) box.appendChild(node('p', state.error, 'color:#8b2020')); }
    if (!d) return;
    box.appendChild(node('p', '검토 ' + kst(d.reviewedAt) + ' · ' + d.reviewer + (d.basis ? ' · ' + d.basis : ''), 'font-size:13px'));
    if (d.context) box.appendChild(node('p', d.context));
    if (d.cards.some(function (c) { return HELD[c.verdict]; })) box.appendChild(node('p', HELD_NOTE, 'font-size:14px;font-weight:700;color:#333;background:#f3f3f3;border-radius:8px;padding:8px 10px', 'review-held-note'));
    // 요약 건수도 카드에 보이는 판단과 같은 정책(CR-B3: 합의된 비매수 판단만 판단 건수, 나머지는 합의 상태 건수, 매수 쪽은 건수 없이 보류).
    var G = typeof window !== 'undefined' && window.HASChartGate, gateKinds = { 'buy-review': 1, 'add-review': 1, 'hold-long': 1 };
    if (G) {
      var gItems = d.cards.filter(function (c) { return gateKinds[c.verdict]; }).map(function (c) { return { ticker: c.ticker, market: c.market }; });
      if (gItems.length) {
        var gk = testid || 'review-cards', busy = !!gateBusy[gk];
        var gb = node('button', busy ? '차트 관문 확인 중…' : '📈 차트 관문 다시 확인', 'min-height:44px;padding:0 14px;font-size:15px;margin:4px 0'); gb.type = 'button'; gb.disabled = busy;
        function runGate() { gateBusy[gk] = true; render(box, d0, title, testid); G.load(gItems).then(function () {}, function () {}).then(function () { gateBusy[gk] = false; renderAll(); }); }
        gb.addEventListener('click', runGate);
        box.appendChild(gb);
        // 6시간 안에 확인한 결과는 저장해 두고 바로 보여 준다. 오래됐으면 화면을 열 때 한 번 자동 확인.
        if (!busy && !gateAuto[gk] && gItems.some(function (x) { return !G.fresh(x.market, x.ticker); })) { gateAuto[gk] = true; setTimeout(runGate, 0); }
        box.appendChild(node('p', '차트 관문은 기업가치·재무 검증 다음에 보는 "지금 살 때인지" 타이밍 참고입니다. 재무·시세 검증과 합의 전이라 분할매수 금액 안내는 보류합니다.', 'font-size:14px'));
      }
    }
    // 카드 보기 개편(순태씨 2026-12-03 시안 승인): 판단 색 띠·배지, 숫자 표, 단계 막대, 근거·위험 3줄 + 더보기. 판단·합의·보류 정책은 그대로.
    var tl = node('div', null, 'display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 10px', 'review-tally');
    tallyParts(tally(d)).forEach(function (x) { tl.appendChild(chip(x, '#333', '#f1f1f1')); }); box.appendChild(tl);
    d.cards.slice().sort(function (a, b) { return ORDER[a.verdict] - ORDER[b.verdict] || (a.rank || 99) - (b.rank || 99); }).forEach(function (c) {
      var v = shown(c.verdict), p = policyOf(c, d), cs = p.cs, cl = CONS[cs], quote = !p.held && !p.action && cs !== 'disagree' && cs !== 'no-response';
      if (!p.held && !p.action) v = [CONS[cs][0], CONS[cs][1]]; // CR-B3: 합의 전 판단은 행동 라벨 대신 합의 상태로(불일치·응답 없음은 원 판단도 숨김, 7절)
      var reb = reboundOf(c), band = bandOf(p, c, reb), compact = c.verdict === 'wait' && !reb;
      var art = node('article', null, 'background:#fff;border:1px solid #d6d9de;border-left:6px solid ' + band + ';border-radius:12px;padding:10px 12px;margin:0 0 10px');
      var hd = node('div', null, 'font-weight:800;font-size:17px;color:' + v[1]);
      if (c.rank) hd.appendChild(node('span', c.rank + '순위', 'display:inline-block;font-size:13px;color:#fff;background:' + band + ';border-radius:6px;padding:1px 7px;margin-right:6px;vertical-align:2px', 'review-rank'));
      hd.appendChild(node('span', c.name + ' (' + c.ticker + ')')); art.appendChild(hd);
      var chips = node('div', null, 'display:flex;flex-wrap:wrap;gap:6px;margin:6px 0');
      chips.appendChild(chip(v[0], v[1], TINT[v[1]] || '#f1f1f1', 'review-verdict'));
      if (reb) { chips.appendChild(chip('🟣 반등 관찰', '#5b2a86', '#f3e8fb', 'review-rebound')); if (reb.chase) chips.appendChild(chip('추격 주의', '#b71c1c', '#ffebee', 'review-chase')); else if (reb.state === 'check') chips.appendChild(chip('상승폭 확인 필요', '#333', '#f1f1f1', 'review-rise-check')); }
      var ct = (cs === 'disagree' || cs === 'no-response' ? '지피 검토' : cl[0]) + (cs === 'agreed' || cs === 'disagree' || cs === 'expired' ? ' · ' + c.consensus.review.replace(/\.md$/, '') : '');
      if (ct !== v[0]) chips.appendChild(chip(ct, cl[1], '#fff', 'review-consensus')); art.appendChild(chips); // 같은 문구 중복 배지 없음
      if (quote) art.appendChild(node('div', '클로 조사 원문 판단: ' + plainLabel(VERDICT[c.verdict][0]) + ' (합의 전 참고 · 현재 합의된 행동 아님)', 'font-size:13px;color:#333', 'review-quote'));
      var hl = node('div', null, 'margin:4px 0 8px', 'review-headline');
      var pre = HELD[c.verdict] ? '📝 클로 조사 의견(원문 인용 · 매수 권유 아님): ' : !p.action ? '📝 클로 조사 의견(원문 인용 · 합의 전 참고): ' : '';
      if (pre) hl.appendChild(node('span', pre, 'display:block;font-size:12px;color:#333'));
      hl.appendChild(node('span', c.headline, 'font-size:15px;font-weight:700;color:#222')); art.appendChild(hl);
      if (reb) art.appendChild(node('div', (reb.chase ? '⚠ ' : 'ℹ ') + reb.text, 'font-size:14px;font-weight:700;border-radius:8px;padding:7px 9px;margin:4px 0 8px;' + (reb.chase ? 'background:#fdecea;color:#8b1a1a' : 'background:#f3f3f3;color:#333'), 'review-rebound-line'));
      var gr = G && gateKinds[c.verdict] ? G.cached(c.market, c.ticker) : null;
      if (gr) {
        var gd = G.describe(gr), gs = gateShown(gr), tb = node('div', null, 'display:grid;grid-template-columns:34% 66%;border:1px solid #d6d9de;border-radius:8px;overflow:hidden;font-size:14px;margin-bottom:6px', 'review-table');
        // 지피 CR-CARD-VISUAL-3: 종가는 양의 유한 숫자 + 실제 달력 날짜일 때만, 차트 관문 일봉(시세 미검증)·저장값이면 기준일과 참고 상태를 함께.
        // '60거래일 종가 저점' = 최근 20거래일·직전 40거래일 종가 최저 둘 다 유효할 때만. 소수 1자리로 20% 경계(20.1%)가 +20%로 보이지 않게.
        // CR-R2-2: 색과 글이 같은 기준 — 실제 상승률이 20%를 넘으면(부동소수 오차 1e-9 무시) 빨강 + '20% 초과'를 글로 명시(+20.0%로 반올림돼도 모순 없음).
        var okP = pos(gr.price) && ymd(gr.asOf), stale = !(G.fresh && G.fresh(c.market, c.ticker));
        if (okP) trow(tb, '종가', fmt(gr.price, c.market) + ' (' + gr.asOf.slice(5) + ' 종가 · 시세 미검증 참고' + (stale ? ' · 오래된 저장값' : '') + ')', null, 'review-price');
        if (okP && pos(gr.low20) && pos(gr.lowPrev)) { var lo = Math.min(gr.low20, gr.lowPrev), up = (gr.price / lo - 1) * 100, over = up - 20 > 1e-9; trow(tb, '60거래일 종가 저점 대비', (up >= 0 ? '+' : '') + up.toFixed(1) + '% (' + (over ? '20% 초과 · ' : '') + '저점 ' + fmt(lo, c.market) + ')', over ? '#b71c1c' : '#222', 'review-from-low'); }
        trow(tb, '차트 관문', gs.label, gs.color, 'review-gate');
        art.appendChild(tb); if (gd.detail) art.appendChild(node('div', gd.detail, 'font-size:12px;color:#333;margin-bottom:6px'));
        art.appendChild(ladder(gr.stage));
        /* 5% 예외 정찰 안내는 선행 검증(재무·시세·합의)을 우회하지 않도록 판단 보류 중에는 표시하지 않는다(D4). */
      }
      var rs = reb ? c.risks.slice(1) : c.risks, det = node('details', null, 'margin-top:4px');
      if (!compact) { art.appendChild(bul('근거', c.reasons.slice(0, 3), '✔', '#1b5e20')); if (rs.length) art.appendChild(bul('위험', rs.slice(0, 3), '!', '#b71c1c')); }
      var restR = compact ? c.reasons : c.reasons.slice(3), restK = compact ? rs : rs.slice(3), cnt = [];
      if (restR.length) cnt.push((compact ? '근거 ' : '근거 더 ') + restR.length); if (restK.length) cnt.push((compact ? '위험 ' : '위험 더 ') + restK.length);
      if (c.watch) cnt.push('점검 기준 ' + c.watch.length); if (c.sources.length) cnt.push('출처 ' + c.sources.length);
      det.appendChild(node('summary', (compact ? '자세히 보기' : '더보기') + (cnt.length ? ' · ' + cnt.join(' · ') : ''), 'min-height:44px;display:flex;align-items:center;cursor:pointer;font-size:14px;font-weight:700;color:#0d47a1'));
      if (restR.length) det.appendChild(bul('👍 근거', restR, '✔', '#1b5e20')); if (restK.length) det.appendChild(bul('⚠ 반론·위험', restK, '!', '#b71c1c'));
      if (c.watch) det.appendChild(bul('📌 산 뒤 점검 기준(매도·장기보유 신호)', c.watch, '·', '#333'));
      if (c.sources.length) { det.appendChild(node('div', '출처', 'font-weight:700;margin-top:6px')); c.sources.forEach(function (s) { var a = node('a', s.title); a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.style.cssText = 'display:block;min-height:32px;color:#0d47a1'; det.appendChild(a); }); }
      art.appendChild(det); finHook(art, c, cs); box.appendChild(art);
    });
    box.appendChild(node('p', d.notice, 'border-top:1px solid #c9d3e0;padding-top:8px;font-size:14px'));
  }
  // 국내(latest.json)와 미국(fear-us-latest.json) 검토 카드를 한 곡소리 화면에 차례로 보여준다.
  function renderMount(m) {
    // 곡소리 Top10의 시장 탭(전체/국내/미국)을 따른다: 국내면 국내 카드만, 미국이면 미국 카드만.
    var mk = typeof window !== 'undefined' && typeof window.HASFearMarket === 'string' ? window.HASFearMarket : '';
    m.replaceChildren(); if (mk !== 'US') { var kr = node('div'); m.appendChild(kr); render(kr); }
    if (us.doc && mk !== 'KR') { var u = node('div'); m.appendChild(u); render(u, us.doc, '🧠 AI 검토 카드 (미국 곡소리 Top10)', 'review-cards-us'); }
  }
  function renderAll() { mounts = mounts.filter(function (m) { return m.isConnected; }); mounts.forEach(renderMount); }
  if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('has:fear-market', function () { renderAll(); });
  function mount(box) { if (!box) return; mounts = mounts.filter(function (m) { return m !== box && m.isConnected; }); mounts.push(box); renderMount(box); if (!state.loaded) load(); loadUS(); }
  // 현황 '오늘의 투자 판단' 띠에 곡소리 AI 매수 검토 건수를 붙이고, 누르면 곡소리 화면의 카드로 이동한다.
  function buys(d) { return d ? d.cards.filter(function (c) { return c.verdict === 'buy-review'; }).length : 0; }
  function summary() { var d = state.doc || us.doc; if (!d) return null; var kr = buys(state.doc), u = buys(us.doc); return { buy: kr + u, kr: kr, us: u, held: true, cards: (state.doc ? state.doc.cards.length : 0) + (us.doc ? us.doc.cards.length : 0), date: (function () { try { var x = new Date(Date.parse(d.reviewedAt) + 9 * 3600000); return (x.getUTCMonth() + 1) + '/' + x.getUTCDate(); } catch (e) { return ''; } })() }; }
  function open() {
    try { if (window.KSTRadar && window.KSTRadar.openFear) window.KSTRadar.openFear(); } catch (e) { return; }
    setTimeout(function () { var t = document.querySelector('[data-testid=review-cards]'); if (t) t.scrollIntoView({ block: 'start' }); }, 300);
  }
  // 규칙 엔진 0건 3칸(.hdb-mini)이 숨겨지면 위험 경고 줄(없으면 머리줄) 바로 아래에 붙인다(순태씨 2026-11-25).
  function anchorOf(strip) { return strip.querySelector('.hdb-mini') || strip.querySelector('[data-testid=hdb-risk-line]') || strip.querySelector('.hdb-head'); }
  function ensureLink() { ensureLink0(); ensureScore(); }
  function ensureScore() {
    if (typeof document === 'undefined' || !window.HASScorecard) return; var strip = document.getElementById('hasBriefStrip'); if (!strip) return;
    var mini = anchorOf(strip), sb = strip.querySelector('[data-testid=hdb-ai-score]'); if (!mini) { if (sb) sb.remove(); return; }
    var after = strip.querySelector('[data-testid=hdb-ai-fear]') || strip.querySelector('[data-testid=hdb-ai-hold]') || mini;
    if (sb && sb.previousElementSibling === after) return; if (sb) sb.remove();
    sb = node('button', '📊 클로 추천 성적표 · 내 실전 검증 ▶', 'display:block;width:100%;min-height:44px;margin-top:8px;padding:6px 10px;border:2px solid #4a148c;border-radius:10px;background:#fff;color:#4a148c;font-size:15px;font-weight:800;text-align:left');
    sb.type = 'button'; sb.setAttribute('data-testid', 'hdb-ai-score'); sb.addEventListener('click', function (e) { e.stopPropagation(); window.HASScorecard.open(); }); after.after(sb);
  }
  function ensureLink0() {
    if (typeof document === 'undefined') return; var strip = document.getElementById('hasBriefStrip'); if (!strip) return;
    var mini0 = anchorOf(strip), oh = strip.querySelector('[data-testid=hdb-ai-hold]');
    if (mini0 && hold.doc && hold.doc.cards.length) {
      var hl = '🧠 내 보유 종목 AI 검토: ' + tallyParts(tally(hold.doc), true).join(' · ') + ' · 보기 ▶'; // CR-A2 매수 쪽 건수 숨김, CR-B3 합의 전 판단은 상태로만
      if (!oh || oh.textContent !== hl || oh.previousElementSibling !== mini0) { if (oh) oh.remove(); oh = node('button', hl, 'display:block;width:100%;min-height:44px;margin-top:8px;padding:6px 10px;border:2px solid #0d47a1;border-radius:10px;background:#fff;color:#0d47a1;font-size:15px;font-weight:800;text-align:left'); oh.type = 'button'; oh.setAttribute('data-testid', 'hdb-ai-hold'); oh.addEventListener('click', function (e) { e.stopPropagation(); openHoldings(); }); mini0.after(oh); }
    } else if (oh) oh.remove();
    var mini = strip.querySelector('[data-testid=hdb-ai-hold]') || mini0, old = strip.querySelector('[data-testid=hdb-ai-fear]'), sm = summary();
    if (!mini || !sm || !sm.cards) { if (old) old.remove(); return; }
    // D4: 매수 건수는 현황에 띄우지 않는다(행동 유도 보류). 카드로 가는 길만 남긴다.
    var label = '🧠 곡소리 AI 조사 의견 보기 ▶ (' + sm.date + ' · 판단 보류)';
    if (old && old.textContent === label && old.previousElementSibling === mini) return; if (old) old.remove();
    var b = node('button', label, 'display:block;width:100%;min-height:44px;margin-top:8px;padding:6px 10px;border:2px solid #333;border-radius:10px;background:#fff;color:#333;font-size:15px;font-weight:800;text-align:left');
    b.type = 'button'; b.setAttribute('data-testid', 'hdb-ai-fear'); b.addEventListener('click', function (e) { e.stopPropagation(); open(); }); mini.after(b);
  }
  if (typeof window !== 'undefined' && typeof document !== 'undefined' && typeof MutationObserver === 'function') {
    document.addEventListener('DOMContentLoaded', function () {
      var strip = document.getElementById('hasBriefStrip'); if (strip) new MutationObserver(ensureLink).observe(strip, { childList: true });
      load(); loadHoldings(); loadUS();
    });
  }
  return { validate: validate, mount: mount, summary: summary, open: open, openHoldings: openHoldings, VERDICT: VERDICT, HELD: HELD, shown: shown, consensusOf: consensusOf, CONS: CONS, policyOf: policyOf, tally: tally, tallyParts: tallyParts };
});
