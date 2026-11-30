'use strict';
/* 지피 CR-FIN-INTEGRATE-R1: fin 통합 후 전체 앱(portfolio_v5.html) 합성 브라우저 확인(360/390/430/1280).
 * 외부 요청 전부 차단, reviews/·data/fundamentals/ 는 합성 응답(저장소의 실제 파일 미사용), 새 브라우저 저장소에 합성 비밀번호·합성 보유 2종목만.
 * 실행: node tests/fin-integrate-fullapp-browser.cjs [앱 폴더=저장소] [산출 폴더=OS 임시]. NODE_PATH 설정 금지. 산출물 커밋 금지. */
const { chromium } = require('playwright'), fs = require('fs'), http = require('http'), os = require('os'), path = require('path');
const root = path.resolve(process.argv[2] || path.join(__dirname, '..')), out = process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), 'has-fin-fullapp-'));
const NOW = Date.now(), iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, '.000Z');
const yrs = (n) => Array.from({ length: n }, (_, i) => { const y = 2025 - i; return { end: y + '-12-31', filed: (y + 1) + '-02-10', revenue: 1e9 + i, operatingIncome: 2e8, netIncome: 1.5e8, ocf: 1.8e8, capex: 0.6e8, interest: 1e6, equity: 9e8, cash: 3e8, debt: 1e8, sources: {}, conflicts: [] }; });
const rec = (t, o) => Object.assign({ version: 1, ticker: t, cik: '1', fetchedAt: iso(NOW - 3600000), source: 'x', verification: 'unverified', normalized: { ok: true, version: 'has-fundamental-v1', financial: false, cik: '1', name: t, ticker: t, years: yrs(5) } }, o || {});
const weak = rec('WWW'); weak.normalized.years.forEach((y) => { y.netIncome = -1e8; y.operatingIncome = -1e8; y.ocf = -2e8; y.equity = -1e8; });
const FUND = { AAA: rec('AAA'), WWW: weak, OLD: rec('OLD', { fetchedAt: iso(NOW - 6 * 86400000) }), AGR: rec('AGR') };
const card = (t, v, o) => Object.assign({ ticker: t, market: 'US', name: t + ' Co', verdict: v, headline: '합성 ' + t, reasons: ['합성 근거'], risks: ['합성 반론'], sources: [{ title: 's', url: 'https://example.com/' }] }, o || {});
const today = new Date(NOW + 9 * 3600000).toISOString().slice(0, 10), rat = today + 'T07:10:00+09:00';
const agr = card('AGR', 'buy-review', { consensus: { status: 'agreed', review: 'GPT-REVIEW-ai-review-' + today.replace(/-/g, '') + '-0730.md', date: today, ticker: 'AGR', market: 'US', verdict: 'buy-review' } });
const DOC = { v: 1, reviewedAt: rat, reviewer: 'Claude', notice: 'AI 검토 의견이며 투자 자문이 아닙니다.', cards: [card('AAA', 'buy-review', { rank: 1 }), card('WWW', 'buy-review', { rank: 2 }), card('OLD', 'add-review', { rank: 3 }), card('NOD', 'buy-review', { rank: 4 }), card('ERR', 'buy-review', { rank: 5 }), agr, card('HLD', 'wait')] };
const HOLD = { v: 1, reviewedAt: rat, reviewer: 'Claude', notice: 'AI 검토 의견이며 투자 자문이 아닙니다.', cards: [card('AAA', 'add-review'), card('WWW', 'hold-long')] };
(async () => {
  const server = http.createServer((req, res) => { const file = path.join(root, decodeURIComponent(req.url.split('?')[0])); if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.statusCode = 404; res.end(); return; } const ext = path.extname(file); res.setHeader('Content-Type', ext === '.js' ? 'application/javascript' : ext === '.json' ? 'application/json' : ext === '.html' ? 'text/html; charset=utf-8' : 'application/octet-stream'); res.end(fs.readFileSync(file)); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch(), results = [];
  try {
    for (const width of [360, 390, 430, 1280]) {
      const ctx = await browser.newContext({ viewport: { width, height: width > 1000 ? 900 : 800 }, serviceWorkers: 'block' }), errors = [], blocked = [], fins = [];
      await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (u.hostname !== '127.0.0.1') { blocked.push(u.hostname); return r.abort(); }
        if (u.pathname === '/reviews/latest.json') return r.fulfill({ contentType: 'application/json', body: JSON.stringify(DOC) });
        if (u.pathname === '/reviews/holdings-latest.json') return r.fulfill({ contentType: 'application/json', body: JSON.stringify(HOLD) });
        if (u.pathname.startsWith('/reviews/')) return r.fulfill({ status: 404, body: '' });
        const m = /^\/data\/fundamentals\/([A-Z]+)\.json$/.exec(u.pathname);
        if (m) { fins.push(m[1]); if (m[1] === 'ERR') return r.abort(); return FUND[m[1]] ? r.fulfill({ contentType: 'application/json', body: JSON.stringify(FUND[m[1]]) }) : r.fulfill({ status: 404, body: '' }); }
        if (u.pathname.startsWith('/data/')) return r.fulfill({ status: 404, body: '' });
        return r.continue();
      });
      await ctx.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('v5_pw', 'synthetic-pw-1234'); localStorage.setItem('v5_dom', JSON.stringify([{ id: 1, name: '합성 국내', ticker: 'SYN001', quantity: 10, avgPrice: 100, currentPrice: 110 }])); localStorage.setItem('v5_ov', JSON.stringify([{ id: 2, name: '합성 미국', ticker: 'AAA', quantity: 5, avgPrice: 90, currentPrice: 95 }])); } });
      const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(base + '/portfolio_v5.html'); await page.waitForLoadState('load');
      const atLoad = await page.evaluate(() => ({ htmlHasFin: [...document.scripts].some((s) => /fin-panel|review-fin-gate/.test(s.src) && !s.hasAttribute('data-fin-src')), finTags: document.querySelectorAll('script[data-fin-src]').length }));
      await page.fill('#lockInput', 'synthetic-pw-1234'); await page.click('#lockBtn'); await page.waitForTimeout(2500);
      const home = await page.evaluate(() => ({ lock: document.getElementById('lockScreen').style.display, overflow: document.documentElement.scrollWidth > innerWidth, bodyLen: document.body.innerText.length }));
      await page.screenshot({ path: path.join(out, 'fullapp-home-' + width + '.png') });
      const before = await page.evaluate(() => ({ finTags: document.querySelectorAll('script[data-fin-src]').length, panel: !!window.HASFinPanel, gate: !!window.HASReviewFinGate, rc: !!window.HASReviewCards, overflow: document.documentElement.scrollWidth > innerWidth }));
      await page.evaluate(() => window.HASReviewCards.open());
      await page.waitForFunction(() => document.querySelectorAll('[data-testid=review-cards] [data-testid=fin-gate]').length >= 3 && document.querySelectorAll('[data-testid=review-cards] [data-testid=fin-panel]').length >= 6, null, { timeout: 15000 });
      await page.waitForTimeout(500);
      const info = await page.evaluate(() => {
        const box = document.querySelector('[data-testid=review-cards]'), arts = [...box.querySelectorAll('article')];
        const by = (t) => arts.find((x) => x.textContent.includes('(' + t + ')'));
        const txt = (t, sel) => { const a = by(t); const e = a && a.querySelector(sel); return e ? e.textContent : null; };
        const small = [], light = []; box.querySelectorAll('[data-testid^=fin] *, [data-testid^=fin]').forEach((e) => { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return; const cs = getComputedStyle(e); if (parseFloat(cs.fontSize) < 12) small.push(e.textContent.slice(0, 20)); const m = cs.color.match(/\d+/g).map(Number); if (Math.max(...m.slice(0, 3)) > 0x33 && m[0] === m[1] && m[1] === m[2]) light.push(cs.color); });
        const gates = [...box.querySelectorAll('[data-testid=fin-gate]')].map((g) => g.textContent);
        return { finTags: document.querySelectorAll('script[data-fin-src]').length, overflow: document.documentElement.scrollWidth > innerWidth, sw: document.documentElement.scrollWidth, iw: innerWidth,
          AAA: txt('AAA', '[data-testid=fin-panel]'), WWW: txt('WWW', '[data-testid=fin-panel]'), OLD: txt('OLD', '[data-testid=fin-panel]'), NOD: txt('NOD', '[data-testid=fin-panel]'), ERR: txt('ERR', '[data-testid=fin-panel]'), AGR: txt('AGR', '[data-testid=fin-panel]'), HLD: txt('HLD', '[data-testid=fin-panel]'),
          labels: arts.map((a) => a.firstChild.textContent), gates, released: gates.some((g) => /해제 조건 충족/.test(g)), engCode: gates.some((g) => /\b[a-z]+(-[a-z]+){1,}\b/.test(g)), small, light, gateFont: gates.length ? getComputedStyle(box.querySelector('[data-testid=fin-gate]')).fontSize : null };
      });
      await page.screenshot({ path: path.join(out, 'fullapp-fear-' + width + '.png'), fullPage: false });
      await page.evaluate(() => document.querySelector('[data-testid=review-cards] [data-testid=fin-panel]').scrollIntoView({ block: 'start' }));
      await page.screenshot({ path: path.join(out, 'fullapp-fin-' + width + '.png') });
      // 보유종목 팝업
      await page.evaluate(() => window.HASReviewCards.openHoldings());
      await page.waitForFunction(() => { const p = document.getElementById('hasHoldReview'); return p && p.querySelector('[data-testid=fin-gate]'); }, null, { timeout: 10000 });
      const pop = await page.evaluate(() => { const p = document.getElementById('hasHoldReview'); return { text: p.querySelector('[data-testid=fin-gate]').textContent, overflow: document.documentElement.scrollWidth > innerWidth, panelOverflow: [...p.querySelectorAll('*')].some((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'visible' && e.clientWidth > 0 && e.getBoundingClientRect().right > innerWidth + 1) }; });
      await page.screenshot({ path: path.join(out, 'fullapp-hold-' + width + '.png') });
      const store = await page.evaluate(() => Object.keys(localStorage));
      results.push({ width, atLoad, home, before, info, pop, errors, blockedHosts: [...new Set(blocked)], finFetched: [...new Set(fins)], storageKeys: store });
      await ctx.close();
    }
  } finally { await browser.close(); server.close(); }
  fs.writeFileSync(path.join(out, 'fullapp-results.json'), JSON.stringify(results, null, 2));
  const fail = results.filter((x) => x.atLoad.htmlHasFin || x.home.lock !== 'none' || x.home.overflow || x.info.overflow || x.info.released || x.info.engCode || x.info.small.length || x.info.light.length || x.info.gates.length !== 4 || x.pop.overflow || x.pop.panelOverflow || !/판단 보류 유지/.test(x.pop.text) || x.errors.length || x.info.HLD !== null || !/자료 없음/.test(x.info.NOD) || !/읽지 못함/.test(x.info.ERR) || !/과거 참고/.test(x.info.OLD) || !/재무 취약/.test(x.info.gates[1]));
  console.log(JSON.stringify({ out, widths: results.map((x) => x.width), fail: fail.map((x) => x.width) }));
  if (fail.length) process.exitCode = 1;
})().catch((e) => { console.error(e); process.exitCode = 1; });
