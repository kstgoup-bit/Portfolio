'use strict';
// 카드 보기 개편(순태씨 2026-12-03 시안 승인 '국내 미국 카드 모두 시안처럼'): 판단 색 띠·배지, 숫자 표, 단계 위치 막대,
// 근거·위험 3줄 + 더보기, 관망 카드 접기, 반등 관찰 표시. 판단·합의·판단 보류(D4·CR-A1) 정책은 그대로인지 함께 확인. 합성 자료만.
const test = require('node:test'), a = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { JSDOM } = require('jsdom');
const SRC = fs.readFileSync(path.join(__dirname, '../has/review-cards.js'), 'utf8');
const card = (o) => Object.assign({ market: 'KR', headline: 'h', reasons: ['r1', 'r2', 'r3', 'r4'], risks: ['k1', 'k2'], sources: [{ title: 's', url: 'https://example.test/s' }] }, o);
const REB = '반등 관찰(곡소리 Top10 이탈 12-03, 가격 반등·기업가치 악화 아님) · 저점 342,500원(11-06) 대비 +71%(12-03 종가) · 신규 매수는 추격 주의(저점 대비 +20% 초과)';
const REB_OK = '반등 관찰(곡소리 Top10 이탈 12-03, 가격 반등·기업가치 악화 아님) · 저점 100원(11-06) 대비 +12%(12-03 종가) · 저점 대비 +20% 이내';
const CARDS = [
  card({ ticker: 'BUY1', name: '매수1', verdict: 'buy-review', rank: 1 }),
  card({ ticker: 'REB1', name: '반등1', verdict: 'buy-review', rank: 2, risks: [REB, 'k1', 'k2', 'k3', 'k4'] }),
  card({ ticker: 'REB2', name: '반등2', verdict: 'buy-review', rank: 3, risks: [REB_OK, 'k1'] }),
  card({ ticker: 'WAI1', name: '관망1', verdict: 'wait', risks: [REB, 'k1'] }),
  card({ ticker: 'HLD1', name: '장기1', verdict: 'hold-long' })
];
const GATE = { BUY1: { stage: 'basing', asOf: '2026-12-02', price: 120, low20: 100, lowPrev: 110, ma20: 1, ma60: 1, slope20: 1, slope60: 1 }, REB1: { stage: 'falling', asOf: '2026-12-02', price: 50, low20: 60, lowPrev: 70 }, REB2: { stage: 'stage3', asOf: '2026-12-02', price: 10 }, HLD1: { stage: 'unknown' } };
function setup() {
  const dom = new JSDOM('<!doctype html><body><section id="m"></section></body>', { url: 'https://example.test/', runScripts: 'outside-only' });
  const w = dom.window;
  w.fetch = (u) => Promise.resolve({ ok: !/holdings|fear-us/.test(u), json: () => Promise.resolve({ v: 1, reviewedAt: '2026-12-03T07:50:00+09:00', reviewer: 'Claude', notice: '투자 자문이 아닙니다.', cards: JSON.parse(JSON.stringify(CARDS)) }) });
  w.HASChartGate = { cached: (m, t) => GATE[t] || null, describe: (r) => ({ label: '실제 문구 정찰병 10% 가능', color: '#1b5e20', detail: r.asOf ? r.asOf + ' 종가 기준' : '' }), fresh: () => true, load: () => Promise.resolve() };
  w.eval(SRC); return w;
}
const tick = () => new Promise(r => setTimeout(r, 20));
async function mounted() { const w = setup(), m = w.document.getElementById('m'); w.HASReviewCards.mount(m); await tick(); await tick(); return { w, m, art: (t) => [...m.querySelectorAll('article')].find(x => x.textContent.includes('(' + t + ')')) }; }

test('판단 색 띠·순위 배지: 매수 후보 초록, 반등 관찰 보라, 관망 주황, 장기보유 파랑', async () => {
  const { art } = await mounted();
  a.equal(art('BUY1').style.borderLeftColor, 'rgb(27, 94, 32)'); a.equal(art('REB1').style.borderLeftColor, 'rgb(91, 42, 134)');
  a.equal(art('WAI1').style.borderLeftColor, 'rgb(199, 119, 0)'); a.equal(art('HLD1').style.borderLeftColor, 'rgb(13, 71, 161)');
  a.equal(art('BUY1').querySelector('[data-testid=review-rank]').textContent, '1순위'); a.equal(art('WAI1').querySelector('[data-testid=review-rank]'), null);
});
test('반등 관찰: buy·add의 risks 맨 앞 줄만, +20% 초과면 추격 주의 배지, 줄은 위험 목록에서 빠지고 경고 상자로', async () => {
  const { art } = await mounted();
  a.ok(art('REB1').querySelector('[data-testid=review-rebound]')); a.ok(art('REB1').querySelector('[data-testid=review-chase]'));
  a.equal(art('REB1').querySelector('[data-testid=review-rebound-line]').textContent, '⚠ ' + REB);
  a.equal(art('REB1').textContent.split(REB).length - 1, 1, '반등 줄은 한 번만');
  a.ok(art('REB2').querySelector('[data-testid=review-rebound]')); a.equal(art('REB2').querySelector('[data-testid=review-chase]'), null, '20% 이내는 추격 주의 없음');
  a.equal(art('WAI1').querySelector('[data-testid=review-rebound]'), null, '관망 카드는 반등 관찰 아님'); a.equal(art('BUY1').querySelector('[data-testid=review-rebound]'), null);
});
test('숫자 표: 종가·60일 저점 대비(+20% 초과 빨강)·차트 관문 중립 문구', async () => {
  const { art } = await mounted();
  const fl = art('BUY1').querySelector('[data-testid=review-from-low]'); a.equal(fl.textContent, '+20% (저점 100원)'); a.equal(fl.style.color, 'rgb(34, 34, 34)');
  a.match(art('BUY1').querySelector('[data-testid=review-table]').textContent, /종가120원 \(12-02\)/);
  const g = art('BUY1').querySelector('[data-testid=review-gate]'); a.equal(g.textContent, '바닥 다지기 · 타이밍 참고(판단 보류)'); a.equal(g.style.color, 'rgb(51, 51, 51)');
  a.match(art('REB1').querySelector('[data-testid=review-from-low]').textContent, /^-17%/);
  a.equal(art('REB2').querySelector('[data-testid=review-from-low]'), null, '저점 자료 없으면 칸 없음');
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
