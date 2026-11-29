'use strict';
// tools/fetch-sec-facts.cjs를 가짜 fetch·임시 폴더로 시험. 실제 SEC 접속 없음(no-network 훅이 막음).
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path');
const {run,readTickers,GAP_MS}=require('../tools/fetch-sec-facts.cjs'),F=require('../has/fundamental-filter.js');
const UA='HAS-portfolio test@example.invalid';
const MAP={0:{cik_str:111,ticker:'AAA',title:'A'},1:{cik_str:222,ticker:'BBB',title:'B'},2:{cik_str:333,ticker:'CCC',title:'C'}};
function facts(cik){const rows=[];for(let y=2021;y<=2025;y++)rows.push({start:y+'-01-01',end:y+'-12-31',val:1,filed:(y+1)+'-02-10',form:'10-K',fp:'FY',accn:'a'+y});
 const mk=v=>({units:{USD:rows.map(r=>({...r,val:v+(+r.end.slice(0,4)-2000)}))}});return {cik,entityName:'Test Co',facts:{'us-gaap':{NetIncomeLoss:mk(1e8),Revenues:mk(1e9)}}};}
function env(o){o=o||{};const calls=[];const fetchFn=async(url,opt)=>{calls.push({url,opt,t:o.clock?o.clock.t:0});
  const send=(s,b)=>({status:s,text:async()=>typeof b==='string'?b:JSON.stringify(b)});
  if(/company_tickers/.test(url))return o.mapStatus?send(o.mapStatus,'<html>'):send(200,MAP);
  const c=+/CIK(\d{10})/.exec(url)[1];if(o.status&&o.status(c))return send(o.status(c),'<html>Request Rate Threshold Exceeded</html>');
  return send(200,facts(o.cikOf?o.cikOf(c):c));};
 const clock={t:0},sleeps=[];return {calls,fetchFn,sleeps,sleep:async ms=>{sleeps.push(ms);}};}
const tmp=()=>fs.mkdtempSync(path.join(os.tmpdir(),'sec-'));
const NOW=new Date('2026-11-26T21:17:00Z');
test('정상: 종목별 파일·index 기록, 표준 normalize 결과, 원본 companyfacts 저장 안 함',async()=>{const e=env(),d=tmp();const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA','BBB'],ua:UA,now:NOW,sleep:e.sleep});assert.equal(r.ok,true);
 const a=JSON.parse(fs.readFileSync(path.join(d,'AAA.json'),'utf8'));assert.equal(a.ticker,'AAA');assert.equal(a.cik,'111');assert.equal(F.validNormalized(a.normalized),true);assert.equal(a.normalized.years.length,5);assert.equal(a.verification,'unverified');assert.ok(!('facts' in a)&&!JSON.stringify(a).includes('"facts"')&&!JSON.stringify(a).includes('us-gaap'));
 const idx=JSON.parse(fs.readFileSync(path.join(d,'index.json'),'utf8'));assert.equal(idx.items.AAA.ok,true);assert.equal(idx.items.AAA.asOf,'2025-12-31');assert.equal(idx.halted,null);assert.ok(fs.statSync(path.join(d,'AAA.json')).size<20000);});
test('요청 주소·헤더: SEC 두 호스트만, User-Agent 선언, 리다이렉트 안 따라감, 요청 사이 300ms 대기',async()=>{const e=env(),d=tmp();await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA','BBB'],ua:UA,now:NOW,sleep:e.sleep});
 assert.ok(e.calls.every(c=>/^https:\/\/(www\.sec\.gov\/files\/company_tickers\.json|data\.sec\.gov\/api\/xbrl\/companyfacts\/CIK\d{10}\.json)$/.test(c.url)&&c.opt.headers['User-Agent']===UA&&c.opt.redirect==='manual'));assert.deepEqual(e.sleeps,[GAP_MS,GAP_MS]);assert.ok(GAP_MS>=250);});
test('403·429가 나오면 남은 종목 요청 0건·재시도 없음·실패로 끝, 기존 성공 파일은 그대로',async()=>{for(const code of [403,429]){const d=tmp();fs.writeFileSync(path.join(d,'BBB.json'),'{"keep":true}');const e=env({status:c=>c===111?code:0});const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA','BBB','CCC'],ua:UA,now:NOW,sleep:e.sleep});assert.equal(r.ok,false);assert.equal(r.reason,'sec-http-'+code);
 assert.equal(e.calls.length,2);assert.equal(fs.readFileSync(path.join(d,'BBB.json'),'utf8'),'{"keep":true}');assert.equal(fs.existsSync(path.join(d,'AAA.json')),false);const idx=JSON.parse(fs.readFileSync(path.join(d,'index.json'),'utf8'));assert.equal(idx.halted,'sec-http-'+code);assert.equal(idx.items.CCC.reason,'sec-http-'+code);}});
test('티커 지도 요청이 403이면 종목 요청 0건',async()=>{const e=env({mapStatus:403}),d=tmp();const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW,sleep:e.sleep});assert.equal(r.ok,false);assert.equal(r.reason,'sec-http-403');assert.equal(e.calls.length,1);});
test('모르는 티커·다른 CIK·500 오류는 그 종목만 실패, 나머지 계속',async()=>{const e=env({cikOf:c=>c===222?999:c,status:c=>c===333?500:0}),d=tmp();const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA','BBB','CCC','ZZZ'],ua:UA,now:NOW,sleep:e.sleep});assert.equal(r.ok,true);assert.equal(r.items.AAA.ok,true);assert.equal(r.items.BBB.reason,'sec-cik-mismatch');assert.equal(r.items.CCC.reason,'sec-http-500');assert.equal(r.items.ZZZ.reason,'unknown-ticker');assert.equal(fs.existsSync(path.join(d,'BBB.json')),false);});
test('연락처(User-Agent) 없음·형식 불량이면 요청 0건, 연락처는 출력·저장되지 않음',async()=>{for(const ua of [undefined,'',' ','short','no-at-sign-here-long-enough','a@b.c\nX: y']){const e=env(),d=tmp();const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua,now:NOW,sleep:e.sleep});assert.equal(r.ok,false);assert.equal(e.calls.length,0);}
 const logs=[],e=env(),d=tmp();await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW,sleep:e.sleep,log:m=>logs.push(m)});assert.ok(!logs.join('\n').includes('example.invalid'));for(const f of fs.readdirSync(d))assert.ok(!fs.readFileSync(path.join(d,f),'utf8').includes('example.invalid'),f);});
test('종목 목록 검증: 형식·개수·중복',()=>{const d=tmp(),f=p=>{fs.writeFileSync(path.join(d,'t.json'),JSON.stringify(p));return path.join(d,'t.json');};assert.deepEqual(readTickers(f({tickers:['A','A','B']})),['A','B']);for(const bad of [{},{tickers:[]},{tickers:['a']},{tickers:['AAAAAA']},{tickers:['A;B']},{tickers:[1]},{tickers:Array.from({length:41},(_,i)=>'A'+String.fromCharCode(65+i%26))}])assert.throws(()=>readTickers(f(bad)));});
test('저장소의 실제 종목 목록은 유효하고 보유 종목 전용 목록이 아님(곡소리 후보 목록과 일치)',()=>{const t=readTickers(path.join(__dirname,'..','data','fundamentals','tickers.json')),fear=JSON.parse(fs.readFileSync(path.join(__dirname,'..','reviews','fear-us-latest.json'),'utf8')).cards.map(c=>c.ticker);for(const x of t)assert.ok(fear.includes(x),x+' 는 곡소리 후보 목록에 없음');});
test('워크플로: 비밀값은 env로만, 쓰기 권한은 contents 하나, data/fundamentals만 커밋, 앱 코드 경로 변경 없음',()=>{const y=fs.readFileSync(path.join(__dirname,'..','.github/workflows/sec-fundamentals.yml'),'utf8');assert.match(y,/SEC_USER_AGENT: \$\{\{ secrets\.SEC_USER_AGENT \}\}/);assert.match(y,/permissions:\s*\n\s*contents: write/);assert.ok(!/pull_request|pull_request_target|issues:|packages:|id-token/.test(y));assert.match(y,/git add data\/fundamentals\n/);assert.ok(!/echo .*SEC_USER_AGENT|\$SEC_USER_AGENT/.test(y));assert.match(y,/workflow_dispatch/);assert.match(y,/timeout-minutes/);});
test('스크립트에 키·연락처·다른 접속 대상이 없음',()=>{const s=fs.readFileSync(path.join(__dirname,'..','tools/fetch-sec-facts.cjs'),'utf8');const urls=[...s.matchAll(/https?:\/\/[^\s'"`)]+/g)].map(m=>m[0]).filter(u=>!/^https:\/\/(www|data)\.sec\.gov/.test(u));assert.deepEqual(urls,[]);assert.ok(!/@[a-z0-9.-]+\.[a-z]{2,}/i.test(s.replace(/has-sec-bot/g,'')));});
// ── CR-FIN-P4: SEC 자동수집 안전 경계 (합성 fetch·임시 폴더만) ──
const {buildMap,checkStagedPaths}=require('../tools/fetch-sec-facts.cjs');
function envMap(mapObj,o){o=o||{};const calls=[];const fetchFn=async(url)=>{calls.push(url);const send=(s,b)=>({status:s,text:async()=>typeof b==='string'?b:JSON.stringify(b)});
  if(/company_tickers/.test(url))return send(200,mapObj);const c=+/CIK(\d{10})/.exec(url)[1];if(o.status&&o.status(c))return send(o.status(c),'x');return send(200,o.factsOf?o.factsOf(c):facts(c));};return {calls,fetchFn,sleep:async()=>{}};}
test('P4: 같은 티커 상충 CIK는 행 순서와 무관하게 그 티커만 보류·요청 0건, 다른 티커는 계속',async()=>{
 const rows=[{cik_str:111,ticker:'AAA'},{cik_str:999,ticker:'aaa'},{cik_str:222,ticker:'BBB'}];
 for(const order of [[0,1,2],[1,0,2],[2,1,0],[1,2,0]]){const m={};order.forEach((i,k)=>{m[k]=rows[i];});const e=envMap(m),d=tmp();
  const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA','BBB'],ua:UA,now:NOW,sleep:e.sleep});
  assert.equal(r.items.AAA.ok,false);assert.equal(r.items.AAA.reason,'sec-ticker-cik-conflict');assert.equal(r.items.BBB.ok,true);
  assert.ok(!e.calls.some(u=>/CIK0000000111|CIK0000000999/.test(u)),'상충 티커 요청 없음');assert.equal(fs.existsSync(path.join(d,'AAA.json')),false);}
 // 같은 CIK가 중복으로 나오는 건 상충 아님, 대상 티커 행의 CIK가 불량이면 보류
 const ok=buildMap({0:{cik_str:111,ticker:'AAA'},1:{cik_str:'0000000111',ticker:'AAA'}});assert.equal(ok.get('AAA'),'111');
 for(const bad of [{0:{cik_str:111,ticker:'AAA'},1:{cik_str:'x',ticker:'AAA'}},{0:{cik_str:-1,ticker:'AAA'},1:{cik_str:111,ticker:'AAA'}}]){assert.equal(typeof buildMap(bad).get('AAA'),'symbol');}
 assert.throws(()=>buildMap([]));assert.throws(()=>buildMap(null));});
test('P4: 상충 CIK로 고른 회사 응답 CIK가 맞아도 저장 안 함(지도 단계에서 보류)',async()=>{const e=envMap({0:{cik_str:999,ticker:'AAA'},1:{cik_str:111,ticker:'AAA'}}),d=tmp();
 const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW,sleep:e.sleep});assert.equal(r.items.AAA.reason,'sec-ticker-cik-conflict');assert.equal(e.calls.length,1);});
test('P4: 수집일 뒤 결산일·공시일, 결산 전 공시는 저장 안 함(sec-date-future), 기존 성공 파일 유지',async()=>{
 const future=c=>{const f=facts(c);for(const k of Object.keys(f.facts['us-gaap']))f.facts['us-gaap'][k].units.USD.forEach(r=>{if(r.end.startsWith('2025')){r.filed='2026-12-01';}});return f;};
 const d=tmp();fs.writeFileSync(path.join(d,'AAA.json'),'{"keep":1}');const e=envMap(MAP,{factsOf:future});const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW,sleep:e.sleep});
 const n=F.normalize(future(111),{ticker:'AAA'});assert.ok(n.ok===true&&n.years[0].filed==='2026-12-01','전제: normalize는 미래 공시를 통과시킴');assert.equal(r.items.AAA.ok,false);assert.equal(r.items.AAA.reason,'sec-date-future');assert.equal(fs.readFileSync(path.join(d,'AAA.json'),'utf8'),'{"keep":1}');
 const endFuture=c=>{const f=facts(c);for(const k of Object.keys(f.facts['us-gaap']))f.facts['us-gaap'][k].units.USD.push({start:'2027-01-01',end:'2027-12-31',val:5,filed:'2028-02-10',form:'10-K',fp:'FY',accn:'a2027'});return f;};
 const d2=tmp(),e2=envMap(MAP,{factsOf:endFuture});const r2=await run({fetchFn:e2.fetchFn,outDir:d2,tickers:['AAA'],ua:UA,now:NOW,sleep:e2.sleep});const n2=F.normalize(endFuture(111),{ticker:'AAA'});
 assert.ok(n2.ok===true&&n2.years[0].end==='2027-12-31','전제: normalize는 미래 결산을 통과시킴');assert.equal(r2.items.AAA.reason,'sec-date-future');assert.equal(fs.existsSync(path.join(d2,'AAA.json')),false);});
test('P4: index v2 — 이번 시도(ok·reason·checkedAt)와 마지막 성공(lastSuccess) 분리, 상태 complete/partial/all-failed/halted',async()=>{
 const OLD='2026-11-20T21:17:00.000Z';const seed=(d,t)=>{const n=F.normalize(facts({AAA:111,BBB:222,CCC:333}[t]),{ticker:t});fs.writeFileSync(path.join(d,t+'.json'),JSON.stringify({version:1,ticker:t,cik:'1',fetchedAt:OLD,source:'x',verification:'unverified',normalized:n}));};
 // partial: BBB 이번 실패 + 예전 성공 파일 → lastSuccess는 예전 시각
 let d=tmp();seed(d,'BBB');let e=envMap(MAP,{status:c=>c===222?500:0});let r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA','BBB','CCC'],ua:UA,now:NOW,sleep:e.sleep});
 let idx=JSON.parse(fs.readFileSync(path.join(d,'index.json'),'utf8'));assert.equal(idx.version,2);assert.equal(idx.status,'partial');assert.equal(r.ok,true);assert.equal(idx.verification,'unverified');
 assert.equal(idx.items.BBB.ok,false);assert.equal(idx.items.BBB.reason,'sec-http-500');assert.equal(idx.items.BBB.checkedAt,NOW.toISOString());assert.deepEqual(idx.items.BBB.lastSuccess,{fetchedAt:OLD,asOf:'2025-12-31'});
 assert.deepEqual(idx.items.AAA.lastSuccess,{fetchedAt:NOW.toISOString(),asOf:'2025-12-31'});assert.equal(idx.items.CCC.ok,true);
 // complete
 d=tmp();e=envMap(MAP);r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW,sleep:e.sleep});assert.equal(r.status,'complete');assert.equal(r.ok,true);
 // all-failed(403/429 아님): 실패로 끝(종료 코드 1 → 워크플로 커밋 단계 도달 안 함), 예전 성공 파일·lastSuccess 유지
 d=tmp();seed(d,'AAA');e=envMap(MAP,{status:()=>500});r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA','BBB'],ua:UA,now:NOW,sleep:e.sleep});
 assert.equal(r.ok,false);assert.equal(r.status,'all-failed');assert.equal(r.reason,'sec-all-failed');idx=JSON.parse(fs.readFileSync(path.join(d,'index.json'),'utf8'));assert.equal(idx.items.AAA.lastSuccess.fetchedAt,OLD);assert.equal(idx.items.BBB.lastSuccess,null);
 // halted
 d=tmp();e=envMap(MAP,{status:c=>c===111?429:0});r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA','BBB'],ua:UA,now:NOW,sleep:e.sleep});assert.equal(r.status,'halted');assert.equal(r.ok,false);
 // 손상·다른 티커·형식 불량 시각의 기존 파일은 lastSuccess로 인정 안 함
 for(const bad of ['{',JSON.stringify({ticker:'ZZZ',fetchedAt:OLD,normalized:{}}),JSON.stringify({ticker:'AAA',fetchedAt:'2026-02-30T00:00:00.000Z',normalized:F.normalize(facts(111),{ticker:'AAA'})}),JSON.stringify({ticker:'AAA',fetchedAt:OLD,normalized:{ok:true}})]){
  d=tmp();fs.writeFileSync(path.join(d,'AAA.json'),bad);e=envMap(MAP,{status:()=>500});r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW,sleep:e.sleep});assert.equal(r.items.AAA.lastSuccess,null,bad.slice(0,30));assert.equal(fs.readFileSync(path.join(d,'AAA.json'),'utf8'),bad);}});
test('P4: 커밋 전 경로 검사(워크플로 미연결) — 허용 = index.json + 목록 티커 파일만',()=>{const T=['AAA','BBB'];
 assert.deepEqual(checkStagedPaths(['data/fundamentals/index.json','data/fundamentals/AAA.json'],T),{ok:true,unexpected:[]});
 for(const p of ['data/fundamentals/tickers.json','data/fundamentals/ZZZ.json','data/fundamentals/AAA.json.tmp','data/fundamentals/sub/AAA.json','portfolio_v5.html','.github/workflows/sec-fundamentals.yml','data/fundamentals/../portfolio_v5.html']){const r=checkStagedPaths(['data/fundamentals/index.json',p],T);assert.equal(r.ok,false,p);assert.deepEqual(r.unexpected,[p]);}});
