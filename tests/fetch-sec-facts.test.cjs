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
// R8: '정상 최신 진행' fixture는 기존 2025-12-31 결산 다음날 시작하는 비중첩 FY2026(2026-01-01~2026-12-31, 2027-02-10 공시) — 그 공시일 뒤 시각으로 실행.
const NOW27=new Date('2027-03-01T00:00:00Z');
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
test('저장소의 실제 종목 목록은 유효하고 보유 종목 전용 목록이 아님(형식 검증을 통과한 미국 곡소리 기록의 미국 카드에 있던 종목만)',()=>{const t=readTickers(path.join(__dirname,'..','data','fundamentals','tickers.json')),fear=require('../tools/review-publish-check.cjs').usFearTickers(path.join(__dirname,'..','reviews'));for(const x of t)assert.ok(fear.has(x),x+' 는 미국 곡소리 후보 기록에 없음');}); // 2026-12-03 CR-FEAR-DAILY-3: 카드에서 제외돼도 과거 유효 기록이면 출처로 인정(수집 종목 보존), 새 종목 자동 등록·SEC 호출 없음
test('CR-FEAR-DAILY-3: 미국 곡소리 출처는 R.validate 통과·kind fear·market US 카드만(잘못된 시장·형식·다른 파일 이름은 출처 아님)',()=>{const d=tmp(),U=require('../tools/review-publish-check.cjs'),N='AI 검토 의견이며 투자 자문이 아닙니다.',c=(t,m,o)=>Object.assign({ticker:t,market:m,name:'n'+t,verdict:'wait',headline:'h',reasons:['r'],risks:['k'],sources:[]},o||{}),doc=(cards,o)=>JSON.stringify(Object.assign({v:1,kind:'fear',reviewedAt:'2026-11-25T00:30:00+09:00',notice:N,cards},o||{}));fs.writeFileSync(path.join(d,'fear-us-20261125.json'),doc([c('OLDV','US'),c('KRX1','KR'),c('BAD1','US',{headline:''})]));fs.writeFileSync(path.join(d,'fear-us-latest.json'),doc([c('NOWV','US')]));fs.writeFileSync(path.join(d,'fear-us-20261126.json'),doc([c('NOV1','US')],{notice:''}));fs.writeFileSync(path.join(d,'fear-us-20261127.json'),doc([c('HOLD1','US')],{kind:'holdings'}));fs.writeFileSync(path.join(d,'fear-us-x.json'),doc([c('ODD1','US')]));fs.writeFileSync(path.join(d,'holdings-20261125.json'),doc([c('HLD2','US')],{kind:'holdings'}));assert.deepEqual([...U.usFearTickers(d)].sort(),['NOWV','OLDV']);});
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
 const OLD='2026-11-20T21:17:00.000Z';const seed=(d,t)=>{const c={AAA:111,BBB:222,CCC:333}[t];const n=F.normalize(facts(c),{ticker:t});fs.writeFileSync(path.join(d,t+'.json'),JSON.stringify({version:1,ticker:t,cik:String(c),fetchedAt:OLD,source:'SEC EDGAR companyfacts (https://data.sec.gov/api/xbrl/companyfacts/CIK'+String(c).padStart(10,'0')+'.json)',verification:'unverified',normalized:n}));};
 // partial: BBB 이번 실패 + 예전 성공 파일 → lastSuccess는 예전 시각
 let d=tmp();seed(d,'BBB');let e=envMap(MAP,{status:c=>c===222?500:0});let r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA','BBB','CCC'],ua:UA,now:NOW,sleep:e.sleep});
 let idx=JSON.parse(fs.readFileSync(path.join(d,'index.json'),'utf8'));assert.equal(idx.version,2);assert.equal(idx.status,'partial');assert.equal(r.ok,true);assert.equal(idx.verification,'unverified');
 assert.equal(idx.items.BBB.ok,false);assert.equal(idx.items.BBB.reason,'sec-http-500');assert.equal(idx.items.BBB.checkedAt,NOW.toISOString());assert.deepEqual(idx.items.BBB.lastSuccess,{fetchedAt:OLD,asOf:'2025-12-31',identity:'confirmed'});
 assert.deepEqual(idx.items.AAA.lastSuccess,{fetchedAt:NOW.toISOString(),asOf:'2025-12-31',identity:'confirmed'});assert.equal(idx.items.CCC.ok,true);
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
// ── CR-FIN-P4-R1~R3: 기존 성공 결속·출처별 날짜·비었거나 후퇴한 응답 보호 (합성 fetch·임시 폴더만) ──
const {datesOk,inspectExisting,regressionOf}=require('../tools/fetch-sec-facts.cjs');
const SRC=c=>'SEC EDGAR companyfacts (https://data.sec.gov/api/xbrl/companyfacts/CIK'+String(c).padStart(10,'0')+'.json)';
const OLD2='2026-11-20T21:17:00.000Z';
function goodRec(t,c,mut){const rec={version:1,ticker:t,cik:String(c),fetchedAt:OLD2,source:SRC(c),verification:'unverified',normalized:F.normalize(facts(c),{ticker:t})};if(mut)mut(rec);return rec;}
function put(d,t,rec){const txt=typeof rec==='string'?rec:JSON.stringify(rec);fs.writeFileSync(path.join(d,t+'.json'),txt);return txt;}
const rd=(d,t)=>fs.readFileSync(path.join(d,t+'.json'),'utf8');
const idxOf=d=>JSON.parse(fs.readFileSync(path.join(d,'index.json'),'utf8'));
function editFacts(fn){return c=>{const f=facts(c);fn(f.facts['us-gaap']);return f;};}
test('R1: 올바른 CIK·출처 기존 파일은 identity confirmed, 지도 실패·중단·상충이면 unconfirmed(확정 성공처럼 안 보임)',async()=>{
 let d=tmp();put(d,'AAA',goodRec('AAA',111));let e=envMap(MAP,{status:()=>500});let r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW,sleep:e.sleep});
 assert.deepEqual(r.items.AAA.lastSuccess,{fetchedAt:OLD2,asOf:'2025-12-31',identity:'confirmed'});
 d=tmp();const txt=put(d,'AAA',goodRec('AAA',111));e=env({mapStatus:500});r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW,sleep:e.sleep});
 assert.equal(r.items.AAA.lastSuccess.identity,'unconfirmed');assert.equal(r.status,'halted');assert.equal(rd(d,'AAA'),txt);
 d=tmp();put(d,'AAA',goodRec('AAA',111));e=envMap({0:{cik_str:111,ticker:'AAA'},1:{cik_str:999,ticker:'AAA'},2:{cik_str:222,ticker:'BBB'}});r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA','BBB'],ua:UA,now:NOW,sleep:e.sleep});
 assert.equal(r.items.AAA.reason,'sec-ticker-cik-conflict');assert.equal(r.items.AAA.lastSuccess.identity,'unconfirmed');
 d=tmp();put(d,'AAA',goodRec('AAA',111));e=envMap({0:{cik_str:222,ticker:'BBB'}});r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA','BBB'],ua:UA,now:NOW,sleep:e.sleep});
 assert.equal(r.items.AAA.reason,'unknown-ticker');assert.equal(r.items.AAA.lastSuccess.identity,'unconfirmed');});
test('R1: 미래 수집시각·내부 종목/CIK 불일치·봉투 CIK/출처/검증/버전 불량은 lastSuccess null + 사유, 기존 바이트 불변',async()=>{
 const cases=[
  ['existing-fetchedAt-future',r=>{r.fetchedAt='2027-01-01T00:00:00.000Z';}],
  ['existing-fetchedAt-future',r=>{r.fetchedAt='2026-11-26T21:17:00.001Z';}],
  ['existing-normalized',r=>{r.normalized.ticker='ZZZ';}],
  ['existing-normalized',r=>{r.normalized.cik='999';}],
  ['existing-normalized',r=>{r.cik='1';r.source=SRC(1);}],
  ['existing-envelope',r=>{r.cik='0000000111';}],
  ['existing-envelope',r=>{r.source='x';}],
  ['existing-envelope',r=>{r.verification='verified';}],
  ['existing-envelope',r=>{r.version=2;}],
  ['existing-envelope',r=>{r.ticker='ZZZ';}],
  ['existing-fetchedAt',r=>{r.fetchedAt='2026-11-20T21:17:00Z';}],
  ['existing-normalized',r=>{r.normalized.version='x';}]];
 for(const [why,mut] of cases){const d=tmp(),txt=put(d,'AAA',goodRec('AAA',111,mut));const e=envMap(MAP,{status:()=>500});const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW,sleep:e.sleep});
  assert.equal(r.items.AAA.lastSuccess,null,why+' '+mut);assert.equal(r.items.AAA.lastSuccessRejected,why,String(mut));assert.equal(rd(d,'AAA'),txt);}
 // 이번 실행 시각과 같은 fetchedAt은 허용(경계)
 const d=tmp();put(d,'AAA',goodRec('AAA',111,r=>{r.fetchedAt=NOW.toISOString();}));assert.ok(inspectExisting(d,'AAA',NOW.toISOString()).rec);});
test('R1: 지도 CIK가 기존 파일 CIK와 다르면 lastSuccess null(existing-cik-changed), 새 회사 자료로 덮지 않고 근거 확인 필요',async()=>{
 const d=tmp(),txt=put(d,'AAA',goodRec('AAA',111));const e=envMap({0:{cik_str:555,ticker:'AAA'}});const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW,sleep:e.sleep});
 assert.equal(r.items.AAA.ok,false);assert.equal(r.items.AAA.reason,'sec-cik-changed-review');assert.equal(r.items.AAA.reviewNeeded,true);assert.equal(r.items.AAA.lastSuccess,null);assert.equal(r.items.AAA.lastSuccessRejected,'existing-cik-changed');assert.equal(rd(d,'AAA'),txt);
 assert.equal(idxOf(d).reviewNeeded,1);});
test('R1: 위조·손상 기존 파일이 있으면 유효한 새 응답도 덮어쓰지 않음(sec-existing-review), 형식만 맞는 빈 파일은 교체 허용',async()=>{
 for(const bad of ['{',JSON.stringify(goodRec('AAA',111,r=>{r.fetchedAt='2027-01-01T00:00:00.000Z';})),JSON.stringify(goodRec('AAA',111,r=>{r.normalized.ticker='ZZZ';}))]){
  const d=tmp();put(d,'AAA',bad);const e=envMap(MAP);const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW,sleep:e.sleep});
  assert.equal(r.items.AAA.reason,'sec-existing-review');assert.equal(r.items.AAA.reviewNeeded,true);assert.ok(/^existing-/.test(r.items.AAA.detail));assert.equal(rd(d,'AAA'),bad);}
 const d=tmp();put(d,'AAA',goodRec('AAA',111,r=>{r.normalized.years=[];}));const e=envMap(MAP);const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW,sleep:e.sleep});
 assert.equal(r.items.AAA.ok,true);assert.equal(JSON.parse(rd(d,'AAA')).normalized.years.length,5);assert.equal(r.items.AAA.lastSuccess.identity,'confirmed');});
test('R2: 출처별 결산 전 공시 — 대표 공시일이 정상이어도 일부 항목이 결산 전이면 저장 거부',async()=>{
 const mixed=editFacts(g=>{g.Revenues.units.USD.forEach(r=>{if(r.end==='2025-12-31')r.filed='2025-12-01';});});
 const n=F.normalize(mixed(111),{ticker:'AAA'});assert.equal(n.years[0].filed,'2026-02-10','전제: 대표 filed는 최대 날짜');assert.equal(n.years[0].sources.revenue.filed,'2025-12-01');
 const d=tmp(),txt=put(d,'AAA',goodRec('AAA',111));const e=envMap(MAP,{factsOf:mixed});const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW,sleep:e.sleep});
 assert.equal(r.items.AAA.reason,'sec-date-future');assert.equal(rd(d,'AAA'),txt);});
test('R2: 충돌 후보의 결산 전·수집일 뒤 날짜도 거부, 정상 충돌은 통과',async()=>{
 const withConflict=f=>editFacts(g=>{g.SalesRevenueNet={units:{USD:[{start:'2025-01-01',end:'2025-12-31',val:7,filed:f,form:'10-K',fp:'FY',accn:'z'}]}};});
 const okN=F.normalize(withConflict('2026-02-10')(111),{ticker:'AAA'});assert.equal(okN.years[0].conflicts.length,1);assert.equal(datesOk(okN,'2026-11-26'),true);
 for(const f of ['2025-11-30','2026-12-01']){const n=F.normalize(withConflict(f)(111),{ticker:'AAA'});assert.equal(n.years[0].conflicts[0].candidates[1].filed,f);assert.equal(datesOk(n,'2026-11-26'),false,f);
  const d=tmp();const e=envMap(MAP,{factsOf:withConflict(f)});const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW,sleep:e.sleep});assert.equal(r.items.AAA.reason,'sec-date-future',f);assert.equal(fs.existsSync(path.join(d,'AAA.json')),false);}});
test('R2: 날짜 계약 — 불가능 날짜·누락·비정상 구조 거부(대표·출처·충돌 후보·기준일)',()=>{
 const base=()=>JSON.parse(JSON.stringify(F.normalize(facts(111),{ticker:'AAA'})));const T='2026-11-26';assert.equal(datesOk(base(),T),true);
 const muts=[n=>{n.years[0].filed='2026-02-30';},n=>{n.years[0].filed='';},n=>{n.years[0].end='2025-13-01';},n=>{n.years[0].sources.revenue.filed='2026-02-30';},n=>{delete n.years[0].sources.revenue.filed;},n=>{n.years[0].sources.revenue=null;},n=>{n.years[0].sources=[];},n=>{delete n.years[0].sources;},
  n=>{delete n.years[0].conflicts;},n=>{n.years[0].conflicts=[{field:'revenue',candidates:[]}];},n=>{n.years[0].conflicts=[{field:'revenue',candidates:[{filed:'2026-02-30'}]}];},n=>{n.years[0].conflicts=[{field:'revenue',candidates:[null]}];},n=>{n.years[0].conflicts=[{field:'revenue'}];}];
 for(const m of muts){const n=base();m(n);assert.equal(datesOk(n,T),false,String(m));}
 assert.equal(datesOk(base(),'2026-02-30'),false);assert.equal(datesOk(base(),''),false);});
test('R2: 위조 기존 파일의 불가능·결산 전 날짜는 lastSuccess 불인정(그 파일 수집일 기준), 기존 바이트 불변',async()=>{
 const muts=[r=>{r.normalized.years[0].sources.revenue.filed='2026-02-30';},r=>{r.normalized.years[0].sources.revenue.filed='2025-12-01';},r=>{r.normalized.years[0].filed='2026-11-21';r.normalized.years[0].sources.revenue.filed='2026-11-21';}];
 for(const m of muts){const d=tmp(),txt=put(d,'AAA',goodRec('AAA',111,m));const e=envMap(MAP,{status:()=>500});const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW,sleep:e.sleep});
  assert.equal(r.items.AAA.lastSuccess,null,String(m));assert.ok(/^existing-(dates|normalized)$/.test(r.items.AAA.lastSuccessRejected),r.items.AAA.lastSuccessRejected);assert.equal(rd(d,'AAA'),txt);}});
test('R3: 빈 GAAP·연간 자료 0개 응답은 기존 성공을 덮지 않고 sec-no-annual-data(근거 확인 필요), 이번 성공으로 집계 안 함',async()=>{
 const n=F.normalize({cik:111,facts:{'us-gaap':{}}},{ticker:'AAA'});assert.ok(n.ok===true&&n.years.length===0&&F.validNormalized(n)&&datesOk(n,'2026-11-26'),'전제: 빈 자료가 기존 검사들을 통과');
 for(const fo of [()=>({cik:111,facts:{'us-gaap':{}}}),()=>({cik:111,facts:{'us-gaap':{NetIncomeLoss:{units:{USD:[]}}}}})]){
  const d=tmp(),txt=put(d,'AAA',goodRec('AAA',111));const e=envMap(MAP,{factsOf:fo});const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW,sleep:e.sleep});
  assert.equal(r.items.AAA.ok,false);assert.equal(r.items.AAA.reason,'sec-no-annual-data');assert.equal(r.items.AAA.reviewNeeded,true);assert.equal(rd(d,'AAA'),txt);
  assert.equal(r.status,'all-failed');assert.equal(r.ok,false);assert.deepEqual(r.items.AAA.lastSuccess,{fetchedAt:OLD2,asOf:'2025-12-31',identity:'confirmed'});}
 // 기존 파일이 없어도 빈 자료는 저장 안 함
 const d=tmp();const e=envMap(MAP,{factsOf:()=>({cik:111,facts:{'us-gaap':{}}})});const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW,sleep:e.sleep});assert.equal(r.items.AAA.reason,'sec-no-annual-data');assert.equal(fs.existsSync(path.join(d,'AAA.json')),false);});
test('R3: 최신 결산 후퇴·같은 결산 공시 후퇴·같은 결산 값 변경(정정 가능)은 보류, 정상 최신·같은 값 재공시는 갱신',async()=>{
 const drop2025=editFacts(g=>{for(const k of Object.keys(g))g[k].units.USD=g[k].units.USD.filter(r=>r.end!=='2025-12-31');});
 const filedBack=editFacts(g=>{for(const k of Object.keys(g))g[k].units.USD.forEach(r=>{if(r.end==='2025-12-31')r.filed='2026-02-01';});});
 const restated=editFacts(g=>{g.NetIncomeLoss.units.USD.push({start:'2025-01-01',end:'2025-12-31',val:42,filed:'2026-05-01',form:'10-K/A',fp:'FY',accn:'amend'});});
 const sameRefiled=editFacts(g=>{for(const k of Object.keys(g))g[k].units.USD.forEach(r=>{if(r.end==='2025-12-31')r.filed='2026-03-01';});});
 for(const [fo,why] of [[drop2025,'sec-regressed-end'],[filedBack,'sec-regressed-filed'],[restated,'sec-restatement-review']]){
  const d=tmp(),txt=put(d,'AAA',goodRec('AAA',111));const e=envMap(MAP,{factsOf:fo});const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW27,sleep:e.sleep});
  assert.equal(r.items.AAA.ok,false,why);assert.equal(r.items.AAA.reason,why);assert.equal(r.items.AAA.reviewNeeded,true);assert.equal(rd(d,'AAA'),txt);assert.equal(r.items.AAA.lastSuccess.fetchedAt,OLD2);}
 // 정상 진행 경계: 같은 값 재공시(공시일 뒤), 같은 파일 그대로, 결산일 진행(회계연도 길이 정책 추가 없음) → 갱신
 const newerOk=editFacts(g=>{for(const k of Object.keys(g)){const u=g[k].units.USD;u.push({start:'2026-01-01',end:'2026-12-31',val:u[0].val+50,filed:'2027-02-10',form:'10-K',fp:'FY',accn:'n'});}});
 for(const [fo,end] of [[sameRefiled,'2025-12-31'],[null,'2025-12-31'],[newerOk,'2026-12-31']]){const d=tmp();put(d,'AAA',goodRec('AAA',111));const e=envMap(MAP,fo?{factsOf:fo}:{});const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW27,sleep:e.sleep});
  assert.equal(r.items.AAA.ok,true,end);assert.equal(JSON.parse(rd(d,'AAA')).normalized.years[0].end,end);assert.equal(JSON.parse(rd(d,'AAA')).fetchedAt,NOW27.toISOString());}
 // regressionOf 단위 경계
 const p=goodRec('AAA',111),same=JSON.parse(JSON.stringify(p.normalized));assert.equal(regressionOf(same,p),null);assert.equal(regressionOf(same,null),null);assert.equal(regressionOf({years:[]},p),'sec-no-annual-data');});
test('R3: 이번 실패(보류 포함)와 마지막 성공을 구분 — 보류 항목은 ok:false·reviewNeeded, index.reviewNeeded 개수',async()=>{
 const d=tmp();put(d,'AAA',goodRec('AAA',111));const e=envMap(MAP,{factsOf:c=>c===111?{cik:111,facts:{'us-gaap':{}}}:facts(c)});const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA','BBB'],ua:UA,now:NOW,sleep:e.sleep});
 const idx=idxOf(d);assert.equal(idx.status,'partial');assert.equal(idx.reviewNeeded,1);assert.equal(idx.items.AAA.ok,false);assert.equal(idx.items.AAA.lastSuccess.fetchedAt,OLD2);assert.equal(idx.items.BBB.ok,true);assert.equal(idx.items.BBB.reviewNeeded,undefined);assert.equal(idx.verification,'unverified');void r;});
// ── CR-FIN-P4-R4~R5: 기존 파일 읽기 오류·빈 파일 CIK 결속, 전 연도 후퇴 검사 (합성 fetch·임시 폴더만, 권한 우회·실제 자료 변경 없음) ──
const {regressionInfo,WINDOW}=require('../tools/fetch-sec-facts.cjs');
async function withReadError(file,code,fn){const orig=fs.readFileSync;fs.readFileSync=function(p,...a){if(path.resolve(String(p))===path.resolve(file)){const e=new Error(code+': injected');e.code=code;throw e;}return orig.call(fs,p,...a);};try{return await fn();}finally{fs.readFileSync=orig;}}
test('R4: 파일 없음(ENOENT)만 신규 생성, 읽기 오류(EACCES·EIO)는 덮지 않고 existing-unreadable 보류·lastSuccess 불인정',async()=>{
 let d=tmp();let e=envMap(MAP);let r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW,sleep:e.sleep});assert.equal(r.items.AAA.ok,true);assert.equal(JSON.parse(rd(d,'AAA')).normalized.years.length,5);
 for(const code of ['EACCES','EIO','EPERM']){d=tmp();const txt=put(d,'AAA',goodRec('AAA',111));e=envMap(MAP);
  r=await withReadError(path.join(d,'AAA.json'),code,()=>run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA','BBB'],ua:UA,now:NOW,sleep:e.sleep}));
  assert.equal(r.items.AAA.ok,false,code);assert.equal(r.items.AAA.reason,'sec-existing-review');assert.equal(r.items.AAA.detail,'existing-unreadable');assert.equal(r.items.AAA.reviewNeeded,true);
  assert.equal(r.items.AAA.lastSuccess,null);assert.equal(r.items.AAA.lastSuccessRejected,'existing-unreadable');assert.equal(rd(d,'AAA'),txt,'기존 바이트 불변');assert.equal(fs.existsSync(path.join(d,'AAA.json.tmp')),false);
  assert.equal(r.items.BBB.ok,true);assert.equal(r.status,'partial');assert.equal(idxOf(d).reviewNeeded,1);}
 // 디렉터리 등 파일이 아닌 대상(EISDIR)도 없음으로 보지 않음
 d=tmp();fs.mkdirSync(path.join(d,'AAA.json'));assert.deepEqual(inspectExisting(d,'AAA',NOW.toISOString()),{rec:null,reason:'existing-unreadable'});
 assert.deepEqual(inspectExisting(tmp(),'AAA',NOW.toISOString()),{rec:null,reason:null});});
test('R4: 연간 자료 0개 기존 파일 — 같은 CIK는 교체, 다른 CIK는 보류(sec-cik-changed-review)·기존 바이트 불변',async()=>{
 const empty=c=>goodRec('AAA',c,r=>{r.normalized.years=[];});
 let d=tmp();put(d,'AAA',empty(111));let e=envMap(MAP);let r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW,sleep:e.sleep});assert.equal(r.items.AAA.ok,true);assert.equal(JSON.parse(rd(d,'AAA')).cik,'111');
 d=tmp();const txt=put(d,'AAA',empty(111));e=envMap({0:{cik_str:555,ticker:'AAA'}});r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW,sleep:e.sleep});
 assert.equal(r.items.AAA.ok,false);assert.equal(r.items.AAA.reason,'sec-cik-changed-review');assert.equal(r.items.AAA.reviewNeeded,true);assert.equal(rd(d,'AAA'),txt);
 assert.equal(r.items.AAA.lastSuccess,null);assert.equal(r.items.AAA.lastSuccessRejected,'existing-no-annual-data');assert.equal(r.status,'all-failed');
 assert.equal(inspectExisting(d,'AAA',NOW.toISOString()).emptyCik,'111');});
test('R5: 창 크기는 fundamental-filter 상한과 같음(5개 허용, 6개 거부)',()=>{const n=F.normalize(facts(111),{ticker:'AAA'});assert.equal(WINDOW,5);assert.equal(n.years.length,WINDOW);assert.equal(F.validNormalized(n),true);
 const six=JSON.parse(JSON.stringify(n));six.years.push(Object.assign({},six.years[4],{end:'2020-12-31',filed:'2021-02-10'}));assert.equal(F.validNormalized(six),false);});
test('R5: 기존 5년 → 1년, 최신 결산 진행 + 과거 누락은 덮지 않고 sec-regressed-years 보류, lastSuccess 유지',async()=>{
 const only=ends=>editFacts(g=>{for(const k of Object.keys(g))g[k].units.USD=g[k].units.USD.filter(r=>ends.includes(r.end));});
 const add2026=fn=>c=>{const f=fn(c);for(const k of Object.keys(f.facts['us-gaap'])){const u=f.facts['us-gaap'][k].units.USD;u.push({start:'2026-01-01',end:'2026-12-31',val:(k==='Revenues'?1e9:1e8)+30,filed:'2027-02-10',form:'10-K',fp:'FY',accn:'n'});}return f;};
 const cases=[[only(['2025-12-31']),'2024-12-31'],[add2026(only([])),'2025-12-31'],[add2026(only(['2025-12-31'])),'2024-12-31'],[add2026(only(['2025-12-31','2024-12-31','2022-12-31','2021-12-31'])),'2023-12-31'],[only(['2025-12-31','2024-12-31','2023-12-31','2022-12-31']),'2021-12-31']];
 for(const [fo,missing] of cases){const d=tmp(),txt=put(d,'AAA',goodRec('AAA',111));const e=envMap(MAP,{factsOf:fo});const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW27,sleep:e.sleep});
  const n=F.normalize(fo(111),{ticker:'AAA'});assert.ok(n.ok===true&&n.years.length>=1&&n.years[0].end>='2025-12-31','전제: 최신 결산은 후퇴 아님 '+missing);
  assert.equal(r.items.AAA.ok,false,missing);assert.equal(r.items.AAA.reason,'sec-regressed-years');assert.equal(r.items.AAA.detail,missing);assert.equal(r.items.AAA.reviewNeeded,true);
  assert.equal(rd(d,'AAA'),txt);assert.equal(r.items.AAA.lastSuccess.fetchedAt,OLD2);assert.equal(r.ok,false);}});
test('R5: 과거 결산의 값 변경·공시일 후퇴(대표·항목별)·항목 누락·충돌 변경·금융업 분류 변경은 보류',async()=>{
 const y23=r=>r.end==='2023-12-31',y24=r=>r.end==='2024-12-31';
 const cases=[
  ['sec-restatement-review','2023-12-31',editFacts(g=>{g.NetIncomeLoss.units.USD.push({start:'2023-01-01',end:'2023-12-31',val:7,filed:'2026-05-01',form:'10-K/A',fp:'FY',accn:'amd'});})],
  ['sec-regressed-filed','2024-12-31',editFacts(g=>{for(const k of Object.keys(g))g[k].units.USD.forEach(r=>{if(y24(r))r.filed='2025-01-15';});})],
  ['sec-regressed-filed','2024-12-31',editFacts(g=>{g.Revenues.units.USD.forEach(r=>{if(y24(r))r.filed='2025-01-15';});})],
  ['sec-field-dropped-review','2023-12-31',editFacts(g=>{g.Revenues.units.USD=g.Revenues.units.USD.filter(r=>!y23(r));})],
  ['sec-conflict-changed-review','2022-12-31',editFacts(g=>{g.SalesRevenueNet={units:{USD:[{start:'2022-01-01',end:'2022-12-31',val:7,filed:'2023-02-10',form:'10-K',fp:'FY',accn:'z'}]}};})],
  ['sec-financial-changed-review',null,editFacts(g=>{g.Deposits={units:{USD:[{end:'2025-12-31',val:5,filed:'2026-02-10',form:'10-K',fp:'FY',accn:'a2025'}]}};})]];
 for(const [why,end,fo] of cases){const n=F.normalize(fo(111),{ticker:'AAA'});assert.equal(n.ok,true,why);assert.equal(n.years[0].end,'2025-12-31');
  if(why==='sec-regressed-filed'&&end)assert.equal(n.years.find(r=>r.end===end).filed<='2025-02-10',true);
  const d=tmp(),txt=put(d,'AAA',goodRec('AAA',111));const e=envMap(MAP,{factsOf:fo});const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW,sleep:e.sleep});
  assert.equal(r.items.AAA.ok,false,why);assert.equal(r.items.AAA.reason,why);assert.equal(r.items.AAA.detail,end===null?undefined:end,why);assert.equal(r.items.AAA.reviewNeeded,true);
  assert.equal(rd(d,'AAA'),txt,why);assert.equal(r.items.AAA.lastSuccess.fetchedAt,OLD2);}});
test('R5: 정상 5년 창 이동(새 결산 추가로 가장 오래된 해만 밀려남)·짧은 이력 최초 수집·짧은 이력 증가는 갱신',async()=>{
 const add2026=drop2021=>editFacts(g=>{for(const k of Object.keys(g)){const u=g[k].units.USD;if(drop2021)g[k].units.USD=u.filter(r=>r.end!=='2021-12-31');g[k].units.USD.push({start:'2026-01-01',end:'2026-12-31',val:(k==='Revenues'?1e9:1e8)+30,filed:'2027-02-10',form:'10-K',fp:'FY',accn:'n'});}});
 for(const drop of [false,true]){const d=tmp();put(d,'AAA',goodRec('AAA',111));const e=envMap(MAP,{factsOf:add2026(drop)});const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW27,sleep:e.sleep});
  assert.equal(r.items.AAA.ok,true,String(drop));const ys=JSON.parse(rd(d,'AAA')).normalized.years.map(x=>x.end);assert.deepEqual(ys,['2026-12-31','2025-12-31','2024-12-31','2023-12-31','2022-12-31']);
  // 겹치는 4개 결산 자료는 기존과 동일하게 보존
  const prev=goodRec('AAA',111).normalized.years,now=JSON.parse(rd(d,'AAA')).normalized.years;for(const p of prev.slice(0,4))assert.deepEqual(now.find(x=>x.end===p.end),p);}
 const short=ends=>editFacts(g=>{for(const k of Object.keys(g))g[k].units.USD=g[k].units.USD.filter(r=>ends.includes(r.end));});
 let d=tmp();let e=envMap(MAP,{factsOf:short(['2024-12-31','2025-12-31'])});let r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW27,sleep:e.sleep});assert.equal(r.items.AAA.ok,true);assert.equal(JSON.parse(rd(d,'AAA')).normalized.years.length,2);
 const two=goodRec('AAA',111,x=>{x.normalized=F.normalize(short(['2024-12-31','2025-12-31'])(111),{ticker:'AAA'});});d=tmp();put(d,'AAA',two);e=envMap(MAP,{factsOf:short(['2023-12-31','2024-12-31','2025-12-31'])});
 r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW27,sleep:e.sleep});assert.equal(r.items.AAA.ok,true);assert.equal(JSON.parse(rd(d,'AAA')).normalized.years.length,3);
 // 짧은 이력 기존(2년) + 창이 꽉 차지 않은 새 응답에서 기존 해 누락 → 보류
 d=tmp();put(d,'AAA',two);e=envMap(MAP,{factsOf:short(['2025-12-31'])});r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW27,sleep:e.sleep});assert.equal(r.items.AAA.reason,'sec-regressed-years');assert.equal(r.items.AAA.detail,'2024-12-31');
 // 단위: regressionInfo 반환 형태
 const p=goodRec('AAA',111);assert.equal(regressionInfo(JSON.parse(JSON.stringify(p.normalized)),p),null);assert.deepEqual(regressionInfo({years:[]},p),{reason:'sec-no-annual-data',end:null});});
// ── CR-FIN-P4-R6~R7: 실제 최신 결산 진행 없는 창 이동 차단, 보존된 공시 근거·충돌 후보 손실/변경 차단 (합성 fetch·임시 폴더만) ──
function recOf(fo,t,c){t=t||'AAA';c=c||111;const n=F.normalize(fo(c),{ticker:t});assert.equal(F.validNormalized(n),true,'전제: 기존 파일 정규화 유효');return {version:1,ticker:t,cik:String(c),fetchedAt:OLD2,source:SRC(c),verification:'unverified',normalized:n};}
async function holdCase(prevRec,fo,why,end,msg,now){const d=tmp(),txt=put(d,'AAA',prevRec);const e=envMap(MAP,{factsOf:fo});const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:now||NOW,sleep:e.sleep});
 assert.equal(r.items.AAA.ok,false,msg);assert.equal(r.items.AAA.reason,why,msg);assert.equal(r.items.AAA.detail,end===null?undefined:end,msg);assert.equal(r.items.AAA.reviewNeeded,true,msg);
 assert.equal(rd(d,'AAA'),txt,msg+' 기존 바이트 불변');assert.equal(r.items.AAA.lastSuccess.fetchedAt,OLD2,msg);assert.equal(r.ok,false,msg);assert.equal(idxOf(d).reviewNeeded,1);return r;}
async function okCase(prevRec,fo,msg,now){const d=tmp();put(d,'AAA',prevRec);const e=envMap(MAP,{factsOf:fo});const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:now||NOW,sleep:e.sleep});assert.equal(r.items.AAA.ok,true,msg+' '+r.items.AAA.reason);return JSON.parse(rd(d,'AAA'));}
const midFY=(k,v)=>({start:'2022-07-01',end:'2023-06-30',val:v,filed:'2023-08-01',form:'10-K',fp:'FY',accn:'mid'});
test('R6: 최신 결산 진행 없이 기존 창 안쪽에 중첩 연간 항목이 끼고 가장 오래된 해가 빠지면 보류(sec-inserted-year-review)',async()=>{
 const fo=editFacts(g=>{for(const k of Object.keys(g)){g[k].units.USD=g[k].units.USD.filter(r=>r.end!=='2021-12-31');g[k].units.USD.push(midFY(k,(k==='Revenues'?1e9:1e8)+50));}});
 const n=F.normalize(fo(111),{ticker:'AAA'});assert.equal(F.validNormalized(n),true);assert.deepEqual(n.years.map(r=>r.end),['2025-12-31','2024-12-31','2023-12-31','2023-06-30','2022-12-31'],'전제: normalize가 중첩 항목을 5개 창에 넣음');
 await holdCase(goodRec('AAA',111),fo,'sec-inserted-year-review','2023-06-30','중첩 삽입·최신 진행 없음');
 // 최신 새 결산 1개 + 중간 삽입으로 기존 2개(2021·2022)가 빠지는 경우도 보류
 const fo2=editFacts(g=>{for(const k of Object.keys(g)){const base=(k==='Revenues'?1e9:1e8);g[k].units.USD=g[k].units.USD.filter(r=>r.end>='2023-01-01');g[k].units.USD.push(midFY(k,base+50),{start:'2026-01-01',end:'2026-12-31',val:base+30,filed:'2027-02-10',form:'10-K',fp:'FY',accn:'n'});}});
 const n2=F.normalize(fo2(111),{ticker:'AAA'});assert.deepEqual(n2.years.map(r=>r.end),['2026-12-31','2025-12-31','2024-12-31','2023-12-31','2023-06-30'],'전제');
 await holdCase(goodRec('AAA',111),fo2,'sec-inserted-year-review','2023-06-30','최신 1개 + 중간 삽입으로 2개 누락',NOW27);});
test('R6: 창 이동 예외 — 빠진 수 ≤ 실제 최신 진행 수 · 가장 오래된 연속 꼬리만(단위), 정상 1개 진행·과거 보충은 허용',async()=>{
 const p=goodRec('AAA',111),Y=e=>Object.assign(JSON.parse(JSON.stringify(p.normalized.years[0])),{end:e,filed:(+e.slice(0,4)+1)+'-02-10'});
 const yrs=ends=>({financial:p.normalized.financial,years:ends.map(e=>{const o=p.normalized.years.find(r=>r.end===e);return o?JSON.parse(JSON.stringify(o)):Y(e);})});
 // 최신 2개 진행인데 꼬리가 아닌 중간(2023)과 2021이 빠짐 → 보류
 assert.deepEqual(regressionInfo(yrs(['2027-12-31','2026-12-31','2025-12-31','2024-12-31','2022-12-31']),p),{reason:'sec-regressed-years',end:'2023-12-31'});
 // 최신 1개 진행 + 기존 가장 오래된 앞 보충(2020)으로 2개(2022·2021) 빠짐 → 보류(빠진 수 2 > 진행 1)
 assert.deepEqual(regressionInfo(yrs(['2026-12-31','2025-12-31','2024-12-31','2023-12-31','2020-12-31']),p),{reason:'sec-regressed-years',end:'2022-12-31'});
 // 진행 0개 + 꽉 찬 창 + 꼬리 누락 → 보류
 assert.deepEqual(regressionInfo(yrs(['2025-12-31','2024-12-31','2023-12-31','2022-12-31','2020-12-31']),p),{reason:'sec-regressed-years',end:'2021-12-31'});
 // 최신 2개 진행 + 꼬리 2개 누락 → 정상 창 이동
 assert.equal(regressionInfo(yrs(['2027-12-31','2026-12-31','2025-12-31','2024-12-31','2023-12-31']),p),null);
 // 정상 1개 진행(run 경로) · 짧은 이력에 누락 없는 과거 보충은 허용
 const add=editFacts(g=>{for(const k of Object.keys(g)){g[k].units.USD=g[k].units.USD.filter(r=>r.end!=='2021-12-31');g[k].units.USD.push({start:'2026-01-01',end:'2026-12-31',val:(k==='Revenues'?1e9:1e8)+30,filed:'2027-02-10',form:'10-K',fp:'FY',accn:'n'});}});
 assert.equal((await okCase(goodRec('AAA',111),add,'정상 진행',NOW27)).normalized.years[0].end,'2026-12-31');
 const short=ends=>editFacts(g=>{for(const k of Object.keys(g))g[k].units.USD=g[k].units.USD.filter(r=>ends.includes(r.end));});
 const two=recOf(short(['2024-12-31','2025-12-31']));assert.equal((await okCase(two,short(['2022-12-31','2023-12-31','2024-12-31','2025-12-31']),'과거 보충')).normalized.years.length,4);});
test('R7: 보존된 출처 키 소실(같은 debt 값)·agree 태그 소실·tag 교체·같은 공시일 accn 교체는 보류',async()=>{
 const debtRows=k=>({units:{USD:[2021,2022,2023,2024,2025].map(y=>({end:y+'-12-31',val:100,filed:(y+1)+'-02-10',form:'10-K',fp:'FY',accn:'a'+y}))}});
 const withDebt=editFacts(g=>{g.LongTermDebt=debtRows();g.LongTermDebtNoncurrent=debtRows();});
 const prev=recOf(withDebt);assert.ok(prev.normalized.years.every(r=>r.debt===100&&r.sources.debtTotal&&r.sources.debtNoncurrent),'전제: 기존에 두 근거');
 const lost=editFacts(g=>{g.LongTermDebt=debtRows();});const nl=F.normalize(lost(111),{ticker:'AAA'});assert.ok(nl.years.every(r=>r.debt===100&&!r.sources.debtNoncurrent),'전제: 값 같고 근거만 소실');
 await holdCase(prev,lost,'sec-evidence-dropped-review','2025-12-31','debtNoncurrent 근거 소실');
 // agree 태그 소실: 기존 Revenues + 같은 값 RevenueFromContract… → 새 응답은 Revenues만
 const alt=editFacts(g=>{g.RevenueFromContractWithCustomerExcludingAssessedTax=JSON.parse(JSON.stringify(g.Revenues));});const pa=recOf(alt);
 assert.deepEqual(pa.normalized.years[0].sources.revenue.agree,['RevenueFromContractWithCustomerExcludingAssessedTax'],'전제: agree 보존');
 await holdCase(pa,editFacts(()=>{}),'sec-evidence-dropped-review','2025-12-31','agree 태그 소실');
 // tag 교체: 2024 Revenues 제거, 같은 값의 대체 태그만
 const swap=editFacts(g=>{const r24=g.Revenues.units.USD.filter(r=>r.end==='2024-12-31');g.Revenues.units.USD=g.Revenues.units.USD.filter(r=>r.end!=='2024-12-31');g.SalesRevenueNet={units:{USD:JSON.parse(JSON.stringify(r24))}};});
 const ns=F.normalize(swap(111),{ticker:'AAA'});assert.equal(ns.years[1].sources.revenue.tag,'SalesRevenueNet');assert.equal(ns.years[1].revenue,goodRec('AAA',111).normalized.years[1].revenue,'전제: 값 같음');
 await holdCase(goodRec('AAA',111),swap,'sec-evidence-changed-review','2024-12-31','tag 교체');
 // 같은 공시일인데 accn만 바뀜
 await holdCase(goodRec('AAA',111),editFacts(g=>{g.Revenues.units.USD.forEach(r=>{if(r.end==='2023-12-31')r.accn='other';});}),'sec-evidence-changed-review','2023-12-31','같은 공시일 accn 교체');});
test('R7: 같은 충돌 필드 안 후보 값 변경·후보 공시일 후퇴·후보 추가는 보류, 후보 순서만 다른 동등 근거와 같은 값 재공시(날짜 진행)는 허용',async()=>{
 const conf=(v,filed)=>editFacts(g=>{g.SalesRevenueNet={units:{USD:[{start:'2023-01-01',end:'2023-12-31',val:v,filed:filed||'2024-02-10',form:'10-K',fp:'FY',accn:'s23'}]}};});
 const prev=recOf(conf(90));const y=prev.normalized.years.find(r=>r.end==='2023-12-31');assert.equal(y.revenue,null);assert.equal(y.conflicts.length,1);assert.equal(y.conflicts[0].field,'revenue');
 for(const [fo,msg] of [[conf(80),'후보 값 변경'],[conf(90,'2024-01-20'),'후보 공시일 후퇴'],[editFacts(g=>{g.SalesRevenueNet={units:{USD:[{start:'2023-01-01',end:'2023-12-31',val:90,filed:'2024-02-10',form:'10-K',fp:'FY',accn:'s23'}]}};g.RevenueFromContractWithCustomerExcludingAssessedTax={units:{USD:[{start:'2023-01-01',end:'2023-12-31',val:70,filed:'2024-02-10',form:'10-K',fp:'FY',accn:'r23'}]}};}),'후보 추가']]){
  const n=F.normalize(fo(111),{ticker:'AAA'}),z=n.years.find(r=>r.end==='2023-12-31');assert.equal(z.revenue,null,'전제: '+msg);assert.equal(z.conflicts[0].field,'revenue','전제: 같은 필드 '+msg);assert.equal(z.filed,y.filed,'전제: 대표 공시일 유지 '+msg);
  await holdCase(prev,fo,'sec-conflict-changed-review','2023-12-31',msg);}
 // 후보 순서만 다름 → 동등(단위)
 const same=JSON.parse(JSON.stringify(prev.normalized));same.years.find(r=>r.end==='2023-12-31').conflicts[0].candidates.reverse();assert.equal(regressionInfo(same,prev),null);
 // 같은 값·같은 tag의 재공시(공시일 진행, accn 변경)는 허용
 const refile=editFacts(g=>{for(const k of Object.keys(g)){const r=g[k].units.USD.find(x=>x.end==='2024-12-31');g[k].units.USD.push(Object.assign({},r,{filed:'2026-02-10',accn:'a2025'}));}});
 const out=await okCase(goodRec('AAA',111),refile,'재공시');assert.equal(out.normalized.years[1].sources.revenue.filed,'2026-02-10');assert.equal(out.normalized.years[1].sources.revenue.accn,'a2025');});
// ── CR-FIN-P4-R8: 기존 최신 결산 뒤 새 결산의 기간 중첩·연속성 관문 (합성 fetch·임시 폴더만) ──
const {periodInfo,flowStartOf}=require('../tools/fetch-sec-facts.cjs');
const FY=(start,end,filed,accn)=>k=>({start,end,val:(k==='Revenues'?1e9:1e8)+(+end.slice(0,4)-2000)+(+end.slice(5,7)),filed,form:'10-K',fp:'FY',accn});
const addRows=(...rows)=>editFacts(g=>{for(const k of Object.keys(g))for(const r of rows)g[k].units.USD.push(r(k));});
const FY26=FY('2026-01-01','2026-12-31','2027-02-10','n26'),FY27=FY('2027-01-01','2027-12-31','2028-02-10','n27');
test('R8: 지피 반례 — 기존 2025 결산과 겹치는 2개 연간 행(2025-04~2026-03, 2025-07~2026-06)은 R6을 통과해도 보류(sec-period-overlap-review)',async()=>{
 const fo=addRows(FY('2025-04-01','2026-03-31','2026-05-01','o1'),FY('2025-07-01','2026-06-30','2026-08-01','o2'));
 const n=F.normalize(fo(111),{ticker:'AAA'});assert.equal(F.validNormalized(n),true);assert.deepEqual(n.years.map(r=>r.end),['2026-06-30','2026-03-31','2025-12-31','2024-12-31','2023-12-31'],'전제: normalize가 중첩 행을 창에 넣음');
 assert.equal(regressionInfo(n,goodRec('AAA',111)),null,'전제: R6 창 이동 조건은 통과');
 await holdCase(goodRec('AAA',111),fo,'sec-period-overlap-review','2026-03-31','최신 뒤 중첩 2개');});
test('R8: 최신 뒤 중첩 1개(예전 정상 fixture 2025-10~2026-09)·새 결산끼리 중첩은 보류, 정상 1개·2개 진행은 갱신',async()=>{
 await holdCase(goodRec('AAA',111),addRows(FY('2025-10-01','2026-09-30','2026-11-20','o')),'sec-period-overlap-review','2026-09-30','최신 뒤 중첩 1개');
 const NOW27b=new Date('2027-09-01T00:00:00Z');
 const both=addRows(FY26,FY('2026-07-01','2027-06-30','2027-08-01','o27'));assert.deepEqual(F.normalize(both(111),{ticker:'AAA'}).years.slice(0,2).map(r=>r.end),['2027-06-30','2026-12-31'],'전제');
 await holdCase(goodRec('AAA',111),both,'sec-period-overlap-review','2027-06-30','새 결산끼리 중첩',NOW27b);
 const one=await okCase(goodRec('AAA',111),addRows(FY26),'정상 1개',NOW27);assert.deepEqual(one.normalized.years.map(r=>r.end),['2026-12-31','2025-12-31','2024-12-31','2023-12-31','2022-12-31']);
 const two=await okCase(goodRec('AAA',111),addRows(FY26,FY27),'정상 2개',new Date('2028-03-01T00:00:00Z'));assert.deepEqual(two.normalized.years.map(r=>r.end),['2027-12-31','2026-12-31','2025-12-31','2024-12-31','2023-12-31']);});
test('R8: 직전 결산 다음날이 아닌 시작(공백)·항목별 시작일 불일치·같은 값 대체 태그(agree) 시작일 불일치는 입증 불가로 보류',async()=>{
 await holdCase(goodRec('AAA',111),addRows(FY('2026-03-01','2027-02-28','2027-04-01','g')),'sec-period-unproven-review','2027-02-28','공백',new Date('2027-05-01T00:00:00Z'));
 const mixed=editFacts(g=>{g.Revenues.units.USD.push(FY26('Revenues'));g.NetIncomeLoss.units.USD.push(Object.assign(FY26('NetIncomeLoss'),{start:'2026-01-02'}));});
 await holdCase(goodRec('AAA',111),mixed,'sec-period-unproven-review','2026-12-31','항목별 시작일 다름',NOW27);
 const agree=editFacts(g=>{for(const k of Object.keys(g))g[k].units.USD.push(FY26(k));g.RevenueFromContractWithCustomerExcludingAssessedTax={units:{USD:[Object.assign(FY26('Revenues'),{start:'2026-01-05'})]}};});
 const n=F.normalize(agree(111),{ticker:'AAA'});assert.deepEqual(n.years[0].sources.revenue.agree,['RevenueFromContractWithCustomerExcludingAssessedTax'],'전제: 대체 태그가 같은 값으로 agree에 들어감');
 await holdCase(goodRec('AAA',111),agree,'sec-period-unproven-review','2026-12-31','agree 시작일 다름',NOW27);});
test('R8: 범위 — 기존 창 안쪽 삽입은 R6 보류 유지, 짧은 이력 누락 없는 과거 보충·최초 수집은 기간 관문 대상 아님, 단위 경계',async()=>{
 const fo=editFacts(g=>{for(const k of Object.keys(g)){g[k].units.USD=g[k].units.USD.filter(r=>r.end!=='2021-12-31');g[k].units.USD.push(midFY(k,(k==='Revenues'?1e9:1e8)+50));}});
 await holdCase(goodRec('AAA',111),fo,'sec-inserted-year-review','2023-06-30','기존 창 안쪽 중첩');
 const short=ends=>editFacts(g=>{for(const k of Object.keys(g))g[k].units.USD=g[k].units.USD.filter(r=>ends.includes(r.end));});
 assert.equal((await okCase(recOf(short(['2024-12-31','2025-12-31'])),short(['2022-12-31','2023-12-31','2024-12-31','2025-12-31']),'과거 보충')).normalized.years.length,4);
 const raw=addRows(FY26)(111),n=F.normalize(raw,{ticker:'AAA'});
 assert.equal(periodInfo(n,null,raw),null,'최초 수집');assert.equal(flowStartOf(raw,n.years[0]),'2026-01-01');assert.equal(flowStartOf(null,n.years[0]),null);assert.equal(flowStartOf({facts:{}},n.years[0]),null);
 assert.deepEqual(periodInfo(n,goodRec('AAA',111),{facts:{'us-gaap':{}}}),{reason:'sec-period-unproven-review',end:'2026-12-31'},'raw 근거 없음');
 assert.equal(periodInfo(JSON.parse(JSON.stringify(goodRec('AAA',111).normalized)),goodRec('AAA',111),facts(111)),null,'진행 없음');});
// ── CR-FIN-P4-R9: 최초 수집·빈 기존 파일·과거 보충·겹치는 기존 연도를 포함한 전체 저장 창의 기간 근거, 선택 행 결속·agree 공시일 (합성 fetch·임시 폴더만) ──
const {windowInfo,yearEvidence}=require('../tools/fetch-sec-facts.cjs');
const only=(...rows)=>c=>{const g={};for(const k of ['NetIncomeLoss','Revenues'])g[k]={units:{USD:rows.map(r=>r(k))}};return {cik:c,entityName:'Test Co',facts:{'us-gaap':g}};};
async function firstCase(fo,why,end,msg,pre){const d=tmp();if(pre!==undefined)put(d,'AAA',pre);const before=pre!==undefined?rd(d,'AAA'):null;const e=envMap(MAP,{factsOf:fo});
 const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW,sleep:e.sleep});
 assert.equal(r.items.AAA.ok,false,msg);assert.equal(r.items.AAA.reason,why,msg);assert.equal(r.items.AAA.detail,end,msg);assert.equal(r.items.AAA.reviewNeeded,true,msg);assert.equal(r.items.AAA.lastSuccess,null,msg);
 if(pre===undefined)assert.equal(fs.existsSync(path.join(d,'AAA.json')),false,msg+' 새 종목 파일 만들지 않음');else assert.equal(rd(d,'AAA'),before,msg+' 기존 바이트 불변');
 assert.equal(idxOf(d).items.AAA.reason,why);assert.equal(idxOf(d).reviewNeeded,1);return r;}
const OVL=[FY('2023-01-01','2023-12-31','2024-02-10','x23'),FY('2023-07-01','2024-06-30','2024-08-10','x24m'),FY('2024-01-01','2024-12-31','2025-02-10','x24')];
test('R9: 지피 반례 — 기존 파일 없는 최초 수집의 중첩 이력은 새 파일 없이 보류, 빈 기존 파일도 바이트 유지',async()=>{
 const n=F.normalize(only(...OVL)(111),{ticker:'AAA'});assert.equal(F.validNormalized(n),true);assert.deepEqual(n.years.map(r=>r.end),['2024-12-31','2024-06-30','2023-12-31'],'전제: normalize가 중첩 행을 각각 저장');
 assert.equal(regressionInfo(n,null),null,'전제: 기존 없음이면 R3~R7 통과');assert.equal(periodInfo(n,null,only(...OVL)(111)),null,'전제: R8 대상 아님');
 await firstCase(only(...OVL),'sec-period-overlap-review','2024-06-30','최초 중첩');
 const empty=goodRec('AAA',111,r=>{r.normalized.years=[];});
 await firstCase(only(...OVL),'sec-period-overlap-review','2024-06-30','빈 기존 파일 중첩',empty);
 // 정상 최초·짧은 이력·빈 기존 파일 교체는 허용
 const d=tmp(),e=envMap(MAP,{factsOf:only(FY('2024-01-01','2024-12-31','2025-02-10','x24'),FY('2025-01-01','2025-12-31','2026-02-10','x25'))});
 const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW,sleep:e.sleep});assert.equal(r.items.AAA.ok,true,r.items.AAA.reason);assert.equal(JSON.parse(rd(d,'AAA')).normalized.years.length,2);
 const d2=tmp();put(d2,'AAA',empty);const e2=envMap(MAP);const r2=await run({fetchFn:e2.fetchFn,outDir:d2,tickers:['AAA'],ua:UA,now:NOW,sleep:e2.sleep});assert.equal(r2.items.AAA.ok,true,'빈 기존 파일 정상 교체');
 assert.equal(windowInfo(F.normalize(facts(111),{ticker:'AAA'}),facts(111),'2026-11-26'),null,'기본 5년 연속');});
test('R9: 과거 보충 — 기존 2024·2025에 중첩된 2022-07~2023-06·2023 보충은 보류, 공시 누락 공백도 보류, 정상 보충은 허용',async()=>{
 const short=ends=>editFacts(g=>{for(const k of Object.keys(g))g[k].units.USD=g[k].units.USD.filter(r=>ends.includes(r.end));});
 const prev=recOf(short(['2024-12-31','2025-12-31']));
 const back=editFacts(g=>{for(const k of Object.keys(g)){g[k].units.USD=g[k].units.USD.filter(r=>r.end>='2023-01-01');g[k].units.USD.push(FY('2022-07-01','2023-06-30','2023-08-10','b')(k));}});
 const n=F.normalize(back(111),{ticker:'AAA'});assert.deepEqual(n.years.map(r=>r.end),['2025-12-31','2024-12-31','2023-12-31','2023-06-30'],'전제');
 assert.equal(regressionInfo(n,prev),null,'전제: 기존 수치 불변이면 R3~R7 통과');assert.equal(periodInfo(n,prev,back(111)),null,'전제: R8 통과');
 await holdCase(prev,back,'sec-period-overlap-review','2023-12-31','과거 보충 중첩');
 await holdCase(prev,short(['2022-12-31','2024-12-31','2025-12-31']),'sec-period-unproven-review','2024-12-31','2023 누락 공백');
 assert.equal((await okCase(prev,short(['2023-12-31','2024-12-31','2025-12-31']),'정상 보충')).normalized.years.length,3);});
test('R9: 겹치는 기존 결산의 raw 기간 불일치(값·filed·accn 동일, start만 다름)는 보류',async()=>{
 const fo=editFacts(g=>{for(const k of Object.keys(g))g[k].units.USD.forEach(r=>{if(r.end==='2023-12-31')r.start='2023-01-05';});});
 const n=F.normalize(fo(111),{ticker:'AAA'});assert.equal(regressionInfo(n,goodRec('AAA',111)),null,'전제: 보존 항목 모두 같음');
 await holdCase(goodRec('AAA',111),fo,'sec-period-unproven-review','2023-12-31','기존 연도 start 불일치');
 const fo2=editFacts(g=>{g.Revenues.units.USD.forEach(r=>{if(r.end==='2023-12-31')r.start='2022-12-20';});});
 await holdCase(goodRec('AAA',111),fo2,'sec-evidence-unproven-review','2023-12-31','같은 결산 항목별 start 다름');});
test('R9: 선택된 행만 근거 — 오래된 같은 값 행으로 대표 filed·accn을 맞출 수 없음, 최신 공시 동률 모호성은 보류',async()=>{
 const raw=editFacts(g=>{for(const k of Object.keys(g)){const r=g[k].units.USD.find(x=>x.end==='2025-12-31');g[k].units.USD.push(Object.assign({},r,{filed:'2026-04-01',form:'10-K/A',accn:'amend'}));}})(111);
 const n=F.normalize(raw,{ticker:'AAA'}),y=n.years[0];assert.equal(y.sources.revenue.accn,'amend','전제: 최신 공시 행 선택');assert.equal(yearEvidence(raw,y,'2026-11-26').start,'2025-01-01');
 const fake=JSON.parse(JSON.stringify(y));fake.sources.revenue.filed='2026-02-10';fake.sources.revenue.accn='a2025';
 assert.deepEqual(yearEvidence(raw,fake,'2026-11-26'),{reason:'sec-evidence-unproven-review'},'오래된 같은 값 행');assert.equal(flowStartOf(raw,fake),null,'R8 경로도 결속');
 const tie=editFacts(g=>{const r=g.Revenues.units.USD.find(x=>x.end==='2024-12-31');g.Revenues.units.USD.push(Object.assign({},r,{val:r.val+7,accn:'tie'}));});
 const nt=F.normalize(tie(111),{ticker:'AAA'});assert.equal(nt.years[1].revenue,goodRec('AAA',111).normalized.years[1].revenue,'전제: normalize는 순서로 첫 행 선택');
 await holdCase(goodRec('AAA',111),tie,'sec-evidence-ambiguous-review','2024-12-31','최신 공시 동률 값 다름');
 const tie2=editFacts(g=>{const r=g.Revenues.units.USD.find(x=>x.end==='2024-12-31');g.Revenues.units.USD.push(Object.assign({},r));});
 assert.equal((await okCase(goodRec('AAA',111),tie2,'완전 중복 행')).normalized.years.length,5);});
test('R9: agree 대체 태그의 결산 전 공시는 보류(R2 남은 구멍), 미래 공시는 sec-date-future, 정상 대체 태그는 허용',async()=>{
 const alt=f=>editFacts(g=>{g.RevenueFromContractWithCustomerExcludingAssessedTax={units:{USD:g.Revenues.units.USD.map(r=>Object.assign({},r,r.end==='2025-12-31'&&f?{filed:f}:{}))}};});
 const pre=F.normalize(alt('2025-12-01')(111),{ticker:'AAA'});assert.deepEqual(pre.years[0].sources.revenue.agree,['RevenueFromContractWithCustomerExcludingAssessedTax']);assert.equal(datesOk(pre,'2026-11-26'),true,'전제: 보존 날짜만 보는 R2는 통과');
 await holdCase(goodRec('AAA',111),alt('2025-12-01'),'sec-evidence-date-review','2025-12-31','agree 결산 전 공시');
 await firstCase(alt('2025-12-01'),'sec-evidence-date-review','2025-12-31','최초 수집 agree 결산 전 공시');
 const d=tmp(),e=envMap(MAP,{factsOf:alt('2027-01-01')});const r=await run({fetchFn:e.fetchFn,outDir:d,tickers:['AAA'],ua:UA,now:NOW,sleep:e.sleep});assert.equal(r.items.AAA.reason,'sec-date-future');assert.equal(fs.existsSync(path.join(d,'AAA.json')),false);
 const ok=await okCase(goodRec('AAA',111),alt(null),'정상 대체 태그');assert.deepEqual(ok.normalized.years[0].sources.revenue.agree,['RevenueFromContractWithCustomerExcludingAssessedTax']);
 assert.deepEqual(yearEvidence({facts:{'us-gaap':{}}},pre.years[0],'2026-11-26'),{reason:'sec-evidence-unproven-review'});assert.deepEqual(yearEvidence(null,null,null),{reason:'sec-evidence-unproven-review'});});
