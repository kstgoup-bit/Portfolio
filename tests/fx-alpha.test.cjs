'use strict';
// 원화 환산 알파(순태씨 2026-11-28 '1번으로 하자') + 지피 CR-FX-1~4(12-01): 환율 수집 도구(가짜 fetch·임시 폴더), 환율 검증 모듈,
// 앱 지수 비교 연결(JSDOM 실제 DOM 렌더, 외부 요청 없음), 비활성 워크플로 초안.
const test=require('node:test'),a=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path');
const ROOT=path.join(__dirname,'..'),X=require('../has/fx-history.js'),T=require('../tools/fetch-usdkrw.cjs');
const P=require('../has/snapshot-policy.js'),R=require('../has/return-assessment.js');
const NOW=Date.parse('2026-11-28T01:00:00Z'),DAY=86400000;
const near=(v,w,e)=>a.ok(Math.abs(v-w)<(e||1e-9),v+' != '+w);
const days=(from,n)=>Array.from({length:n},(_,i)=>new Date(Date.parse(from+'T00:00:00Z')+i*DAY).toISOString().slice(0,10));
// 출처 메타데이터(CR-FX-R2-2): 고정 이름·주소, latest는 날짜별 자료에서 다시 계산, 관측 0개 출처는 실패 코드(합성 — 외부 호출 없음)
function srcFor(points,over){let st;try{st=X.sourceStats(points);}catch(e){st={yahoo:{n:0,latest:null},fred:{n:0,latest:null}};}
  const mk=(k)=>Object.assign({name:X.SOURCES[k].name,url:X.SOURCES[k].url,status:st[k].n?'ok':'http-503',latest:st[k].latest,retained:0},over&&over[k]);return {yahoo:mk('yahoo'),fred:mk('fred')};}
function doc(points,extra){return Object.assign({version:1,pair:'USDKRW',unit:'KRW per 1 USD',fetchedAt:'2026-11-28T00:00:00.000Z',sources:srcFor(Array.isArray(points)?points:[]),tolerance:0.01,verification:'unverified',points},extra||{});}
// 실제 스키마: ok=연준 값과 1% 이내, conflict=1% 초과, fred=연준 값 그대로, unchecked=연준 값 없음
const pts=(list)=>list.map(([d,v,check])=>{check=check||'ok';const p={d,v,check};if(check==='ok'||check==='fred')p.fred=v;if(check==='conflict')p.fred=Math.round(v/1.05*100)/100;return p;});

// ── 수집 도구
function yahooBody(dates,vals,meta){return JSON.stringify({chart:{result:[{meta:Object.assign({symbol:'KRW=X',currency:'KRW',exchangeTimezoneName:'Europe/London'},meta||{}),timestamp:dates.map(d=>Date.parse(d+'T00:00:00Z')/1000),indicators:{quote:[{close:vals}]}}],error:null}});}
function fredBody(dates,vals){return 'observation_date,DEXKOUS\n'+dates.map((d,i)=>d+','+(vals[i]==null?'.':vals[i])).join('\n')+'\n';}
const stream=(text,chunk)=>{const b=Buffer.from(text,'utf8'),n=chunk||65536;let i=0;return new ReadableStream({pull(c){if(i>=b.length){c.close();return;}c.enqueue(new Uint8Array(b.subarray(i,i+n)));i+=n;}});};
function fake(o){const calls=[];return {calls,fetchFn:async(url,opt)=>{calls.push({url,opt});const k=/yahoo/.test(url)?'y':/fred/.test(url)?'f':'x';const r=o[k];
  if(r instanceof Error)throw r;if(typeof r==='number')return {status:r,headers:{get:()=>null},body:stream('<html>')};if(typeof r==='function')return r(opt);return {status:200,headers:{get:()=>null},body:stream(r)};}};}
const tmpFile=()=>path.join(fs.mkdtempSync(path.join(os.tmpdir(),'fx-')),'fx','usdkrw.json');
const D=days('2025-11-01',395).filter(d=>d<='2026-11-27');
const FD=D.filter(d=>d<='2026-11-20');
const read=(f)=>JSON.parse(fs.readFileSync(f,'utf8')),byD=(j)=>Object.fromEntries(j.points.map(p=>[p.d,p]));

test('수집: 두 출처 날짜 대조 — 1% 이내 ok, 넘으면 conflict, 연준 없는 최근 날짜 unchecked, 야후 없는 날짜 fred, 출처별 최근 관측일',async()=>{
  const fv=FD.map((d)=>d==='2026-11-02'?1500:d==='2025-11-01'?null:1395);
  const yd=D.filter(d=>d!=='2026-11-03');const {fetchFn,calls}=fake({y:yahooBody(yd,yd.map(()=>1400)),f:fredBody(FD,fv)}),out=tmpFile();
  const r=await T.run({fetchFn,outFile:out,now:new Date(NOW)});a.equal(r.ok,true);const j=read(out),by=byD(j);
  a.equal(by['2026-11-20'].check,'ok');a.equal(by['2026-11-02'].check,'conflict');a.equal(by['2026-11-27'].check,'unchecked');a.equal('fred' in by['2026-11-27'],false);
  a.equal(by['2026-11-03'].check,'fred');a.equal(by['2026-11-03'].v,1395);a.equal(by['2025-11-01'].check,'unchecked');
  a.equal(j.pair,'USDKRW');a.equal(j.unit,'KRW per 1 USD');a.equal(j.sources.fred.latest,'2026-11-20');a.equal(j.sources.yahoo.latest,'2026-11-27');a.ok(X.parse(j,NOW).ok,'앱 검증 통과');
  a.ok(calls.every(c=>/^https:\/\/(query1\.finance\.yahoo\.com|fred\.stlouisfed\.org)\//.test(c.url)));a.equal(calls.length,2);
  a.ok(calls.every(c=>c.opt.signal&&typeof c.opt.signal.aborted==='boolean'),'요청마다 취소 신호');a.equal(j.sources.yahoo.retained,0);a.equal(j.sources.fred.retained,0);a.equal(T.TIMEOUT_MS,30000);
  a.ok(!JSON.stringify(calls).match(/api_key|token|secret/i),'키 없음');});
test('수집: 야후 차단(429)이면 연준 값만으로 첫 저장, 둘 다 실패면 아무것도 쓰지 않고 이전 파일 유지',async()=>{
  const out=tmpFile();
  const r1=await T.run({fetchFn:fake({y:429,f:fredBody(FD,FD.map(()=>1390))}).fetchFn,outFile:out,now:new Date(NOW)});a.equal(r1.ok,true);
  const j=read(out);a.ok(j.points.every(p=>p.check==='fred'));a.equal(j.sources.yahoo.status,'http-429');
  const before=fs.readFileSync(out,'utf8');const r2=await T.run({fetchFn:fake({y:Error('net'),f:500}).fetchFn,outFile:out,now:new Date(NOW+DAY)});
  a.equal(r2.ok,false);a.equal(fs.readFileSync(out,'utf8'),before);});
test('수집: 응답 형식 — 통화 누락·다른 종목/통화·거래소 시간대 누락·같은 날짜 상충·범위 밖 값은 실패, null 종가·미완성 봉은 건너뜀',()=>{
  a.throws(()=>T.parseYahoo(yahooBody(['2026-11-20'],[1400],{symbol:'JPY=X'})));a.throws(()=>T.parseYahoo(yahooBody(['2026-11-20'],[1400],{currency:'JPY'})));
  a.throws(()=>T.parseYahoo(yahooBody(['2026-11-20'],[1400],{currency:undefined})),/yahoo-shape/,'통화 누락');
  a.throws(()=>T.parseYahoo(yahooBody(['2026-11-20'],[1400],{exchangeTimezoneName:undefined})),/yahoo-shape/);
  a.throws(()=>T.parseYahoo(yahooBody(['2026-11-20','2026-11-20'],[1400,1410])),/yahoo-duplicate-conflict/);
  a.deepEqual(T.parseYahoo(yahooBody(['2026-11-20','2026-11-20'],[1400,1400])),{'2026-11-20':1400});
  a.throws(()=>T.parseYahoo(yahooBody(['2026-11-19'],[14.0])),/yahoo-range/);
  a.deepEqual(T.parseYahoo(yahooBody(['2026-11-19','2026-11-20'],[1400,null])),{'2026-11-19':1400});
  a.deepEqual(T.parseYahoo(yahooBody(['2026-11-26','2026-11-27','2026-11-28'],[1400,1401,1402]),'2026-11-28'),{'2026-11-26':1400,'2026-11-27':1401},'오늘 봉 제외');
  // 날짜는 거래소 현지 일자: 런던 여름(BST) 자정 = UTC 전날 23:00
  const ts=Date.parse('2026-07-01T23:00:00Z')/1000,body=JSON.stringify({chart:{result:[{meta:{symbol:'KRW=X',currency:'KRW',exchangeTimezoneName:'Europe/London'},timestamp:[ts],indicators:{quote:[{close:[1380]}]}}]}});
  a.deepEqual(T.parseYahoo(body),{'2026-07-02':1380});
  a.throws(()=>T.parseFred('DATE,DEXJPUS\n2026-11-20,150\n'),/fred-shape/);a.throws(()=>T.parseFred('observation_date,DEXKOUS\n2026-11-20,1400,1\n'),/fred-shape/,'열 3개');
  a.throws(()=>T.parseFred(fredBody(['2026-11-20','2026-11-20'],[1400,1401])),/fred-duplicate/);a.throws(()=>T.parseFred(fredBody(['2026-11-20','2026-11-20'],[null,1401])),/fred-duplicate/);
  a.throws(()=>T.parseFred(fredBody(['2026-11-20'],['abc'])),/fred-shape/);a.throws(()=>T.parseFred(fredBody(['2026-11-20'],[99999])),/fred-range/);a.throws(()=>T.parseFred(fredBody(['2026-13-01'],[1400])),/fred-shape/);
  a.deepEqual(T.parseFred(fredBody(['2026-11-19','2026-11-20'],[1400,null])),{'2026-11-19':1400});});
test('수집: 빈 응답은 성공으로 치지 않음, 점 부족·충돌 5% 초과는 저장 안 함',async()=>{
  const out=tmpFile();
  a.equal((await T.run({fetchFn:fake({y:yahooBody([],[]),f:'observation_date,DEXKOUS\n'}).fetchFn,outFile:out,now:new Date(NOW)})).reason,'both-failed');
  const r=await T.run({fetchFn:fake({y:yahooBody(D,D.map(()=>1400)),f:'observation_date,DEXKOUS\n'}).fetchFn,outFile:out,now:new Date(NOW)});a.equal(r.ok,true);a.equal(r.doc.sources.fred.status,'fred-empty','빈 연준 응답 = 실패 표시');
  fs.rmSync(out);
  a.equal((await T.run({fetchFn:fake({y:yahooBody(D.slice(0,50),D.slice(0,50).map(()=>1400)),f:404}).fetchFn,outFile:out,now:new Date(NOW)})).reason,'too-few-points');
  a.equal((await T.run({fetchFn:fake({y:yahooBody(D,D.map(()=>1400)),f:fredBody(FD,FD.map((d,i)=>i%10===0?1500:1400))}).fetchFn,outFile:out,now:new Date(NOW)})).reason,'too-many-conflicts');
  a.equal(fs.existsSync(out),false);});
// 기존 근거 보전(CR-FX-2)
async function seed(){const out=tmpFile();const r=await T.run({fetchFn:fake({y:yahooBody(D,D.map(()=>1400)),f:fredBody(FD,FD.map(d=>d==='2026-11-02'?1500:1395))}).fetchFn,outFile:out,now:new Date(NOW)});a.equal(r.ok,true);return out;}
test('수집 보전: 정상 진행 — 다음 날 연준이 새 날짜를 채우면 unchecked → ok 승격, 보존 기간 밖 오래된 날짜만 빠짐',async()=>{
  const out=await seed(),D2=D.concat(['2026-11-28']),F2=D.filter(d=>d<='2026-11-24');
  const r=await T.run({fetchFn:fake({y:yahooBody(D2,D2.map(()=>1400)),f:fredBody(F2,F2.map(d=>d==='2026-11-02'?1500:1395))}).fetchFn,outFile:out,now:new Date(NOW+DAY)});
  a.equal(r.ok,true,r.reason);const by=byD(read(out));a.equal(by['2026-11-24'].check,'ok');a.equal(by['2026-11-28'].check,'unchecked');a.equal(by['2026-11-02'].check,'conflict','기존 충돌 유지');
  // 보존 기간(KEEP_DAYS) 이동: 오래된 날짜만 빠지는 것은 정상
  const r2=T.combine(X.parse(read(out),NOW+DAY),{},{},false,false,new Date(Date.parse('2025-11-01T00:00:00Z')+(T.KEEP_DAYS+1)*DAY).toISOString());a.equal(r2.review.length,0);a.equal(r2.points[0].d>'2025-11-01',true);});
test('수집 보전: 연준 장애(야후만 성공)여도 기존 ok/conflict 대조와 연준 값을 잃지 않음 — 새 unchecked로 덮지 않음',async()=>{
  const out=await seed(),D2=D.concat(['2026-11-28']);
  const r=await T.run({fetchFn:fake({y:yahooBody(D2,D2.map(()=>1400)),f:503}).fetchFn,outFile:out,now:new Date(NOW+DAY)});
  a.equal(r.ok,true,r.reason);a.ok(r.retained>0);const j=read(out),by=byD(j);
  a.equal(by['2026-11-20'].check,'ok');a.equal(by['2026-11-20'].fred,1395);a.equal(by['2026-11-02'].check,'conflict');a.equal(by['2026-11-28'].check,'unchecked');
  a.equal(j.sources.fred.status,'http-503');a.equal(j.sources.fred.latest,'2026-11-20');a.equal(j.sources.fred.retained,j.points.filter(p=>p.check!=='unchecked').length);a.equal(j.sources.yahoo.retained,0);a.ok(X.parse(j,NOW+DAY).ok);});
test('수집 보전: 야후 장애(연준만 성공)여도 최근 야후 관측(unchecked)을 잃지 않음, 연준이 새로 채운 날은 기존 야후 값과 대조',async()=>{
  const out=await seed(),F2=D.filter(d=>d<='2026-11-24');
  const r=await T.run({fetchFn:fake({y:429,f:fredBody(F2,F2.map(d=>d==='2026-11-02'?1500:1395))}).fetchFn,outFile:out,now:new Date(NOW+DAY)});
  a.equal(r.ok,true,r.reason);const by=byD(read(out));a.equal(by['2026-11-27'].check,'unchecked');a.equal(by['2026-11-27'].v,1400);a.equal(by['2026-11-24'].check,'ok');a.equal(by['2026-11-24'].v,1400);});
test('수집 보전: 성공한 출처가 기존 날짜를 빠뜨리거나(과거 200일만·최신일 후퇴) 값을 바꾸면 덮지 않고 review-required, 기존 바이트 그대로',async()=>{
  const out=await seed(),before=fs.readFileSync(out,'utf8');
  const cases=[
    ['과거 300일만',{y:yahooBody(D.slice(0,300),D.slice(0,300).map(()=>1400)),f:fredBody(FD,FD.map(d=>d==='2026-11-02'?1500:1395))},/yahoo-missing/],
    ['최신일 후퇴',{y:yahooBody(D.slice(0,-3),D.slice(0,-3).map(()=>1400)),f:fredBody(FD,FD.map(d=>d==='2026-11-02'?1500:1395))},/yahoo-missing 2026-11-27/],
    ['야후 정정',{y:yahooBody(D,D.map(d=>d==='2026-11-10'?1410:1400)),f:fredBody(FD,FD.map(d=>d==='2026-11-02'?1500:1395))},/yahoo-changed 2026-11-10/],
    ['연준 정정',{y:yahooBody(D,D.map(()=>1400)),f:fredBody(FD,FD.map(d=>d==='2026-11-02'?1500:d==='2026-11-12'?1396:1395))},/fred-changed 2026-11-12/],
    ['연준 날짜 소실(충돌 숨김)',{y:yahooBody(D,D.map(()=>1400)),f:fredBody(FD.filter(d=>d!=='2026-11-02'),FD.filter(d=>d!=='2026-11-02').map(()=>1395))},/fred-missing 2026-11-02/]];
  for(const [name,o,re] of cases){const r=await T.run({fetchFn:fake(o).fetchFn,outFile:out,now:new Date(NOW+DAY)});a.equal(r.reason,'review-required',name);a.match(r.review.join(','),re,name);a.equal(fs.readFileSync(out,'utf8'),before,name);}});
test('수집 보전: 기존 파일이 손상·형식 이상·읽기 실패면 덮지 않고 중단',async()=>{
  const o={y:yahooBody(D,D.map(()=>1400)),f:fredBody(FD,FD.map(()=>1395))};
  const out=await seed();fs.writeFileSync(out,'{"version":1,');a.equal((await T.run({fetchFn:fake(o).fetchFn,outFile:out,now:new Date(NOW)})).reason,'existing-invalid');a.equal(fs.readFileSync(out,'utf8'),'{"version":1,');
  const j=read(await seed());j.points[5].check='ok';j.points[5].fred=1;const out2=tmpFile();fs.mkdirSync(path.dirname(out2),{recursive:true});fs.writeFileSync(out2,JSON.stringify(j));
  a.equal((await T.run({fetchFn:fake(o).fetchFn,outFile:out2,now:new Date(NOW)})).reason,'existing-invalid');
  const dir=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'fx-')),'usdkrw.json');fs.mkdirSync(dir);a.equal((await T.run({fetchFn:fake(o).fetchFn,outFile:dir,now:new Date(NOW)})).reason,'existing-unreadable');});
test('수집 워크플로(CR-FX-4): .github/workflows 밖 비활성 초안, 일정 실행 없음, data/fx/usdkrw.json 한 파일만·예상 밖 변경이면 실패, 비밀값 없음',()=>{
  a.equal(fs.existsSync(path.join(ROOT,'.github/workflows/fx-usdkrw.yml')),false,'활성 워크플로 없음');
  const y=fs.readFileSync(path.join(ROOT,'tools/workflow-drafts/fx-usdkrw.yml'),'utf8');a.match(y,/node tools\/fetch-usdkrw\.cjs/);
  a.match(y,/git add -- data\/fx\/usdkrw\.json\n/);a.doesNotMatch(y,/git add (-A|\.|data\/fx\s*\n)/);a.match(y,/unexpected changes/);a.match(y,/set -euo pipefail/);
  a.doesNotMatch(y,/^\s*schedule:/m,'일정 실행 비활성(주석)');a.match(y,/비활성 초안/);a.match(y,/별도 명시 승인/);
  a.doesNotMatch(y,/secrets\./);const t=fs.readFileSync(path.join(ROOT,'tools/fetch-usdkrw.cjs'),'utf8');a.doesNotMatch(t,/process\.env\./);});

// ── 검증 모듈(CR-FX-1)
test('환율 검증: 형식·단위·날짜·순서·범위·미래 수집이 하나라도 이상하면 전체 보류',()=>{
  const good=doc(pts([['2026-11-20',1340],['2026-11-21',1342]]));a.equal(X.parse(good,NOW).ok,true);
  const bad=[null,[],doc([]),doc(pts([['2026-11-21',1340],['2026-11-20',1342]])),doc(pts([['2026-11-20',1340],['2026-11-20',1342]])),doc(pts([['2026-13-01',1340]])),
    doc(pts([['2026-11-20',13.4]])),doc(pts([['2026-11-20',1340,'maybe']])),doc(pts([['2026-11-29',1340]])),doc(pts([['2026-11-20',1340]]),{pair:'USDJPY'}),doc(pts([['2026-11-20',1340]]),{unit:'USD per KRW'}),
    doc(pts([['2026-11-20',1340]]),{version:2}),doc(pts([['2026-11-20',1340]]),{fetchedAt:'2026-11-28T01:05:01.000Z'}),doc(pts([['2026-11-20',1340]]),{fetchedAt:'2026-11-28'}),doc(pts([['2026-11-20',NaN]])),doc(pts([['2026-11-20',1340]]),{points:'x'})];
  bad.forEach((d,i)=>a.equal(X.parse(d,NOW).ok,false,'bad '+i));for(const n of [NaN,null,'1'])a.equal(X.parse(good,n).ok,false);});
test('환율 검증(CR-FX-1): 대조 상태는 고유 문자열 4개만 — prototype 이름·배열·비문자열 거부',()=>{
  for(const c of ['constructor','toString','__proto__','hasOwnProperty',['ok'],1,null,true,'OK']){const d=doc([{d:'2026-11-20',v:1340,fred:1340,check:c}]);a.equal(X.parse(d,NOW).ok,false,String(c));}});
test('환율 검증(CR-FX-1): 각 날짜의 대조 상태와 연준 값·실제 1% 계산 결속 — 허위 ok·허위 conflict·연준 값 누락/불일치·여분 필드 거부',()=>{
  const one=(p)=>X.parse(doc([p]),NOW).ok;
  a.equal(one({d:'2026-11-20',v:1400,fred:1395,check:'ok'}),true);a.equal(one({d:'2026-11-20',v:1500,fred:1395,check:'conflict'}),true);
  a.equal(one({d:'2026-11-20',v:1500,fred:1395,check:'ok'}),false,'허위 ok(7.5% 차이)');a.equal(one({d:'2026-11-20',v:1400,fred:1395,check:'conflict'}),false,'허위 conflict');
  a.equal(one({d:'2026-11-20',v:1400,check:'ok'}),false,'ok인데 연준 값 없음');a.equal(one({d:'2026-11-20',v:1400,fred:'1395',check:'ok'}),false,'연준 값 문자열');
  a.equal(one({d:'2026-11-20',v:1400,fred:1395,check:'unchecked'}),false,'unchecked인데 연준 값 있음');a.equal(one({d:'2026-11-20',v:1400,check:'unchecked'}),true);
  a.equal(one({d:'2026-11-20',v:1400,fred:1395,check:'fred'}),false,'연준 단독인데 값 다름');a.equal(one({d:'2026-11-20',v:1395,fred:1395,check:'fred'}),true);
  a.equal(one({d:'2026-11-20',v:1400,fred:13.95,check:'conflict'}),false,'연준 값 단위 이상');a.equal(one({d:'2026-11-20',v:1400,check:'unchecked',note:'x'}),false,'여분 필드');});
test('환율 검증(CR-FX-1): 출처·대조 메타데이터 계약 — 허용차·verification·sources 누락/형식 이상·두 출처 모두 실패면 거부',()=>{
  const P1=pts([['2026-11-20',1340]]),ok=(e)=>X.parse(doc(P1,e),NOW).ok;
  a.equal(ok({}),true);a.equal(ok({tolerance:0.05}),false);a.equal(ok({tolerance:'0.01'}),false);a.equal(ok({verification:'verified'}),false);
  a.equal(ok({sources:undefined}),false);a.equal(ok({sources:{yahoo:srcFor(P1).yahoo}}),false);a.equal(ok({sources:[]}),false);
  a.equal(ok({sources:srcFor(P1,{yahoo:{status:'http-429',retained:1},fred:{status:'http-500',retained:1}})}),false,'둘 다 실패');
  a.equal(ok({sources:srcFor(P1,{yahoo:{url:'http://x'}})}),false);a.equal(ok({sources:srcFor(P1,{yahoo:{latest:'2026-02-30'}})}),false);
  const p=X.parse(doc(pts([['2026-11-19',1339],['2026-11-20',1340,'unchecked']])),NOW);a.equal(p.latest,'2026-11-20');a.equal(p.lastChecked,'2026-11-19');a.deepEqual(p.sources,{yahoo:'ok',fred:'ok'});});
test('환율 조회(CR-FX-1): 가장 가까운 관측일이 충돌이면 이전 정상값으로 넘어가지 않고 보류, 결측·휴일 대체는 대체일·시차 표시',()=>{
  const p=X.parse(doc(pts([['2026-11-13',1330],['2026-11-18',1332,'unchecked'],['2026-11-19',1500,'conflict'],['2026-11-20',1340,'fred']])),NOW);
  a.deepEqual(X.at(p,'2026-11-20'),{ok:true,d:'2026-11-20',v:1340,check:'fred',lagDays:0,substituted:false});
  a.deepEqual(X.at(p,'2026-11-19'),{ok:false,reason:'fx-source-conflict',d:'2026-11-19'},'충돌일 + 직전 정상값 → 보류');
  const s=X.at(p,'2026-11-22');a.equal(s.d,'2026-11-20');a.equal(s.lagDays,2);a.equal(s.substituted,true);
  a.equal(X.at(p,'2026-11-24').d,'2026-11-20');a.equal(X.at(p,'2026-11-25').reason,'fx-date-missing');a.equal(X.at(p,'2026-11-17').d,'2026-11-13','4일 경계 포함');a.equal(X.at(p,'2026-11-12').reason,'fx-date-missing');
  const c=X.parse(doc(pts([['2026-11-19',1500,'conflict']])),NOW);a.equal(X.at(c,'2026-11-20').reason,'fx-source-conflict');a.equal(X.at(p,'2026-02-30').ok,false);});
test('원화 환산: (1+달러 수익률)×(끝 환율/시작 환율)−1 — 달러 +10%, 환율 +10% → 원화 +21%; 미검증·연준 단독·대체일 경고',()=>{
  const p=X.parse(doc(pts([['2026-11-02',1300],['2026-11-20',1430,'unchecked'],['2026-11-21',1170],['2026-11-23',1170,'fred']])),NOW);
  const r=X.toKrwReturn(p,10,'2026-11-02','2026-11-20');a.equal(r.ok,true);near(r.valuePct,21);a.equal(r.unchecked,true);a.deepEqual(r.warnings,['benchmark-fx-converted','fx-official-unchecked']);
  const r2=X.toKrwReturn(p,10,'2026-11-02','2026-11-22');near(r2.valuePct,-1);a.equal(r2.unchecked,false);a.deepEqual(r2.warnings,['benchmark-fx-converted','fx-prior-day-used']);
  a.ok(X.toKrwReturn(p,10,'2026-11-02','2026-11-23').warnings.includes('fx-single-source-official'));
  a.equal(X.toKrwReturn(p,NaN,'2026-11-02','2026-11-20').ok,false);a.equal(X.toKrwReturn(p,10,'2026-10-01','2026-11-20').reason,'fx-date-missing');});

// ── 앱 연결(portfolio_v5.html 인라인 스크립트, 외부 요청 없음)
function app(fxDoc,opt){
  const {JSDOM}=require('jsdom');const html=fs.readFileSync(path.join(ROOT,'portfolio_v5.html'),'utf8');
  const dom=new JSDOM(html,{runScripts:'outside-only',url:'https://offline.invalid/'}),w=dom.window,net=[],timers=[];
  const mem=()=>{const m=new Map();return {get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
  Object.defineProperty(w,'localStorage',{value:mem()});Object.defineProperty(w,'sessionStorage',{value:mem()});
  class FixedDate extends Date{constructor(...x){super(...(x.length?x:[NOW]));}static now(){return NOW;}}w.Date=FixedDate;
  for(const n of ['XMLHttpRequest','WebSocket','EventSource','open'])w[n]=()=>{net.push(n);throw Error('external '+n);};
  const state={doc:fxDoc};
  w.fetch=(u)=>{net.push(String(u));if(!/^\.\/data\/fx\/usdkrw\.json$/.test(String(u)))throw Error('external '+u);
    if(state.throwSync)throw Error('sync');if(state.hold)return new Promise((r)=>{state.release=(d2)=>r({ok:true,status:200,json:async()=>JSON.parse(JSON.stringify(d2))});});const d=state.doc;return d===undefined?Promise.resolve({ok:false,status:404,json:async()=>({})}):Promise.resolve({ok:true,status:200,json:async()=>JSON.parse(JSON.stringify(d))});};
  w.setTimeout=(f,ms)=>{timers.push({f,ms});return timers.length;};w.clearTimeout=()=>{};w.setInterval=w.requestAnimationFrame=()=>1;w.clearInterval=()=>{};w.alert=w.confirm=()=>true;
  const noop=()=>{},ctx=new Proxy({},{get:()=>noop,set:()=>true});w.HTMLCanvasElement.prototype.getContext=()=>ctx;w.HTMLElement.prototype.scrollIntoView=noop;
  w.addEventListener=noop;const listen=w.document.addEventListener.bind(w.document);w.document.addEventListener=(n,f,o)=>{if(n!=='DOMContentLoaded')listen(n,f,o);};
  for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))if(!/\bsrc\s*=/.test(m[1])&&m[2].trim())w.eval(m[2]);
  for(const f of ['has/fx-history.js','has/snapshot-policy.js','has/return-assessment.js'])w.eval(fs.readFileSync(path.join(ROOT,f),'utf8'));
  let renders=0;if(!(opt&&opt.realRender))w.renderAllReturnsTables=()=>{renders++;};else{const orig=w.renderAllReturnsTables;w.renderAllReturnsTables=()=>{renders++;};w.__origRenderAll=orig;}
  // 지수 이력은 합성(선택 규칙 자체는 benchmark-history-policy 시험이 담당): 지수 관측일 = 요청 시각의 UTC 날짜, KS200 = 100+일수×0.01, QQQ = 100+일수×0.02
  const close=opt&&opt.close||{KS200:{'2026-11-02':100,'2026-11-20':105},QQQ:{'2026-11-02':100,'2026-11-20':110}};
  w.HASBenchmarkHistory={selectPointAtOrBefore:(h,id,ts)=>{if(typeof close==='function')return close(id,ts);const d=new Date(ts).toISOString().slice(0,10)<'2026-11-10'?'2026-11-02':'2026-11-20';return {ok:true,date:d,point:{close:close[id][d]}};}};
  w.eval('_benchState={ok:true,series:{}};');
  return {w,net,timers,state,renders:()=>renders,close:()=>dom.window.close()};}
const tick=async()=>{for(let i=0;i<20;i++)await new Promise(r=>setImmediate(r));};
const FROM=Date.parse('2026-11-02T06:00:00Z'),TO=Date.parse('2026-11-20T06:00:00Z');
const FX=doc(pts([['2026-11-02',1300],['2026-11-20',1430,'unchecked']]));
test('앱: 환율 자료 받기 전에는 이전과 같음(전체=혼합, 해외=USD, 알파 보류), 받은 뒤 수익률 표만 다시 그림',async()=>{
  const h=app(FX);try{
    const b0=h.w.benchmarkAssessmentForInterval('all',FROM,TO);a.equal(b0.currency,'mixed');near(b0.valuePct,5*0.2+10*0.8);a.ok(b0.warnings.includes('fx-history-unavailable'));a.match(b0.detail,/기준 통화 KRW\/USD 혼합/);
    a.deepEqual(h.net,['./data/fx/usdkrw.json']);await tick();a.equal(h.renders(),1,'받은 뒤 다시 그림');
    const b1=h.w.benchmarkAssessmentForInterval('all',FROM,TO);a.equal(b1.currency,'KRW');near(b1.valuePct,5*0.2+21*0.8);a.equal(b1.status,'unverified');
    a.ok(b1.warnings.includes('benchmark-fx-converted')&&b1.warnings.includes('fx-official-unchecked'));a.match(b1.detail,/환율 2026-11-02 1300원 → 2026-11-20 1430원/);a.match(b1.detail,/기준 통화 원화\(달러 지수 환산\)/);
    for(const k of ['ov','pen']){const b=h.w.benchmarkAssessmentForInterval(k,FROM,TO);a.equal(b.currency,'KRW');near(b.valuePct,21);}
    for(const k of ['dom','gen']){const b=h.w.benchmarkAssessmentForInterval(k,FROM,TO);a.equal(b.currency,'KRW');near(b.valuePct,5);a.ok(!b.warnings.includes('benchmark-fx-converted'));}
    a.equal(h.net.length,1,'6시간 안 재요청 없음');
  }finally{h.close();}});
test('앱(CR-FX-3): 환율 자료가 있는데 그 기간 환산이 안 되면 달러 값으로 대체하지 않고 보류(원화 통화·사유 유지)',async()=>{
  const h=app(doc(pts([['2026-11-02',1300],['2026-11-20',1600,'conflict']])));try{h.w.fxHistoryParsed();await tick();
    for(const k of ['all','ov']){const b=h.w.benchmarkAssessmentForInterval(k,FROM,TO);a.equal(b.status,'hold',k);a.equal(b.valuePct,null,k);a.equal(b.currency,'KRW',k);a.ok(b.reasons.includes('fx-source-conflict'),k);a.match(b.detail,/환율 보류 .*충돌일 2026-11-20/);}
  }finally{h.close();}
  const h2=app(doc(pts([['2026-11-20',1430]])));try{h2.w.fxHistoryParsed();await tick();
    const m=h2.w.benchmarkAssessmentForInterval('ov',FROM,TO);a.equal(m.status,'hold');a.ok(m.reasons.includes('fx-date-missing'));a.equal(m.valuePct,null);
  }finally{h2.close();}});
test('앱: 원화 환산 지수로 알파 계산(입출금 반영 수익률 − 원화 환산 지수), 환율 없거나 충돌이면 알파 보류',async()=>{
  const snap=(ts,price)=>{const r=P.evaluate({key:'gen',now:ts,accounts:{gen:[{id:1,ticker:'SYN',quantity:10,currentPrice:price,avgPrice:80}]},freshPrice:{'KR:SYN':true},quoteMeta:{'KR:SYN':ts-1,FX:ts-1},quoteValues:{'KR:SYN':price,FX:1400},fx:1400});a.equal(r.ok,true);return r.snapshot;};
  const s0=snap(FROM,100),s1=snap(TO,130);
  const run=async(fxDoc)=>{const h=app(fxDoc);try{h.w.benchmarkAssessmentForInterval('all',FROM,TO);await tick();const b=h.w.benchmarkAssessmentForInterval('all',s0.ts,s1.ts);delete b.detail;
    return R.assess({key:'gen',records:[s0],targetTs:s0.ts,endTs:s1.ts,currentCandidate:s1,flows:[],benchmark:b});}finally{h.close();}};
  const r=await run(FX);a.equal(r.dietz.valuePct!=null,true);near(r.alpha.valuePct,r.dietz.valuePct-(5*0.2+21*0.8),1e-9);a.equal(r.alpha.status,'unverified');a.ok(!r.alpha.reasons.includes('benchmark-currency-mismatch'));
  const none=await run(undefined);a.equal(none.alpha.status,'hold');a.ok(none.alpha.reasons.includes('benchmark-currency-mismatch'));
  const bad=await run(doc(pts([['2026-11-20',1430]]),{pair:'EURKRW'}));a.equal(bad.alpha.status,'hold','형식 이상 문서는 쓰지 않음');
  const conflict=await run(doc(pts([['2026-11-02',1300],['2026-11-20',1600,'conflict']])));a.equal(conflict.alpha.status,'hold');a.ok(conflict.alpha.reasons.includes('fx-source-conflict'));
  const falseOk=await run(doc([{d:'2026-11-02',v:1300,fred:1300,check:'ok'},{d:'2026-11-20',v:1600,fred:1400,check:'ok'}]));a.equal(falseOk.alpha.status,'hold','허위 ok 문서 거부');a.ok(falseOk.alpha.reasons.includes('benchmark-currency-mismatch'));});
// 실제 DOM 렌더: 여러 기간에 원화 성공·기간 결측·충돌이 섞인 표
const DOM_NOW=Date.parse('2026-11-28T01:00:00Z');
function closeByDay(id,ts){const d=new Date(ts).toISOString().slice(0,10),n=Math.round((Date.parse(d+'T00:00:00Z')-Date.parse('2020-01-01T00:00:00Z'))/DAY);return {ok:true,date:d,point:{close:id==='QQQ'?100+n*0.02:100+n*0.01}};}
function mixedFx(){const ps=[];for(const d of days('2026-05-20',192)){if(d>'2026-11-27')break;
  if(d>='2026-10-24'&&d<='2026-10-29')continue;            // 1개월 시작(10-29) 근처 4일 안 결측
  if(d==='2026-08-30')ps.push({d,v:1500,fred:1400,check:'conflict'});   // 3개월 시작일 충돌
  else ps.push({d,v:1400,fred:1400,check:'ok'});}
  ps[ps.length-1]={d:ps[ps.length-1].d,v:1400,check:'unchecked'};return doc(ps);}
test('앱 DOM(CR-FX-3): 실제 수익률 표 렌더 — 원화 환산 성공 기간은 값, 환율 결측·충돌 기간은 "-"와 한국어 사유, 제목·안내에 환율 상태',async()=>{
  const h=app(mixedFx(),{close:closeByDay});const w=h.w;try{
    w.fxHistoryParsed();await tick();
    const rows={};for(const [label,days_] of [['1주',7],['1개월',30],['3개월',90],['6개월',180]]){const b=w.benchmarkAssessmentForInterval('ov',NOW-days_*DAY,NOW);rows[label]=b;}
    a.equal(rows['1주'].status,'unverified');a.equal(rows['1주'].currency,'KRW');a.ok(rows['1주'].warnings.includes('fx-official-unchecked'));
    a.equal(rows['1개월'].status,'hold');a.ok(rows['1개월'].reasons.includes('fx-date-missing'));
    a.equal(rows['3개월'].status,'hold');a.ok(rows['3개월'].reasons.includes('fx-source-conflict'));
    a.equal(rows['6개월'].status,'unverified');
    // 실제 DOM: renderReturnsTable의 제목·안내 + returnRowHtml 행
    const el=w.document.createElement('div');el.id='fxTestTable';w.document.body.appendChild(el);
    const S=(ts,price)=>{const r=P.evaluate({key:'ov',now:ts,accounts:{ov:[{id:1,ticker:'SYN',quantity:10,currentPrice:price,avgPrice:80}]},freshPrice:{'US:SYN':true},quoteMeta:{'US:SYN':ts-1,FX:ts-1},quoteValues:{'US:SYN':price,FX:1400},fx:1400});a.equal(r.ok,true,JSON.stringify(r.reasons||r));return r.snapshot;};
    const W=(o)=>w.JSON.parse(JSON.stringify(o)),s0=W(S(NOW-200*DAY,100));w.eval('snapshots.ov=[];');for(const d of [180,90,30,7])w.snapshots.ov.push(W(S(NOW-d*DAY,100+d/10)));const cur=W(S(NOW,120));w.snapshotEvaluation=()=>({ok:true,snapshot:cur});   // 창 쪽 객체로(판정 모듈의 일반 객체 검사)
    w.getBenchDataLatestLabel=()=>({text:'합성 관측일',source:'합성 출처'});w.getBenchFetchTimeLabel=()=>({text:'합성 수신'});   // 지수 출처 표시는 이 시험 범위 밖
    w.renderReturnsTable('ov','fxTestTable');const text=el.textContent;
    a.match(text,/해외 ETF 관측 수익률 \(원화 환산\)/);a.match(text,/환율 자료 수집 2026\.11\.28/);a.match(text,/최근 관측일 2026-11-27/);a.match(text,/연준 대조 최근 2026-11-26/);
    a.doesNotMatch(text,/\b(fx|benchmark)-[a-z-]+\b/,'영문 코드 노출 없음');
    a.match(text,/환율 출처 간 1% 넘는 차이 · 사용 안 함/);a.match(text,/지수 관측일 근처 환율 없음/);a.match(text,/1주: \+[\d.]+% \(미검증 참고값\)/);a.match(text,/3개월: 계산 안 함/);a.match(text,/1개월: 계산 안 함/);a.match(text,/기준 통화 원화\(달러 지수 환산\)/);
    a.doesNotMatch(text,/USD\)/,'달러 제목 없음');
  }finally{h.close();}});
test('앱(CR-FX-3): 갱신 실패 후 이전 자료 사용은 경고·실패 시각 분리 표시, 다음 성공 시 해제; 처음부터 실패면 USD 그대로 알파 보류',async()=>{
  const h=app(FX);const w=h.w;try{
    w.fxHistoryParsed();await tick();a.equal(w.benchmarkAssessmentForInterval('ov',FROM,TO).warnings.includes('fx-refresh-failed'),false);
    h.state.doc=doc(pts([['2026-11-20',1430]]),{pair:'EURKRW'});w.eval('_fxState.at=0;');w.fxHistoryParsed();await tick();
    const b=w.benchmarkAssessmentForInterval('ov',FROM,TO);a.equal(b.status,'unverified');near(b.valuePct,21);a.ok(b.warnings.includes('fx-refresh-failed'),'이전 자료 사용 경고');
    a.match(w.fxStatusText(),/최근 갱신 실패\(2026\.11\.28 \d\d:\d\d · 형식 이상\) — 이전 자료 사용 중/);a.equal(h.renders(),2,'실패해도 경고 표시 위해 다시 그림');
    h.state.doc=FX;w.eval('_fxState.at=0;');w.fxHistoryParsed();await tick();a.equal(w.benchmarkAssessmentForInterval('ov',FROM,TO).warnings.includes('fx-refresh-failed'),false,'복구');a.doesNotMatch(w.fxStatusText(),/갱신 실패/);
  }finally{h.close();}
  const n=app(undefined);try{n.w.fxHistoryParsed();await tick();const b=n.w.benchmarkAssessmentForInterval('ov',FROM,TO);a.equal(b.currency,'USD');a.ok(b.warnings.includes('fx-history-unavailable'));a.match(n.w.fxStatusText(),/환율 자료 없음 \(불러오기 실패 .* · 응답 실패\) · 달러 지수는 USD 그대로, 알파 보류/);a.equal(n.renders(),1,'첫 실패도 표를 다시 그려 실패 표시(CR-FX-R2-3)');}finally{n.close();}});
test('앱: 화면 문구 — 환율 연결 시 "원화 환산" 표시, 보류 사유 한국어, 안내 문구에 출처·대조 기준',()=>{
  const html=fs.readFileSync(path.join(ROOT,'portfolio_v5.html'),'utf8');a.match(html,/fxOk\?"원화 환산"/);
  for(const k of ['benchmark-fx-converted','fx-official-unchecked','fx-history-unavailable','fx-date-missing','fx-source-conflict','fx-single-source-official','fx-prior-day-used','fx-refresh-failed'])a.match(html,new RegExp('"'+k+'":"[^"]+"'));
  a.match(html,/미국 연준 H\.10 공식값과 1% 이내 대조/);a.match(html,/달러 값으로 대신하지 않고 보류/);a.match(html,/<script defer src="has\/fx-history\.js"><\/script>/);
  const mod=fs.readFileSync(path.join(ROOT,'has/fx-history.js'),'utf8').replace(/^\s*\/?\*.*$/gm,'');a.doesNotMatch(mod,/\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|import)\s*\(/,'모듈은 네트워크 요청 없음');
  a.deepEqual((mod.match(/https?:\/\/[^'"\s]+/g)||[]).sort(),[X.SOURCES.fred.url,X.SOURCES.yahoo.url].sort(),'주소는 출처 식별용 고정값 2개뿐');});

// ── 지피 CR-FX-R2-1: 날짜 계약(요청 범위 ⊇ 보존 창)·연속 수집 롤링·최종 후보 충돌 관문
const addY=(d,n)=>{const [y,m,dd]=d.split('-').map(Number);const t=new Date(Date.UTC(y+n,m-1,dd));if(t.getUTCMonth()!==m-1)t.setUTCDate(0);return t.toISOString().slice(0,10);};   // 2월 29일 → 2월 28일
const span=(from,toEx)=>{const out=[];for(let t=Date.parse(from+'T00:00:00Z');;t+=DAY){const d=new Date(t).toISOString().slice(0,10);if(d>=toEx)break;out.push(d);}return out;};
test('수집 날짜 계약(CR-FX-R2-1): 야후 range=10y 시작일은 어떤 날(윤년·월말 포함)에도 보존 창 시작보다 52일 이상 앞 — 창 안 누락은 롤링이 아님',()=>{
  a.equal(T.KEEP_DAYS,X.KEEP_DAYS);a.match(T.YAHOO_URL,/[?&]range=10y(&|$)/);a.equal(T.YAHOO_URL,X.SOURCES.yahoo.url);a.equal(T.FRED_URL,X.SOURCES.fred.url);
  for(let t=Date.parse('2023-01-01T00:00:00Z');t<Date.parse('2033-01-01T00:00:00Z');t+=DAY){const today=new Date(t).toISOString().slice(0,10),start=addY(today,-10),cut=X.cutOf(today+'T00:00:00.000Z');
    const margin=(Date.parse(cut+'T00:00:00Z')-Date.parse(start+'T00:00:00Z'))/DAY;if(margin<52)a.fail(today+' 여유 '+margin+'일');}});
function tenYear(stampIso,opt){const today=stampIso.slice(0,10),ys=span(addY(today,-10),today).filter(d=>!(opt&&opt.dropY||[]).includes(d)),fs_=span('2010-01-01',new Date(Date.parse(today+'T00:00:00Z')-7*DAY).toISOString().slice(0,10));
  return fake({y:yahooBody(ys,ys.map(()=>1400)),f:fredBody(fs_,fs_.map(()=>1395))}).fetchFn;}
test('수집 롤링(CR-FX-R2-1): 10년 범위 합성 응답으로 두 번 연속 수집 — 하루 밀린 정상 롤링은 저장, 창 안 날짜 누락은 review-required(윤년 경계 포함)',async()=>{
  for(const [d1,d2] of [['2026-11-28','2026-11-29'],['2028-02-28','2028-02-29'],['2028-02-29','2028-03-01'],['2026-12-31','2027-01-01']]){
    const out=tmpFile(),s1=d1+'T01:00:00.000Z',s2=d2+'T01:00:00.000Z';
    const r1=await T.run({fetchFn:tenYear(s1),outFile:out,now:new Date(s1)});a.equal(r1.ok,true,d1+' '+r1.reason);a.equal(r1.doc.points[0].d,X.cutOf(s1),'첫 날짜 = 보존 창 시작');
    const before=fs.readFileSync(out,'utf8');
    const inWin=new Date(Date.parse(X.cutOf(s2)+'T00:00:00Z')+3*DAY).toISOString().slice(0,10);
    const bad=await T.run({fetchFn:tenYear(s2,{dropY:[inWin]}),outFile:out,now:new Date(s2)});a.equal(bad.reason,'review-required',d2);a.deepEqual(bad.review,['yahoo-missing '+inWin]);a.equal(fs.readFileSync(out,'utf8'),before);
    const r2=await T.run({fetchFn:tenYear(s2),outFile:out,now:new Date(s2)});a.equal(r2.ok,true,d2+' '+r2.reason);a.equal(r2.doc.points[0].d,X.cutOf(s2),'하루 밀린 정상 롤링');
    a.ok(X.parse(r2.doc,Date.parse(s2)).ok);a.ok(X.continuity(X.parse(r1.doc,Date.parse(s2)),X.parse(r2.doc,Date.parse(s2))).ok,'앱 연속성도 정상 롤링 허용');}});
async function seedUnchecked(){const out=tmpFile(),F0=D.filter(d=>d<='2026-10-20');   // 10-21 이후 야후 단독(unchecked) 38일
  const r=await T.run({fetchFn:fake({y:yahooBody(D,D.map(()=>1400)),f:fredBody(F0,F0.map(d=>d==='2026-10-02'?1500:1395))}).fetchFn,outFile:out,now:new Date(NOW)});a.equal(r.ok,true,r.reason);return out;}
test('수집 충돌 관문(CR-FX-R2-1): 야후 장애 중 연준이 기존 야후 단독 날짜를 대량 충돌로 채우면 저장 안 함(기존 바이트), 정상 신규 대조·기존 충돌 보전·소수 진짜 충돌은 저장',async()=>{
  const F2=D.filter(d=>d<='2026-11-24');
  let out=await seedUnchecked();const before=fs.readFileSync(out,'utf8');
  const bad=await T.run({fetchFn:fake({y:429,f:fredBody(F2,F2.map(d=>d==='2026-10-02'?1500:d>'2026-10-20'?1500:1395))}).fetchFn,outFile:out,now:new Date(NOW+DAY)});
  a.equal(bad.reason,'too-many-conflicts');a.ok(bad.gate.newConflicts>=20&&bad.gate.newPairs===bad.gate.newConflicts,JSON.stringify(bad.gate));a.equal(fs.readFileSync(out,'utf8'),before,'기존 바이트');
  // 같은 대량 충돌을 이번 응답끼리 비교하던 이전 관문은 통과시켰음(분모 0) — 반례 확인
  a.equal(T.combine(null,{},T.parseFred(fredBody(F2,F2.map(()=>1500))),false,true,new Date(NOW+DAY).toISOString()).points.filter(p=>p.check==='conflict').length,0);
  const okRun=await T.run({fetchFn:fake({y:429,f:fredBody(F2,F2.map(d=>d==='2026-10-02'?1500:1395))}).fetchFn,outFile:out,now:new Date(NOW+DAY)});
  a.equal(okRun.ok,true,okRun.reason);const by=byD(read(out));a.equal(by['2026-10-02'].check,'conflict','기존 충돌 보전');a.equal(by['2026-11-24'].check,'ok','새 대조 성공');a.equal(by['2026-11-27'].check,'unchecked','야후 값 보전');
  out=await seedUnchecked();
  const few=await T.run({fetchFn:fake({y:429,f:fredBody(F2,F2.map(d=>d==='2026-10-02'||d==='2026-11-05'?1500:1395))}).fetchFn,outFile:out,now:new Date(NOW+DAY)});
  a.equal(few.ok,true,'진짜 충돌 1건(1/35)은 저장 후 앱이 그날만 보류');a.equal(byD(read(out))['2026-11-05'].check,'conflict');
  const g=T.conflictGate(null,[{d:'2026-11-01',v:1400,fred:1500,check:'conflict'}]);a.equal(g.ok,false,'전체 비율 관문은 그대로(5% 우회 없음)');});

// ── 지피 CR-FX-R2-2: 출처 메타데이터 결속, 본문 스트림 상한·30초 제한
test('환율 검증(CR-FX-R2-2): 출처 교환·임의 주소·허위 정상·미래/누락/불일치 latest·정의 밖 실패 코드·이어쓴 개수 불일치·보존 창 밖 날짜 거부, 정상 부분 장애 허용',()=>{
  const P=pts([['2026-11-19',1339],['2026-11-20',1340,'unchecked']]),ok=(o,ex)=>X.parse(doc(P,Object.assign({sources:srcFor(P,o)},ex||{})),NOW).ok;
  a.equal(ok({}),true);
  a.equal(ok({yahoo:{name:X.SOURCES.fred.name,url:X.SOURCES.fred.url},fred:{name:X.SOURCES.yahoo.name,url:X.SOURCES.yahoo.url}}),false,'출처 교환');
  a.equal(ok({yahoo:{url:'https://example.invalid/'}}),false,'임의 주소');a.equal(ok({fred:{name:'FRED'}}),false,'이름 다름');
  a.equal(ok({yahoo:{latest:'2099-01-01'}}),false,'미래 latest');a.equal(ok({yahoo:{latest:null}}),false,'latest 누락');a.equal(ok({fred:{latest:'2026-11-20'}}),false,'연준 latest 불일치(11-20은 야후 단독)');
  a.equal(ok({yahoo:{retained:undefined}}),false);a.equal(ok({yahoo:{extra:1}}),false,'여분 필드');a.equal(ok({yahoo:{retained:1}}),false,'성공인데 이어쓴 값');
  const U=pts([['2026-11-19',1339,'unchecked'],['2026-11-20',1340,'unchecked']]);
  a.equal(X.parse(doc(U,{sources:srcFor(U,{fred:{status:'ok'}})}),NOW).ok,false,'연준 관측 0개인데 정상 = 허위 정상');
  a.equal(X.parse(doc(U),NOW).ok,true,'연준 실패 표시면 통과');
  a.equal(ok({fred:{status:'oops',retained:1}}),false,'정의 밖 실패 코드');a.equal(ok({fred:{status:'yahoo-shape',retained:1}}),false,'다른 출처 코드');
  a.equal(ok({fred:{status:'http-503',retained:0}}),false,'실패 출처 값인데 이어쓴 개수 불일치');a.equal(ok({fred:{status:'timeout',retained:1}}),true,'정상 부분 장애(연준 값 1개 이어씀)');
  a.equal(ok({yahoo:{status:'http-429',retained:2},fred:{status:'fred-empty',retained:1}}),false,'둘 다 실패');
  const old=pts([['2016-01-01',1100],['2026-11-20',1340]]);a.equal(X.parse(doc(old),NOW).ok,false,'보존 창 밖 날짜');
  for(const c of ['timeout','too-large','no-body','http-404','yahoo-shape','yahoo-empty'])a.equal(X.failCode('yahoo',c),true,c);for(const c of ['http-99','http-abc','fred-shape','','ok'])a.equal(X.failCode('yahoo',c),false,c);});
test('수집(CR-FX-R2-2): 본문 길이 표시가 없어도 스트림 바이트가 8MB를 넘는 순간 취소, 본문 없음은 실패',async()=>{
  let pulled=0,cancelled=false;const big=new ReadableStream({pull(c){pulled+=1<<20;c.enqueue(new Uint8Array(1<<20));},cancel(){cancelled=true;}});
  const r=await T.getText(async()=>({status:200,headers:{get:()=>null},body:big}),T.YAHOO_URL);a.deepEqual(r,{fail:'too-large'});a.ok(cancelled,'스트림 취소');a.ok(pulled<=T.MAX_BYTES+(2<<20),'상한 직후 멈춤 '+pulled);
  a.deepEqual(await T.getText(async()=>({status:200,headers:{get:()=>null},text:async()=>'x'}),T.YAHOO_URL),{fail:'no-body'});
  a.deepEqual(await T.getText(async()=>({status:200,headers:{get:()=>String(T.MAX_BYTES+1)},body:stream('x')}),T.YAHOO_URL),{fail:'too-large'});
  a.deepEqual(await T.getText(async()=>undefined,T.YAHOO_URL),{fail:'http-none'});
  const ok=await T.getText(async()=>({status:200,headers:{get:()=>null},body:stream('가나다'.repeat(50000),7)}),T.FRED_URL);a.equal(ok.text,'가나다'.repeat(50000),'여러 조각 UTF-8 경계');});
test('수집(CR-FX-R2-2): 실제 30초 제한 — 본문이 멈추면 정확히 30초에 취소·timeout, 기존 파일의 그 출처 값 보전',async(t)=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let cancelled=false,aborted=false;const stall=new ReadableStream({pull(){return new Promise(()=>{});},cancel(){cancelled=true;}});
  let done=null;const p=T.getText(async(u,opt)=>{opt.signal.addEventListener('abort',()=>{aborted=true;});return {status:200,headers:{get:()=>null},body:stall};},T.YAHOO_URL).then(r=>{done=r;});
  for(let i=0;i<5;i++)await new Promise(r=>setImmediate(r));
  t.mock.timers.tick(T.TIMEOUT_MS-1);for(let i=0;i<5;i++)await new Promise(r=>setImmediate(r));a.equal(done,null,'29.999초엔 대기');
  t.mock.timers.tick(1);await p;a.deepEqual(done,{fail:'timeout'});a.ok(aborted,'요청 취소 신호');a.ok(cancelled,'본문 스트림 취소');
  t.mock.timers.reset();
  const out=await seed();const r=await T.run({timeoutMs:30,fetchFn:fake({y:()=>({status:200,headers:{get:()=>null},body:new ReadableStream({pull(){return new Promise(()=>{});}})}),f:fredBody(FD,FD.map(d=>d==='2026-11-02'?1500:1395))}).fetchFn,outFile:out,now:new Date(NOW+DAY)});
  a.equal(r.ok,true,r.reason);const j=read(out);a.equal(j.sources.yahoo.status,'timeout');a.equal(j.sources.yahoo.retained,j.points.filter(p=>p.check!=='fred').length);a.equal(byD(j)['2026-11-27'].v,1400,'야후 값 보전');a.ok(X.parse(j,NOW+DAY).ok);});

// ── 지피 CR-FX-R2-3: 앱 갱신 종료 경로 공통 처리, 낡은 응답·근거 후퇴 거부
const later=(d,iso)=>Object.assign(JSON.parse(JSON.stringify(d)),{fetchedAt:iso});
test('연속성(CR-FX-R2-3): 수집 시각·관측일 후퇴, 같은 세대 다른 내용, 창 안 날짜 소실·값 변경·충돌 삭제 거부 / 정상 대조 승격·새 날짜·롤링 허용',()=>{
  const base=doc(pts([['2026-11-02',1300],['2026-11-10',1600,'conflict'],['2026-11-20',1430,'unchecked'],['2026-11-21',1431,'fred']])),P0=X.parse(base,NOW);a.ok(P0.ok);
  const C=(d,same)=>X.continuity(P0,X.parse(d,NOW+DAY),same).reason||'ok';
  a.equal(C(later(base,'2026-11-27T00:00:00.000Z')),'fx-stale','수집 시각 후퇴');
  a.equal(C(base,true),'ok','같은 문서');a.equal(C(doc(pts([['2026-11-02',1300],['2026-11-10',1600,'conflict'],['2026-11-20',1431,'unchecked'],['2026-11-21',1431,'fred']])),false),'fx-same-generation-changed');
  const L='2026-11-28T12:00:00.000Z';
  a.equal(C(later(doc(pts([['2026-11-02',1300],['2026-11-10',1600,'conflict'],['2026-11-20',1430,'unchecked']])),L)),'fx-stale','최근 관측일 후퇴');
  a.equal(C(later(doc([{d:'2026-11-02',v:1300,fred:1300,check:'ok'},{d:'2026-11-10',v:1600,fred:1600,check:'ok'},{d:'2026-11-20',v:1430,check:'unchecked'},{d:'2026-11-21',v:1431,fred:1431,check:'fred'}]),L)),'fx-evidence-regressed','충돌 삭제(ok로 바꿈)');
  a.equal(C(later(doc(pts([['2026-11-02',1300],['2026-11-20',1430,'unchecked'],['2026-11-21',1431,'fred']])),L)),'fx-evidence-regressed','충돌 날짜 소실');
  a.equal(C(later(doc(pts([['2026-11-02',1301],['2026-11-10',1600,'conflict'],['2026-11-20',1430,'unchecked'],['2026-11-21',1431,'fred']])),L)),'fx-evidence-regressed','값 정정');
  const grown=later(doc([{d:'2026-11-02',v:1300,fred:1300,check:'ok'},{d:'2026-11-10',v:1600,fred:1523.81,check:'conflict'},{d:'2026-11-20',v:1430,fred:1428,check:'ok'},{d:'2026-11-21',v:1432,fred:1431,check:'ok'},{d:'2026-11-27',v:1440,check:'unchecked'}]),L);
  a.equal(C(grown),'ok','unchecked→ok, fred→ok, 새 날짜');
  a.equal(X.continuity(P0,X.parse(later(doc(pts([['2026-11-20',1430,'unchecked'],['2026-11-21',1431,'fred']])),new Date(Date.parse('2026-11-02T00:00:00Z')+(X.KEEP_DAYS+1)*DAY).toISOString()),Date.parse('2026-11-02T00:00:00Z')+(X.KEEP_DAYS+2)*DAY)).reason,'fx-evidence-regressed','11-10 충돌은 아직 창 안');
  a.equal(X.continuity(null,X.parse(base,NOW)).ok,true);});
const FXA=doc(pts([['2026-11-02',1300],['2026-11-10',1600,'conflict'],['2026-11-20',1430,'unchecked']]));
test('앱(CR-FX-R2-3): 성공 뒤 15초 시간 초과는 즉시 표 다시 그림·실패 표시, 늦은 이전 응답은 무시, 실패 뒤 재시도는 60초',async()=>{
  const h=app(FXA);const w=h.w;try{
    w.fxHistoryParsed();await tick();a.equal(h.renders(),1);
    h.state.hold=true;w.eval('_fxState.at=0;');w.fxHistoryParsed();await tick();a.equal(h.renders(),1,'응답 전');
    const t=h.timers.filter(x=>x.ms===15000).pop();t.f();await tick();
    a.equal(h.renders(),2,'시간 초과 즉시 다시 그림');a.match(w.fxStatusText(),/최근 갱신 실패\(.* · 시간 초과\) — 이전 자료 사용 중/);a.ok(w.benchmarkAssessmentForInterval('ov',FROM,TO).warnings.includes('fx-refresh-failed'));
    h.state.release(later(FXA,'2026-11-28T00:30:00.000Z'));await tick();a.equal(w.eval('_fxState.doc.fetchedAt'),'2026-11-28T00:00:00.000Z','늦은 응답 무시');a.equal(h.renders(),2);a.match(w.fxStatusText(),/시간 초과/);
    h.state.hold=false;const n0=h.net.length;w.eval('_fxState.at=Date.now()-59000;');w.fxHistoryParsed();a.equal(h.net.length,n0,'59초 안 재요청 없음');
    w.eval('_fxState.at=Date.now()-61000;');w.fxHistoryParsed();a.equal(h.net.length,n0+1,'실패 뒤 60초 재시도');await tick();a.doesNotMatch(w.fxStatusText(),/갱신 실패/,'정상 복구');a.equal(h.renders(),3);
    w.eval('_fxState.at=Date.now()-61000;');w.fxHistoryParsed();a.equal(h.net.length,n0+1,'성공 뒤엔 6시간');
  }finally{h.close();}});
test('앱(CR-FX-R2-3): 즉시 예외·첫 실패도 한 번만 다시 그림, 그리기 중 재진입 없음',async()=>{
  const h=app(FXA);const w=h.w;try{h.state.throwSync=true;let inner=0;
    const r=h.renders;w.renderAllReturnsTables=()=>{inner++;w.fxHistoryParsed();};w.fxHistoryParsed();a.equal(inner,0,'같은 호출 안에서 그리지 않음');await tick();a.equal(inner,1,'한 번만');
    a.match(w.fxStatusText(),/환율 자료 없음 \(불러오기 실패 .* · 응답 실패\)/);}finally{h.close();}});
test('앱(CR-FX-R2-3): 오래된 응답·같은 세대 다른 내용·충돌 제거 응답은 쓰지 않고 이전 자료 유지 + 실패 경고, 정상 신규는 반영',async()=>{
  const h=app(FXA);const w=h.w;try{w.fxHistoryParsed();await tick();
    const again=async(d)=>{h.state.doc=d;w.eval('_fxState.at=0;');w.fxHistoryParsed();await tick();return w.eval('_fxState.doc.fetchedAt+"|"+_fxState.fail');};
    a.equal(await again(later(FXA,'2026-11-27T00:00:00.000Z')),'2026-11-28T00:00:00.000Z|stale','오래된 응답');a.match(w.fxStatusText(),/이전보다 오래되었거나 근거가 줄어든 자료\) — 이전 자료 사용 중/);
    const b=w.benchmarkAssessmentForInterval('ov',FROM,TO);a.ok(b.warnings.includes('fx-refresh-failed'));
    a.equal(await again(doc(pts([['2026-11-02',1300],['2026-11-10',1600,'conflict'],['2026-11-20',1431,'unchecked']]))),'2026-11-28T00:00:00.000Z|stale','같은 세대 다른 내용');
    a.equal(await again(later(doc([{d:'2026-11-02',v:1300,fred:1300,check:'ok'},{d:'2026-11-10',v:1600,fred:1600,check:'ok'},{d:'2026-11-20',v:1430,check:'unchecked'}]),'2026-11-28T00:30:00.000Z')),'2026-11-28T00:00:00.000Z|stale','충돌 제거');
    a.equal(await again(FXA),'2026-11-28T00:00:00.000Z|','같은 문서는 정상');
    const grown=later(doc([{d:'2026-11-02',v:1300,fred:1300,check:'ok'},{d:'2026-11-10',v:1600,fred:1523.81,check:'conflict'},{d:'2026-11-20',v:1430,fred:1428,check:'ok'},{d:'2026-11-21',v:1432,check:'unchecked'}]),'2026-11-28T00:40:00.000Z');
    a.equal(await again(grown),'2026-11-28T00:40:00.000Z|','정상 신규 대조·새 날짜 반영');a.doesNotMatch(w.fxStatusText(),/갱신 실패/);
  }finally{h.close();}});

// ── 지피 CR-FX-R3-1: 수집 도구 저장 직전에도 앱과 같은 연속성(세대 후퇴·같은 시각 변경 거부, 같은 문서 no-op)
test('수집(CR-FX-R3-1): 저장 직전 연속성 — 5분 허용 안 수집 시각 후퇴·같은 시각 다른 내용은 review-required(기존 바이트), 같은 시각 같은 문서는 저장 없음, 정상 신규 세대는 저장',async()=>{
  const ok={y:yahooBody(D,D.map(()=>1400)),f:fredBody(FD,FD.map(d=>d==='2026-11-02'?1500:1395))},S3=new Date(NOW+3*60000);
  const out=tmpFile();a.equal((await T.run({fetchFn:fake(ok).fetchFn,outFile:out,now:S3})).ok,true);const before=fs.readFileSync(out,'utf8');
  const back=await T.run({fetchFn:fake(ok).fetchFn,outFile:out,now:new Date(NOW)});
  a.equal(back.reason,'review-required','3분 후퇴한 세대로 덮지 않음');a.match(back.review[0],/^fx-stale/);a.equal(fs.readFileSync(out,'utf8'),before,'기존 바이트');
  const same=await T.run({fetchFn:fake(ok).fetchFn,outFile:out,now:S3});a.equal(same.ok,true);a.equal(same.unchanged,true,'같은 세대 같은 문서 = 저장 불필요');a.equal(fs.readFileSync(out,'utf8'),before);
  const out2=tmpFile();a.equal((await T.run({fetchFn:fake({y:ok.y,f:503}).fetchFn,outFile:out2,now:new Date(NOW)})).ok,true);const b2=fs.readFileSync(out2,'utf8');
  const sg=await T.run({fetchFn:fake(ok).fetchFn,outFile:out2,now:new Date(NOW)});
  a.equal(sg.reason,'review-required','같은 수집 시각에 기존 야후 단독 날짜에 대조 추가 = 같은 세대 다른 내용');a.match(sg.review[0],/^fx-same-generation-changed/);a.equal(fs.readFileSync(out2,'utf8'),b2);
  const next=await T.run({fetchFn:fake(ok).fetchFn,outFile:out2,now:new Date(NOW+60000)});a.equal(next.ok,true,next.reason);a.equal(next.unchanged,undefined);
  const j=read(out2);a.equal(j.fetchedAt,new Date(NOW+60000).toISOString());a.equal(byD(j)['2026-11-20'].check,'ok','정상 신규 세대의 대조 승격');});
// ── 지피 CR-FX-R3-2: 실패 출처 보전 값은 실제 이전 관측이어야 함, 문서 읽기 경계는 수집일 당일 관측 거부
const R3S1='2026-11-21T01:00:00.000Z',R3S2='2026-11-22T01:00:00.000Z',R3T2=Date.parse(R3S2);
const mkAt=(points,over,at)=>Object.assign(doc(points),{fetchedAt:at,sources:srcFor(points,over)});
test('연속성(CR-FX-R3-2): 실패 출처가 이전에 없던 관측을 이어 쓴 값으로 들여와 대조를 승격하면 거부(양방향), 정상 부분 장애·상대 출처 승격 허용',()=>{
  const oldU=X.parse(mkAt([{d:'2026-11-19',v:1339,fred:1339,check:'ok'},{d:'2026-11-20',v:1340,check:'unchecked'}],{},R3S1),R3T2);a.ok(oldU.ok);
  const fakeF=mkAt([{d:'2026-11-19',v:1339,fred:1339,check:'ok'},{d:'2026-11-20',v:1340,fred:1340,check:'ok'}],{fred:{status:'timeout',retained:2}},R3S2);
  const pf=X.parse(fakeF,R3T2);a.ok(pf.ok,'문서 단독 검증(개수 일치)은 통과 — 연속성에서 막아야 함');
  const c1=X.continuity(oldU,pf);a.equal(c1.reason,'fx-failed-source-added');a.equal(c1.d,'2026-11-20');a.equal(c1.source,'fred');
  const oldF=X.parse(mkAt([{d:'2026-11-19',v:1339,fred:1339,check:'ok'},{d:'2026-11-20',v:1340,fred:1340,check:'fred'}],{},R3S1),R3T2);a.ok(oldF.ok);
  const fakeY=X.parse(mkAt([{d:'2026-11-19',v:1339,fred:1339,check:'ok'},{d:'2026-11-20',v:1340,fred:1340,check:'ok'}],{yahoo:{status:'http-429',retained:2}},R3S2),R3T2);a.ok(fakeY.ok);
  const c2=X.continuity(oldF,fakeY);a.equal(c2.reason,'fx-failed-source-added');a.equal(c2.source,'yahoo');
  const changed=X.parse(mkAt([{d:'2026-11-19',v:1339,fred:1339,check:'ok'},{d:'2026-11-20',v:1341,check:'unchecked'}],{yahoo:{status:'timeout',retained:2}},R3S2),R3T2);
  a.ok(changed.ok);a.equal(X.continuity(oldU,changed).reason,'fx-failed-source-added','실패 야후의 보전 값이 이전과 다름');
  const partial=X.parse(mkAt([{d:'2026-11-19',v:1339,fred:1339,check:'ok'},{d:'2026-11-20',v:1340,check:'unchecked'},{d:'2026-11-21',v:1341,check:'unchecked'}],{fred:{status:'timeout',retained:1}},R3S2),R3T2);
  a.ok(partial.ok);a.equal(X.continuity(oldU,partial).ok,true,'정상 부분 장애(연준 보전 + 야후 새 날짜)');
  const promote=X.parse(mkAt([{d:'2026-11-19',v:1339,fred:1339,check:'ok'},{d:'2026-11-20',v:1340,fred:1338,check:'ok'}],{yahoo:{status:'timeout',retained:2}},R3S2),R3T2);
  a.ok(promote.ok);a.equal(X.continuity(oldU,promote).ok,true,'야후 보전 + 성공한 연준이 대조 승격');
  a.equal(X.continuity(null,pf).ok,true,'최초 로드는 과거 이력 독립 입증 불가(미검증 유지)');});
test('환율 검증(CR-FX-R3-2): 문서 읽기 경계는 관측일 < 수집일(수집 당일 미완성 봉 거부), 공개 pointOk 기본은 ≤ 그대로',()=>{
  const base=[{d:'2026-11-19',v:1339,fred:1339,check:'ok'},{d:'2026-11-20',v:1340,check:'unchecked'}];
  a.equal(X.parse(mkAt(base,{},R3S1),R3T2).ok,true);
  a.equal(X.parse(mkAt(base.concat([{d:'2026-11-21',v:1341,check:'unchecked'}]),{},R3S1),R3T2).ok,false,'수집 당일 관측');
  a.equal(X.pointOk({d:'2026-11-21',v:1341,check:'unchecked'},'2026-11-21'),true,'공개 함수 기본 동작 유지');});
test('앱(CR-FX-R3-2): 실패 출처가 새 관측을 들여온 응답은 쓰지 않고 이전 자료 유지 + 경고, 정상 부분 장애 응답은 반영',async()=>{
  const h=app(FXA);const w=h.w;try{w.fxHistoryParsed();await tick();
    const again=async(d)=>{h.state.doc=d;w.eval('_fxState.at=0;');w.fxHistoryParsed();await tick();return w.eval('_fxState.doc.fetchedAt+"|"+_fxState.fail');};
    const bad=[{d:'2026-11-02',v:1300,fred:1300,check:'ok'},{d:'2026-11-10',v:1600,fred:1523.81,check:'conflict'},{d:'2026-11-20',v:1430,fred:1430,check:'ok'}];
    a.equal(await again(mkAt(bad,{fred:{status:'timeout',retained:3}},'2026-11-28T00:50:00.000Z')),'2026-11-28T00:00:00.000Z|stale','실패 연준이 11-20 대조 승격');
    a.ok(w.benchmarkAssessmentForInterval('ov',FROM,TO).warnings.includes('fx-refresh-failed'));
    const fv=X.parse(FXA,NOW).points.find(p=>p.d==='2026-11-10').fred;
    const good=[{d:'2026-11-02',v:1300,fred:1300,check:'ok'},{d:'2026-11-10',v:1600,fred:fv,check:'conflict'},{d:'2026-11-20',v:1430,check:'unchecked'},{d:'2026-11-21',v:1431,check:'unchecked'}];
    a.equal(await again(mkAt(good,{fred:{status:'timeout',retained:2}},'2026-11-28T00:55:00.000Z')),'2026-11-28T00:55:00.000Z|','정상 부분 장애 반영');
  }finally{h.close();}});
