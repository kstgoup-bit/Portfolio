'use strict';
/* 지피 CR-FX-3: (글자 12px 이상, 흰 배경 대비 7:1 이상 — 기존 제목 남색 #17446b 10.2:1 포함; 등락 값(빨강/파랑)은 4.5:1 이상)
 *  원화 환산 알파 수익률 표 합성 브라우저 확인(360/390/430/1280).
 * 실제 앱(portfolio_v5.html)을 띄우고 외부 요청은 전부 차단, data/fx/usdkrw.json 은 합성 응답(원화 성공·기간 결측·충돌 혼재 → 갱신 실패 → 복구).
 * 지수 이력·평가 기록은 페이지 안 합성 주입(실제 계좌·보유기록·저장소 미사용). 실제 Yahoo/FRED 값·실기기 미검증.
 * 지피 CR-FX-R2-3(12-01): 첫 실패(자료 없음)·성공 뒤 시간 초과(앱 시간 상한을 페이지 안에서 짧게)·늦은 이전 응답 무시·정상 복구·오래된 응답 거부를 폭마다 확인.
 * 실행: node tests/fx-alpha-browser.cjs [앱 폴더=저장소] [산출 폴더=OS 임시]. NODE_PATH 설정 금지. 산출물 커밋 금지. */
const X = require('../has/fx-history.js'), { chromium } = require('playwright'), fs = require('fs'), http = require('http'), os = require('os'), path = require('path');
const root = path.resolve(process.argv[2] || path.join(__dirname, '..')), out = process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(), 'has-fx-browser-'));
const DAY = 86400000, NOW = Date.parse('2026-11-28T01:00:00Z');
const days = (from, n) => Array.from({ length: n }, (_, i) => new Date(Date.parse(from + 'T00:00:00Z') + i * DAY).toISOString().slice(0, 10));
function fxDoc(fetchedAt) {
  const ps = [];
  for (const d of days('2026-05-20', 192)) {
    if (d > '2026-11-27' || d >= (fetchedAt || '2026-11-28').slice(0, 10)) break;   // 관측일 < 수집일(CR-FX-R3-2 읽기 경계)
    if (d >= '2026-10-24' && d <= '2026-10-29') continue;            // 1개월 시작 근처 결측
    if (d === '2026-08-30') ps.push({ d, v: 1500, fred: 1400, check: 'conflict' });   // 3개월 시작일 충돌
    else ps.push({ d, v: 1400 + (d > '2026-11-01' ? 30 : 0), fred: 1400 + (d > '2026-11-01' ? 30 : 0), check: 'ok' });
  }
  ps[ps.length - 1] = { d: ps[ps.length - 1].d, v: 1431, check: 'unchecked' };
  const st = X.sourceStats(ps), src = (k) => ({ name: X.SOURCES[k].name, url: X.SOURCES[k].url, status: 'ok', latest: st[k].latest, retained: 0 });   // 고정 출처 식별값(요청은 하지 않음)
  return { version: 1, pair: 'USDKRW', unit: 'KRW per 1 USD', fetchedAt: fetchedAt || '2026-11-28T00:00:00.000Z', sources: { yahoo: src('yahoo'), fred: src('fred') }, tolerance: 0.01, verification: 'unverified', points: ps };
}
(async () => {
  const server = http.createServer((req, res) => { const file = path.join(root, decodeURIComponent(req.url.split('?')[0])); if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.statusCode = 404; res.end(); return; } const ext = path.extname(file); res.setHeader('Content-Type', ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript' : ext === '.css' ? 'text/css' : 'application/octet-stream'); fs.createReadStream(file).pipe(res); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch(), results = [];
  try {
    for (const width of [360, 390, 430, 1280]) {
      const ctx = await browser.newContext({ viewport: { width, height: width > 1000 ? 900 : 800 }, serviceWorkers: 'block' }), errors = [], blocked = [];
      let fxMode = 'fail', fxHits = 0, release = null;
      await ctx.route('**/*', (r) => {
        const u = new URL(r.request().url());
        if (u.hostname !== '127.0.0.1') { blocked.push(u.hostname); return r.abort(); }
        if (u.pathname === '/data/fx/usdkrw.json') {
          fxHits++;
          if (fxMode === 'hang') return new Promise((res) => { release = () => res(r.fulfill({ contentType: 'application/json', body: JSON.stringify(fxDoc('2026-11-28T00:30:00.000Z')) }).catch(() => {})); });
          if (fxMode === 'old') return r.fulfill({ contentType: 'application/json', body: JSON.stringify(fxDoc('2026-11-27T00:00:00.000Z')) });
          return fxMode === 'good' ? r.fulfill({ contentType: 'application/json', body: JSON.stringify(fxDoc()) }) : r.fulfill({ status: 503, body: '' });
        }
        if (u.pathname.startsWith('/data/') || u.pathname.startsWith('/reviews/')) return r.fulfill({ status: 404, body: '' });
        return r.continue();
      });
      await ctx.addInitScript((now) => { const D = Date; class F extends D { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } } window.Date = F; }, NOW);
      const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(base + '/portfolio_v5.html'); await page.waitForLoadState('load');
      await page.waitForFunction(() => !!window.HASFxHistory && !!window.HASReturnAssessment && !!window.HASSnapshotPolicy, null, { timeout: 15000 });
      // 합성 주입: 지수 관측 = 요청 시각 UTC 날짜, 평가 기록 = 합성 1종목(해외)
      await page.evaluate((now) => {
        const DAY = 86400000;
        window.HASBenchmarkHistory = Object.assign({}, window.HASBenchmarkHistory, { selectPointAtOrBefore: (h, id, ts) => { const d = new Date(ts).toISOString().slice(0, 10), n = Math.round((Date.parse(d + 'T00:00:00Z') - Date.parse('2020-01-01T00:00:00Z')) / DAY); return { ok: true, date: d, point: { close: id === 'QQQ' ? 100 + n * 0.02 : 100 + n * 0.01 } }; } });
        _benchState = { ok: true, series: {} };
        const S = (ts, price) => window.HASSnapshotPolicy.evaluate({ key: 'ov', now: ts, accounts: { ov: [{ id: 1, ticker: 'SYN', quantity: 10, currentPrice: price, avgPrice: 80 }] }, freshPrice: { 'US:SYN': true }, quoteMeta: { 'US:SYN': ts - 1, FX: ts - 1 }, quoteValues: { 'US:SYN': price, FX: 1400 }, fx: 1400 }).snapshot;
        snapshots.ov = [200, 180, 90, 30, 7].map((d) => S(now - d * DAY, 100 + d / 10)); const cur = S(now, 120);
        window.snapshotEvaluation = () => ({ ok: true, snapshot: cur });
        window.getBenchDataLatestLabel = () => ({ text: '합성 관측일', source: '합성 출처' }); window.getBenchFetchTimeLabel = () => ({ text: '합성 수신' });
        const box = document.createElement('div'); box.id = 'fxBox'; box.style.cssText = 'position:fixed;inset:0;overflow:auto;background:#fff;z-index:2147483647;padding:12px 16px;box-sizing:border-box';
        const t = document.createElement('div'); t.id = 'fxTable'; box.appendChild(t); document.body.appendChild(box);
        window.renderAllReturnsTables = () => { renderReturnsTable('ov', 'fxTable'); };
        renderReturnsTable('ov', 'fxTable');
      }, NOW);
      // 첫 실패: 자료 없이 실패해도 수동 다시 그리기 없이 표에 실패 표시(CR-FX-R2-3)
      await page.waitForFunction(() => /환율 자료 없음 \(불러오기 실패/.test(document.getElementById('fxTable').textContent), null, { timeout: 10000 });
      const firstFail = await page.evaluate(() => document.getElementById('fxTable').textContent);
      fxMode = 'good'; await page.evaluate(() => { _fxState.at = 0; fxHistoryParsed(); });
      await page.waitForFunction(() => /원화 환산\)/.test(document.getElementById('fxTable').textContent), null, { timeout: 10000 });
      const read = () => page.evaluate(() => {
        const el = document.getElementById('fxTable'); el.querySelectorAll('details').forEach((d) => { d.open = true; });
        const text = el.innerText, small = [], light = [];
        el.querySelectorAll('*').forEach((e) => { if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return; const cs = getComputedStyle(e); if (parseFloat(cs.fontSize) < 12) small.push(e.textContent.slice(0, 30)); const m = /rgb\((\d+), (\d+), (\d+)\)/.exec(cs.color); if (m) { const L = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }, lum = 0.2126 * L(+m[1]) + 0.7152 * L(+m[2]) + 0.0722 * L(+m[3]), ratio = 1.05 / (lum + 0.05); if (ratio < (e.tagName === 'STRONG' ? 4.5 : 7)) light.push(cs.color + ' ' + ratio.toFixed(1) + ' ' + e.textContent.slice(0, 20)); } });
        const sec = (h) => { const i = text.indexOf(h); return i < 0 ? '' : text.slice(i, i + 2500); };
        return { text, bench: sec('해외 ETF 관측 수익률'), overflow: document.getElementById('fxBox').scrollWidth > document.getElementById('fxBox').clientWidth || document.documentElement.scrollWidth > innerWidth, small, light };
      });
      const good = await read();
      await page.screenshot({ path: path.join(out, 'fx-good-' + width + '.png') });
      fxMode = 'fail'; await page.evaluate(() => { _fxState.at = 0; fxHistoryParsed(); });
      await page.waitForFunction(() => /최근 갱신 실패/.test(document.getElementById('fxTable').textContent), null, { timeout: 10000 });
      const failed = await read();
      await page.screenshot({ path: path.join(out, 'fx-refresh-failed-' + width + '.png') });
      fxMode = 'good'; await page.evaluate(() => { _fxState.at = 0; fxHistoryParsed(); });
      await page.waitForFunction(() => !/최근 갱신 실패/.test(document.getElementById('fxTable').textContent), null, { timeout: 10000 });
      const recovered = await read();
      // 성공 뒤 시간 초과(상한 300ms로 단축) → 즉시 실패 표시, 늦게 온 이전 실행 응답은 무시
      fxMode = 'hang'; await page.evaluate(() => { FX_TIMEOUT_MS = 300; _fxState.at = 0; fxHistoryParsed(); });
      await page.waitForFunction(() => /시간 초과\) — 이전 자료 사용 중/.test(document.getElementById('fxTable').textContent), null, { timeout: 10000 });
      const timedOut = await read();
      for (let i = 0; i < 50 && !release; i++) await page.waitForTimeout(20);
      const hadLate = !!release; if (release) release(); await page.waitForTimeout(400);
      const late = await page.evaluate(() => ({ at: _fxState.doc.fetchedAt, text: document.getElementById('fxTable').innerText }));
      // 오래된 응답 → 쓰지 않고 이전 자료 유지 + 경고
      fxMode = 'old'; await page.evaluate(() => { FX_TIMEOUT_MS = 15000; _fxState.at = 0; fxHistoryParsed(); });
      await page.waitForFunction(() => /근거가 줄어든 자료\) — 이전 자료 사용 중/.test(document.getElementById('fxTable').textContent), null, { timeout: 10000 });
      const stale = await read(), staleAt = await page.evaluate(() => _fxState.doc.fetchedAt);
      const checks = {
        heading: /해외 ETF 관측 수익률 \(원화 환산\)/.test(good.text) && !/관측 수익률 \(USD\)/.test(good.text),
        week: /1주: \+[\d.]+% \(미검증 참고값\)/.test(good.text),
        monthHeld: /1개월: 계산 안 함[^\n]*지수 관측일 근처 환율 없음/.test(good.bench),
        quarterHeld: /3개월: 계산 안 함[^\n]*환율 출처 간 1% 넘는 차이/.test(good.bench),
        halfOk: /6개월: [+-][\d.]+% \(미검증 참고값\)[^\n]*기준 통화 원화\(달러 지수 환산\)/.test(good.bench),
        alphaMonthHeld: /같은 통화·기간의 참고 알파[\s\S]*1개월: 계산 안 함/.test(good.text),
        status: /환율 자료 수집 2026\.11\.28 \d\d:\d\d · 최근 관측일 2026-11-27 · 연준 대조 최근 2026-11-26/.test(good.text),
        failWarn: /최근 갱신 실패\(/.test(failed.text) && /환율 최근 갱신 실패 · 이전 자료 사용 중/.test(failed.bench),
        recovered: !/갱신 실패/.test(recovered.text) && /1주: \+[\d.]+% \(미검증 참고값\)/.test(recovered.text),
        firstFail: /환율 자료 없음 \(불러오기 실패 [^)]*응답 실패\)/.test(firstFail),
        timeoutWarn: /최근 갱신 실패\([^)]*시간 초과\)/.test(timedOut.text) && /환율 최근 갱신 실패 · 이전 자료 사용 중/.test(timedOut.bench),
        lateIgnored: hadLate && late.at === '2026-11-28T00:00:00.000Z' && /시간 초과\)/.test(late.text),
        staleRejected: staleAt === '2026-11-28T00:00:00.000Z' && /1주: \+[\d.]+% \(미검증 참고값\)/.test(stale.text),
        noEngCode: ![good, failed, recovered, timedOut, stale].some((x) => /\b(fx|benchmark)-[a-z-]+\b/.test(x.text)),
        noOverflow: ![good, failed, recovered, timedOut, stale].some((x) => x.overflow),
        font12: ![good, failed, recovered, timedOut, stale].some((x) => x.small.length),
        dark333: ![good, failed, recovered, timedOut, stale].some((x) => x.light.length)
      };
      results.push({ width, checks, errors, blockedHosts: [...new Set(blocked)], fxHits, small: good.small.slice(0, 5), light: good.light.slice(0, 5), sample: good.bench.slice(0, 600) });
      await ctx.close();
    }
  } finally { await browser.close(); server.close(); }
  fs.writeFileSync(path.join(out, 'fx-browser-results.json'), JSON.stringify(results, null, 2));
  const fail = results.filter((x) => Object.values(x.checks).some((v) => !v) || x.errors.length);
  console.log(JSON.stringify({ out, widths: results.map((x) => x.width), fail: fail.map((x) => ({ width: x.width, bad: Object.keys(x.checks).filter((k) => !x.checks[k]), errors: x.errors.slice(0, 3), small: x.small, light: x.light })) }));
  if (fail.length) process.exitCode = 1;
})().catch((e) => { console.error(e); process.exitCode = 1; });
