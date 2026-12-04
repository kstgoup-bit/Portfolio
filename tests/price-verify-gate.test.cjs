'use strict';
// 2026-12-03 재기반: has/price-verify-us.js toGateInput() ↔ has/review-fin-gate.js 계약 v2. 해제 근거를 만들지 않음(실패 폐쇄)을 고정한다. 외부 접속 없음.
const test=require('node:test'),a=require('node:assert/strict'),fs=require('fs'),path=require('path');
const P=require('../has/price-verify-us.js'),G=require('../has/review-fin-gate.js');
const NOW=Date.parse('2026-11-26T01:00:00Z'),NOWISO='2026-11-26T01:00:00Z',COL={yahoo:'2026-11-26T00:59:00Z',kis:'2026-11-26T00:59:30Z'}; // 합성 수신 시각(시험 전용)
function days(from,to){const out=[];for(let t=Date.parse(from+'T00:00:00Z');t<=Date.parse(to+'T00:00:00Z');t+=86400000){const d=new Date(t).toISOString().slice(0,10),w=new Date(t).getUTCDay();if(w&&w<6)out.push(d);}return out;}
const ALL=days('2026-10-20','2026-11-25');
const yahoo=(f)=>({source:'yahoo-chart-v8',symbol:'AAA',currency:'USD',bars:ALL.map((d,i)=>({d,c:f?f(i):100+i}))});
const kis=(f)=>({source:'kis-overseas-daily',symbol:'AAA',currency:'USD',bars:ALL.map((d,i)=>({d,c:f?f(i):100+i}))});
const card={ticker:'AAA',market:'US',verdict:'buy-review',asOf:'2026-11-25',sha256:'a'.repeat(64)};
const priceCodes=(g)=>g.missing.filter(m=>/^price-/.test(m));
const TRUST=G.__createTrustForContractTest({priceVerifiers:{'has-price-verify-us':{version:'1'}},priceProviders:{'yahoo-chart-v8':{group:'yahoo'},'kis-overseas-daily':{group:'kis'}}});
test('match만 계약 v2 모양으로 변환: 두 공급자·실제 종가·synthetic false·기준일',()=>{
 const r=P.compare(yahoo(),kis(),{ticker:'AAA',now:NOW}),p=P.toGateInput(r,'AAA',NOWISO,COL);
 a.equal(r.status,'match');a.equal(p.ticker,'AAA');a.equal(p.market,'US');a.equal(p.currency,'USD');a.equal(p.priceType,'close');a.equal(p.session,'final');a.equal(p.synthetic,false);a.equal(p.marketDate,'2026-11-25');
 a.deepEqual(p.verifier,{id:'has-price-verify-us',version:'1'});a.deepEqual(p.evidence.map(e=>e.provider),['yahoo-chart-v8','kis-overseas-daily']);
 a.deepEqual(p.evidence.map(e=>e.close),[r.latest.yahoo,r.latest.kis]);for(const e of p.evidence){a.equal(e.synthetic,false);a.equal(e.marketDate,p.marketDate);}
 a.notEqual(p.evidence[0].adjustment,p.evidence[1].adjustment,'두 출처 조정 기준은 다르게 정직하게 표시');});
test('match 아님·형식 불량·대조 시각 오류는 null(=미연결)',()=>{
 const mm=P.compare(yahoo(),kis(i=>(100+i)*1.006),{ticker:'AAA',now:NOW});a.equal(mm.status,'mismatch');a.equal(P.toGateInput(mm,'AAA',NOWISO,COL),null);
 const ok=P.compare(yahoo(),kis(),{ticker:'AAA',now:NOW});
 for(const t of ['aaa','',null,'AAAAAA'])a.equal(P.toGateInput(ok,t,NOWISO,COL),null);
 for(const v of [null,'','2026-11-26','2026-11-26 01:00:00','2026-11-24T00:00:00Z',NOW])a.equal(P.toGateInput(ok,'AAA',v,COL),null,String(v));
 for(const r of [null,{},{ok:true,status:'match'},{ok:true,status:'match',latest:{d:'2026-11-25',yahoo:1}},{ok:true,status:'match',latest:{d:'2026-11-25',yahoo:1,kis:'1'}}])a.equal(P.toGateInput(r,'AAA',NOWISO,COL),null);});
test('CR-PV-2: 상태 문자열만 믿지 않음 — 값 불일치·종목 결속 불일치·수신 시각 없음/불량이면 null',()=>{
 const ok=P.compare(yahoo(),kis(),{ticker:'AAA',now:NOW});a.ok(P.toGateInput(ok,'AAA',NOWISO,COL));
 const lie=JSON.parse(JSON.stringify(ok));lie.latest.kis=lie.latest.kis+0.01;a.equal(P.toGateInput(lie,'AAA',NOWISO,COL),null,'status match라도 값이 다르면 null');
 const other=JSON.parse(JSON.stringify(ok));other.ticker='BBB';a.equal(P.toGateInput(other,'AAA',NOWISO,COL),null,'다른 종목 결과');const noT=JSON.parse(JSON.stringify(ok));delete noT.ticker;a.equal(P.toGateInput(noT,'AAA',NOWISO,COL),null);
 for(const c of [undefined,null,{},{yahoo:COL.yahoo},{yahoo:COL.yahoo,kis:'2026-11-26 00:59:30'},{yahoo:COL.yahoo,kis:'2026-11-26T01:00:01Z'},{yahoo:'2026-11-24T23:00:00Z',kis:COL.kis}])a.equal(P.toGateInput(ok,'AAA',NOWISO,c),null,JSON.stringify(c));
 const p=P.toGateInput(ok,'AAA',NOWISO,COL);a.deepEqual(p.evidence.map(e=>e.collectedAt),[COL.yahoo,COL.kis],'대조 시각으로 대신 채우지 않음');});
test('관문 기본 trust: 일치해도 시세 검증기 미등록으로 보류(해제 없음)',()=>{
 const p=P.toGateInput(P.compare(yahoo(),kis(),{ticker:'AAA',now:NOW}),'AAA',NOWISO,COL),g=G.evaluate({card,assessment:null,price:p,consensus:'agreed'},NOWISO);
 a.equal(g.state,'held');a.deepEqual(priceCodes(g),['price-verifier-untrusted']);
 a.deepEqual(priceCodes(G.evaluate({card,assessment:null,price:null,consensus:'agreed'},NOWISO)),['price-missing']);});
test('검증기·공급자를 등록한 합성 trust여도 조정 기준이 허용 목록 밖이라 보류(CR-PV-3 price-adjustment-unapproved)',()=>{
 const p=P.toGateInput(P.compare(yahoo(),kis(),{ticker:'AAA',now:NOW}),'AAA',NOWISO,COL);
 a.deepEqual(priceCodes(G.evaluate({card,assessment:null,price:p,consensus:'agreed'},NOWISO,TRUST)),['price-adjustment-unapproved']);
 a.equal(p.adjustment,'mixed-unverified');a.ok(!('exchange' in p)&&p.evidence.every(e=>!('rawSha256' in e)&&!('status' in e)),'toGateInput은 거래소·원본 해시·자기 주장 칸을 만들지 않음');});
test('CR-PV-3 (가정) raw-close여도 toGateInput 출력은 거래소·원본 해시가 없어 보류(price-evidence-unbound)',()=>{
 const p=P.toGateInput(P.compare(yahoo(),kis(),{ticker:'AAA',now:NOW}),'AAA',NOWISO,COL);p.adjustment='raw-close';p.evidence.forEach(e=>{e.adjustment='raw-close';});
 a.deepEqual(priceCodes(G.evaluate({card,assessment:null,price:p,consensus:'agreed'},NOWISO,TRUST)),['price-evidence-unbound']);});
test('CR-PV-3 toGateInput 시각: 달력에 없는 날짜·24시는 거부',()=>{const ok=P.compare(yahoo(),kis(),{ticker:'AAA',now:NOW});
 for(const v of ['2026-02-30T01:00:00Z','2026-11-26T24:00:00Z','2026-11-31T01:00:00Z'])a.equal(P.toGateInput(ok,'AAA',v,COL),null,v);
 for(const c of [{yahoo:'2026-11-26T24:00:00Z',kis:COL.kis},{yahoo:COL.yahoo,kis:'2026-02-30T00:59:30Z'}])a.equal(P.toGateInput(ok,'AAA',NOWISO,c),null,JSON.stringify(c));});
test('(가정) 조정 기준이 같다면: 0.5% 안 차이도 허용오차 미승인으로 보류, 완전히 같은 값만 시세 조건 통과',()=>{
 const same=(p)=>{p.adjustment='raw-close';p.exchange='nasdaq';p.evidence.forEach((e,i)=>{e.adjustment='raw-close';e.exchange='nasdaq';e.rawSha256=String(i+1).repeat(64);});return p;}; // 합성 가정(시험 전용)
 a.equal(P.toGateInput(P.compare(yahoo(),kis(i=>(100+i)*1.004),{ticker:'AAA',now:NOW}),'AAA',NOWISO,COL),null,'0.4% 차이는 모듈 단계에서 이미 미연결(근소 불일치)');
 const near=same(P.toGateInput(P.compare(yahoo(),kis(),{ticker:'AAA',now:NOW}),'AAA',NOWISO,COL));near.evidence[1].close=near.evidence[1].close*1.004;
 a.deepEqual(priceCodes(G.evaluate({card,assessment:null,price:near,consensus:'agreed'},NOWISO,TRUST)),['price-conflict-tolerance-undefined']);
 const eq=same(P.toGateInput(P.compare(yahoo(),kis(),{ticker:'AAA',now:NOW}),'AAA',NOWISO,COL)),g=G.evaluate({card,assessment:null,price:eq,consensus:'agreed'},NOWISO,TRUST);
 a.deepEqual(priceCodes(g),[]);a.equal(g.state,'held','재무·합의가 없으므로 전체는 계속 보류');});
test('앱 미연결: 앱 HTML·카드·재무 블록이 price-verify-us.js를 불러오지 않는다',()=>{
 for(const f of ['portfolio_v5.html','has/review-cards.js','has/fin-panel.js'])a.equal(fs.readFileSync(path.join(__dirname,'..',f),'utf8').includes('price-verify-us'),false,f);});
