'use strict';
// 카드 보기 개편(순태씨 2026-12-03 시안 승인 '국내 미국 카드 모두 시안처럼'): 판단 색 띠·배지, 숫자 표, 단계 위치 막대,
// 근거·위험 3줄 + 더보기, 관망 카드 접기, 반등 관찰 표시. 판단·합의·판단 보류(D4·CR-A1) 정책은 그대로인지 함께 확인. 합성 자료만.
const test = require('node:test'), a = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { JSDOM } = require('jsdom');
const SRC = fs.readFileSync(path.join(__dirname, '../has/review-cards.js'), 'utf8');
const card = (o) => Object.assign({ market: 'KR', headline: 'h', reasons: ['r1', 'r2', 'r3', 'r4'], risks: ['k1', 'k2'], sources: [{ title: 's', url: 'https://example.test/s' }] }, o);
const REB = '반등 관찰(곡소리 Top10 이탈 12-03, 가격 반등·기업가치 악화 아님) · 저점 342,500원(11-06) 대비 +71%(12-03 종가) · 신규 매수는 추격 주의(저점 대비 +20% 초과)';
const REB_OK = '반등 관찰(곡소리 Top10 이탈 12-03, 가격 반등·기업가치 악화 아님) · 저점 100원(11-06) 대비 +12%(12-03 종가) · 저점 대비 +20% 이내';
// 지피 CR-CARD-VISUAL-1: 12-04 07:51 main reviews/latest.json·fear-us-latest.json의 실제 반등 관찰 4줄(원문 그대로).
const REAL = {
  '071970': '반등 관찰(곡소리 Top10 이탈, 가격 반등·기업가치 악화 아님) · 저점·종가 미검증 · 신규 매수 전 저점 대비 상승폭 확인(+20% 초과면 추격 주의)',
  '267260': '반등 관찰(곡소리 Top10 이탈 12-02, 가격 반등·기업가치 악화 아님) · 저점·종가는 출처 간 값이 달라 미표시 · 신규 매수 전 저점 대비 상승폭 확인(+20% 초과면 추격 주의)',
  WDC: '반등 관찰(곡소리 Top10 이탈 12-04, 가격 반등·기업가치 악화 아님) · 저점·종가는 출처 간 값이 달라 미표시 · 신규 매수 전 저점 대비 상승폭 확인(+20% 초과면 추격 주의)',
  GLW: '반등 관찰(곡소리 Top10 이탈 12-03, 가격 반등·기업가치 악화 아님) · 저점·종가 미검증 · 신규 매수 전 저점 대비 상승폭 확인(+20% 초과면 추격 주의)'
};
// 합의 기록은 오늘(KST) 날짜로 만든다(7일 기한 때문에 고정 날짜는 나중에 만료됨).
const TODAY = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), RID = 'GPT-REVIEW-ai-review-' + TODAY.replace(/-/g, '') + '-0730.md';
const cons = (t, v, st) => ({ status: st || 'agreed', review: RID, date: TODAY, ticker: t, market: 'KR', verdict: v });
const CARDS = [
  card({ ticker: 'BUY1', name: '매수1', verdict: 'buy-review', rank: 1 }),
  card({ ticker: 'REB1', name: '반등1', verdict: 'buy-review', rank: 2, risks: [REB, 'k1', 'k2', 'k3', 'k4'] }),
  card({ ticker: 'REB2', name: '반등2', verdict: 'buy-review', rank: 3, risks: [REB_OK, 'k1'] }),
  card({ ticker: 'WAI1', name: '관망1', verdict: 'wait', risks: [REB, 'k1'] }),
  card({ ticker: 'HLD1', name: '장기1', verdict: 'hold-long' }),
  card({ ticker: 'AGH', name: '합의장기', verdict: 'hold-long', consensus: cons('AGH', 'hold-long') }),
  card({ ticker: 'AGS', name: '합의매도', verdict: 'sell-review', consensus: cons('AGS', 'sell-review') }),
  card({ ticker: 'AGT', name: '합의축소', verdict: 'trim-review', consensus: cons('AGT', 'trim-review') }),
  card({ ticker: 'AGW', name: '합의관망', verdict: 'wait', consensus: cons('AGW', 'wait') }),
  card({ ticker: 'DSS', name: '불일치매도', verdict: 'sell-review', consensus: cons('DSS', 'sell-review', 'disagree') }),
  card({ ticker: 'NRT', name: '무응답축소', verdict: 'trim-review', consensus: cons('NRT', 'trim-review', 'no-response') }),
  card({ ticker: 'EXH', name: '만료장기', verdict: 'hold-long', consensus: Object.assign(cons('EXH', 'hold-long'), { date: '2026-01-02', review: 'GPT-REVIEW-ai-review-20260102-0730.md' }) }),
  card({ ticker: 'MMS', name: '어긋난매도', verdict: 'sell-review', consensus: cons('MMS', 'hold-long') }),
  card({ ticker: 'AGB', name: '합의매수', verdict: 'buy-review', consensus: cons('AGB', 'buy-review') }),
  card({ ticker: 'R1', name: '실제1', verdict: 'buy-review', risks: [REAL['071970'], 'k1'] }),
  card({ ticker: 'R2', name: '실제2', verdict: 'buy-review', risks: [REAL['267260'], 'k1'] }),
  card({ ticker: 'R3', name: '실제3', verdict: 'buy-review', risks: [REAL.WDC, 'k1'] }),
  card({ ticker: 'R4', name: '실제4', verdict: 'add-review', risks: [REAL.GLW, 'k1'] }),
  card({ ticker: 'B201', name: '경계', verdict: 'buy-review', risks: ['반등 관찰 · 저점 100원(11-06) 대비 +20.1%(12-03 종가)'] }),
  card({ ticker: 'B200', name: '경계이내', verdict: 'buy-review', risks: ['반등 관찰 · 저점 100원(11-06) 대비 +20%(12-03 종가)'] })
];
const GATE = { BUY1: { stage: 'basing', asOf: '2026-12-02', price: 120, low20: 100, lowPrev: 110, ma20: 1, ma60: 1, slope20: 1, slope60: 1 }, REB1: { stage: 'falling', asOf: '2026-12-02', price: 50, low20: 60, lowPrev: 70 }, REB2: { stage: 'stage3', asOf: '2026-12-02', price: 10 }, HLD1: { stage: 'unknown' },
  // CR-CARD-VISUAL-3 합성 결측·형식·경계: 한 구간만(R1), null·문자열(R2·R3), 날짜 형식·달력 오류(R4·AGB), 20.1% 경계(B201), 저장값 오래됨(B200)
  R1: { stage: 'basing', asOf: '2026-12-02', price: 120, low20: 100 }, R2: { stage: 'basing', asOf: '2026-12-02', price: 120, low20: null, lowPrev: 100 },
  R3: { stage: 'basing', asOf: '2026-12-02', price: '120', low20: 100, lowPrev: 100 }, R4: { stage: 'basing', asOf: '2026-02-30', price: 120, low20: 100, lowPrev: 100 },
  AGB: { stage: 'basing', asOf: '12/02', price: 120, low20: 100, lowPrev: 100 }, B201: { stage: 'basing', asOf: '2026-12-02', price: 120.6, low20: 100.4, lowPrev: 101 },
  B200: { stage: 'basing', asOf: '2026-12-02', price: -5, low20: 100, lowPrev: 100 }, AGH: { stage: 'stage2', asOf: '2026-12-02', price: 120, low20: 100, lowPrev: 90 } };
const STALE = { AGH: true };
function setup(at, cards) {
  const dom = new JSDOM('<!doctype html><body><section id="m"></section></body>', { url: 'https://example.test/', runScripts: 'outside-only' });
  const w = dom.window;
  w.fetch = (u) => Promise.resolve({ ok: !/holdings|fear-us/.test(u), json: () => Promise.resolve({ v: 1, reviewedAt: at || TODAY + 'T07:50:00+09:00', reviewer: 'Claude', notice: '투자 자문이 아닙니다.', cards: JSON.parse(JSON.stringify(cards || CARDS)) }) });
  w.HASChartGate = { cached: (m, t) => GATE[t] || null, describe: (r) => ({ label: '실제 문구 정찰병 10% 가능', color: '#1b5e20', detail: r.asOf ? r.asOf + ' 종가 기준' : '' }), fresh: (m, t) => !STALE[t], load: () => Promise.resolve() };
  w.eval(SRC); return w;
}
const tick = () => new Promise(r => setTimeout(r, 20));
async function mounted(at, cards) { const w = setup(at, cards), m = w.document.getElementById('m'); w.HASReviewCards.mount(m); await tick(); await tick(); return { w, m, art: (t) => [...m.querySelectorAll('article')].find(x => x.textContent.includes('(' + t + ')')) }; }

const GREY = 'rgb(158, 158, 158)', HELDC = 'rgb(85, 85, 85)';
test('띠 색(CR-CARD-VISUAL-2): 매수 쪽은 판단 보류 중립, 반등 관찰 보라, 합의 전 비매수는 상태 중립, 합의된 비매수만 판단 색', async () => {
  const { art } = await mounted();
  a.equal(art('BUY1').style.borderLeftColor, HELDC); a.equal(art('AGB').style.borderLeftColor, HELDC, '합의된 매수도 D4 보류 중립'); a.equal(art('REB1').style.borderLeftColor, 'rgb(91, 42, 134)');
  for (const t of ['WAI1', 'HLD1', 'DSS', 'NRT', 'EXH', 'MMS']) a.equal(art(t).style.borderLeftColor, GREY, t + ' 합의 전 원판단 색 노출 금지');
  a.equal(art('AGH').style.borderLeftColor, 'rgb(13, 71, 161)'); a.equal(art('AGS').style.borderLeftColor, 'rgb(139, 32, 32)');
  a.equal(art('AGT').style.borderLeftColor, 'rgb(163, 58, 0)'); a.equal(art('AGW').style.borderLeftColor, 'rgb(199, 119, 0)');
  a.doesNotMatch(art('DSS').textContent, /매도 검토/); a.doesNotMatch(art('NRT').textContent, /비중 축소/); // 불일치·무응답은 원판단 문구도 숨김(CR-B3)
  for (const t of ['DSS', 'NRT', 'EXH', 'MMS', 'HLD1']) { const rk = art(t).querySelector('[data-testid=review-rank]'); if (rk) a.equal(rk.style.background, GREY); }
  a.equal(art('BUY1').querySelector('[data-testid=review-rank]').textContent, '1순위'); a.equal(art('WAI1').querySelector('[data-testid=review-rank]'), null);
});
test('CR-CARD-VISUAL-2: 합의 기한(7일) 지난 비매수도 상태 중립 띠·상태 라벨', async () => {
  const old = card({ ticker: 'OLD', name: '기한지남', verdict: 'sell-review', consensus: { status: 'agreed', review: 'GPT-REVIEW-ai-review-20260102-0730.md', date: '2026-01-02', ticker: 'OLD', market: 'KR', verdict: 'sell-review' } });
  const { art } = await mounted('2026-01-02T07:50:00+09:00', [old]);
  a.equal(art('OLD').style.borderLeftColor, GREY); a.match(art('OLD').querySelector('[data-testid=review-verdict]').textContent, /합의 기한\(7일\) 지남/);
});
test('CR-CARD-VISUAL-1: 실제 4줄(미검증·출처 불일치 조건문)은 확정 추격 주의가 아니라 상승폭 확인 필요(중립), 원문 유지', async () => {
  const { art } = await mounted();
  for (const [t, k] of [['R1', '071970'], ['R2', '267260'], ['R3', 'WDC'], ['R4', 'GLW']]) {
    const x = art(t); a.ok(x.querySelector('[data-testid=review-rebound]'), t); a.equal(x.querySelector('[data-testid=review-chase]'), null, t + ' 확정 추격 주의 금지');
    a.equal(x.querySelector('[data-testid=review-rise-check]').textContent, '상승폭 확인 필요');
    const ln = x.querySelector('[data-testid=review-rebound-line]'); a.equal(ln.textContent, 'ℹ ' + REAL[k]); a.equal(ln.style.color, 'rgb(51, 51, 51)');
  }
  // CR-R3-1: 자유문 측정 줄도 확정하지 않는다(구조화 필드 전까지 모두 중립).
  for (const t of ['B201', 'B200', 'REB2']) { a.equal(art(t).querySelector('[data-testid=review-chase]'), null, t); a.ok(art(t).querySelector('[data-testid=review-rise-check]'), t); }
});
test('반등 관찰: buy·add의 risks 맨 앞 줄만, 자유문은 확정 없이 상승폭 확인 필요(CR-R3-1), 줄은 위험 목록에서 빠지고 중립 상자로', async () => {
  const { art } = await mounted();
  a.ok(art('REB1').querySelector('[data-testid=review-rebound]')); a.equal(art('REB1').querySelector('[data-testid=review-chase]'), null);
  a.ok(art('REB1').querySelector('[data-testid=review-rise-check]'));
  const rl = art('REB1').querySelector('[data-testid=review-rebound-line]'); a.equal(rl.textContent, 'ℹ ' + REB, '원문 보존'); a.equal(rl.style.color, 'rgb(51, 51, 51)');
  a.equal(art('REB1').textContent.split(REB).length - 1, 1, '반등 줄은 한 번만');
  a.ok(art('REB2').querySelector('[data-testid=review-rebound]')); a.equal(art('REB2').querySelector('[data-testid=review-chase]'), null, '20% 이내는 추격 주의 없음');
  a.equal(art('WAI1').querySelector('[data-testid=review-rebound]'), null, '관망 카드는 반등 관찰 아님'); a.equal(art('BUY1').querySelector('[data-testid=review-rebound]'), null);
});
test('숫자 표: 종가(기준일·미검증 참고)·60거래일 종가 저점 대비(+20% 초과 빨강)·차트 관문 중립 문구', async () => {
  const { art } = await mounted();
  const fl = art('BUY1').querySelector('[data-testid=review-from-low]'); a.equal(fl.textContent, '+20.0% (저점 100원)'); a.equal(fl.style.color, 'rgb(34, 34, 34)');
  a.match(art('BUY1').querySelector('[data-testid=review-table]').textContent, /60거래일 종가 저점 대비\+20\.0%/);
  a.equal(art('BUY1').querySelector('[data-testid=review-price]').textContent, '120원 (12-02 종가 · 시세 미검증 참고)');
  const g = art('BUY1').querySelector('[data-testid=review-gate]'); a.equal(g.textContent, '바닥 다지기 · 타이밍 참고(판단 보류)'); a.equal(g.style.color, 'rgb(51, 51, 51)');
  a.match(art('REB1').querySelector('[data-testid=review-from-low]').textContent, /^-16\.7%/);
  a.equal(art('REB2').querySelector('[data-testid=review-from-low]'), null, '저점 자료 없으면 칸 없음');
});
test('CR-CARD-VISUAL-3: 결측·형식·경계 — 한 구간·null·문자열·잘못된 날짜·음수는 칸 없음, 20.1%는 +20.1% 빨강, 오래된 저장값 표시', async () => {
  const { art } = await mounted();
  a.ok(art('R1').querySelector('[data-testid=review-price]')); a.equal(art('R1').querySelector('[data-testid=review-from-low]'), null, '직전 40거래일 없음');
  a.equal(art('R2').querySelector('[data-testid=review-from-low]'), null, 'null 저점');
  for (const t of ['R3', 'R4', 'AGB', 'B200']) { a.equal(art(t).querySelector('[data-testid=review-price]'), null, t); a.equal(art(t).querySelector('[data-testid=review-from-low]'), null, t); }
  const b = art('B201').querySelector('[data-testid=review-from-low]'); a.match(b.textContent, /^\+20\.\d%/); a.notEqual(b.textContent.slice(0, 4), '+20%'); a.equal(b.style.color, 'rgb(183, 28, 28)');
  a.match(art('AGH').querySelector('[data-testid=review-price]').textContent, /12-02 종가 · 시세 미검증 참고 · 오래된 저장값/);
  a.doesNotMatch(art('AGH').textContent, /60일 저점/);
});
test('단계 위치 막대: 판단 보류 중 비율·행동 문구 없이 단계 이름·현재 위치만', async () => {
  const { art, m } = await mounted();
  a.equal(art('BUY1').querySelector('[data-testid=review-ladder-now]').textContent, '바닥 다지기');
  a.equal(art('REB2').querySelector('[data-testid=review-ladder-now]').textContent, '60일선 회복');
  a.equal(art('REB1').querySelector('[data-testid=review-ladder-now]'), null); a.match(art('REB1').querySelector('[data-testid=review-ladder]').textContent, /아직 시작 전\(하락 추세\)/);
  for (const l of m.querySelectorAll('[data-testid=review-ladder]')) a.doesNotMatch(l.textContent, /%|정찰병|가능|매수 대기/);
  a.doesNotMatch(m.textContent, /정찰병|30% 더|예외 정찰/);
});
test('근거·위험은 3줄만 보이고 나머지·점검 기준·출처는 더보기, 관망 카드는 접힘', async () => {
  const { art } = await mounted();
  const b = art('BUY1'), det = b.querySelector('details');
  const outside = [...b.children].filter(x => x.tagName !== 'DETAILS').map(x => x.textContent).join('|');
  a.match(outside, /r1/); a.match(outside, /r3/); a.doesNotMatch(outside, /r4/); a.match(det.textContent, /r4/);
  a.match(det.querySelector('summary').textContent, /더보기 · 근거 더 1 · 출처 1/);
  const wv = art('WAI1'), wout = [...wv.children].filter(x => x.tagName !== 'DETAILS').map(x => x.textContent).join('|');
  a.doesNotMatch(wout, /r1|k1/); a.match(wv.querySelector('summary').textContent, /자세히 보기 · 근거 4 · 위험 2 · 출처 1/);
});
test('정책 유지: 매수 쪽은 판단 보류 배지(초록 매수 검토 없음), 같은 문구 배지 중복 없음, 글자 12px 이상', async () => {
  const { art, m } = await mounted();
  a.match(art('BUY1').querySelector('[data-testid=review-verdict]').textContent, /매수 후보 · 판단 보류/); a.doesNotMatch(m.textContent, /🟢/);
  a.equal(art('WAI1').querySelectorAll('[data-testid=review-consensus]').length, 0); a.equal((art('WAI1').textContent.match(/클로 단독 의견/g) || []).length, 1);
  for (const e of m.querySelectorAll('*')) { const f = e.style.fontSize; if (f) a.ok(parseFloat(f) >= 12, f); }
});
// 지피 CR-CARD-VISUAL-R2-1(12-04 1130): 엄격한 측정 문법만 확정. 조건문·복수·상충·미확인/미확정은 중립.
test('CR-R2-1·R3-1: 자유문 반등 줄은 형식·조건·반례와 무관하게 모두 상승폭 확인 필요(확정 추격 주의·이내 없음)', async () => {
  const L = {
    // CR-R3-1(12-04 1330): 형식이 맞는 자유문도 확정하지 않는다(잘못된 날짜·0원·부정문 반례 포함).
    C1: ['반등 관찰 · 저점 100원(11-06) 대비 +25%(12-03 종가)', 'check'],
    C2: ['반등 관찰 · 저점 $12.5(11-06) 대비 +12.5%(12-03 종가)', 'check'],
    C3: ['반등 관찰 · 저점 100원(11-06) 대비 -3%(12-03 종가)', 'check'],
    N1: ['반등 관찰 · 저점 0원(13-99) 대비 +25%(00-00 종가)', 'check'],
    N2: ['반등 관찰 · 저점 100원(11-06) 대비 +25%(12-03 종가)는 사실이 아님', 'check'],
    K1: ['반등 관찰 · 저점 대비 +25% 상승하면 추격 주의', 'check'],
    K2: ['반등 관찰 · 저점 100원(11-06) 대비 +25%(12-03 종가)이면 추격 주의', 'check'],
    K3: ['반등 관찰 · 저점 100원(11-06) 대비 +25%(12-03 종가) 넘는 경우 추격 주의', 'check'],
    K4: ['반등 관찰 · 저점 100원(11-06) 대비 +10%(12-03 종가) · 저점 90원(11-07) 대비 +25%(12-03 종가)', 'check'],
    K5: ['반등 관찰 · 저점 100원(11-06) 대비 +25%(12-03 종가) · 저점 100원(11-06) 대비 +25%(12-03 종가)', 'check'],
    K6: ['반등 관찰 · 저점 100원(11-06) 대비 +25%(12-03 종가) · 종가 미확정', 'check'],
    K7: ['반등 관찰 · 저점 100원(11-06) 대비 +25%(12-03 종가) · 저점 미확인', 'check'],
    K8: ['반등 관찰 · 저점 대비 +25%(종가)', 'check'],
    K9: ['반등 관찰 · 저점 100원 대비 +25%(12-03 종가)', 'check'],
    K10: ['반등 관찰 · 대비 +25% · 추정 상승', 'check']
  };
  const cards = Object.entries(L).map(([t, [r]]) => card({ ticker: t, name: '문법' + t, verdict: 'buy-review', risks: [r, 'k1'] }));
  for (const k of ['071970', '267260', 'WDC', 'GLW']) cards.push(card({ ticker: 'X' + k, name: '실제' + k, verdict: 'buy-review', risks: [REAL[k], 'k1'] }));
  const { art } = await mounted(null, cards);
  for (const [t, [, want]] of Object.entries(L)) {
    const x = art(t), ch = !!x.querySelector('[data-testid=review-chase]'), ck = !!x.querySelector('[data-testid=review-rise-check]');
    a.equal(ch ? 'chase' : ck ? 'check' : 'within', want, t);
  }
  for (const k of ['071970', '267260', 'WDC', 'GLW']) { const x = art('X' + k); a.equal(x.querySelector('[data-testid=review-chase]'), null, k); a.ok(x.querySelector('[data-testid=review-rise-check]'), k); }
});
// 지피 CR-CARD-VISUAL-R2-2: 표의 색과 글이 같은 기준(실제 >20%면 빨강 + '20% 초과' 명시), 정확히 20%·부동소수 경계는 빨강 아님.
test('CR-R2-2: 60거래일 종가 저점 대비 — 20%·20.01%·20.1%·20.12%·부동소수 경계에서 색과 글 일치', async () => {
  const P = { E20: [120, 100, false], F20: [360, 300, false], F20C: [0.6, 0.5, false], E2001: [120.01, 100, true], E201: [120.1, 100, true], E2012: [120.6, 100.4, true], E1999: [119.99, 100, false] };
  const cards = Object.keys(P).map(t => card({ ticker: t, name: '경계' + t, verdict: 'buy-review' }));
  for (const [t, [p, lo]] of Object.entries(P)) GATE[t] = { stage: 'basing', asOf: '2026-12-02', price: p, low20: lo, lowPrev: lo * 2 };
  const { art } = await mounted(null, cards);
  for (const [t, [p, lo, over]] of Object.entries(P)) {
    const ar = art(t); a.ok(ar, t + " 카드"); const fl = ar.querySelector("[data-testid=review-from-low]"); a.ok(fl, t + " 칸"); const txt = fl.textContent;
    a.equal(fl.style.color, over ? 'rgb(183, 28, 28)' : 'rgb(34, 34, 34)', t);
    a.equal(/20% 초과/.test(txt), over, t + ' 글 ' + txt);
  }
  a.match(art('E2001').querySelector('[data-testid=review-from-low]').textContent, /^\+20\.0% \(20% 초과 · 저점 100원\)$/);
  a.equal(art('E20').querySelector('[data-testid=review-from-low]').textContent, '+20.0% (저점 100원)');
  a.match(art('E2012').querySelector('[data-testid=review-from-low]').textContent, /^\+20\.1% \(20% 초과/);
});
