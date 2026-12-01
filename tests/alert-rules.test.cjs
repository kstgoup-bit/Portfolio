'use strict';
// 능동 알림 규칙(순태씨 2026-12-01, 텔레그램) — 합성 입력만, 네트워크·저장 없음.
const test=require('node:test'),a=require('node:assert/strict'),fs=require('fs'),path=require('path');
const A=require('../has/alert-rules.js');
const H=3600000,DAY=24*H,NOON=Date.parse('2026-12-01T03:00:00Z'),NIGHT=Date.parse('2026-12-01T14:00:00Z');   // KST 12:00, 23:00
const rv=(cards)=>({reviewedAt:'2026-12-01T07:50:00+09:00',basis:'합성 검토',cards});
const card=(ticker,verdict,extra)=>Object.assign({ticker,name:ticker+'사',verdict,reasons:['합성 근거']},extra||{});
test('곡소리 매수 검토는 재무 연결 카드만 — 미연결이면 판단 보류(가격 하락만으로 매수 권유 금지)',()=>{
  const r=A.evaluate({now:NOON,reviews:[rv([card('AAA','buy-review',{finConnected:true}),card('BBB','buy-review'),card('CCC','wait'),card('DDD','hold-long')])]});
  a.equal(r.ok,true);a.equal(r.send.length,2);
  const t=r.send.map(s=>s.text).join('\n---\n');a.match(t,/곡소리 · AAA사 분할매수 검토/);a.match(t,/BBB사 판단 보류\(재무 미연결\)/);a.match(t,/가격 하락만으로는 매수 검토 아님/);
  a.doesNotMatch(t,/BBB사 분할매수/);a.doesNotMatch(t,/CCC|DDD/,'관망·장기보유는 알림 없음');
  for(const s of r.send){a.match(s.text,/근거: /);a.match(s.text,/기준: 합성 검토 · 2026-12-01 07:50 KST/);a.match(s.text,/최종 결정은 순태씨/);}});
test('환호성 분할매도 검토, 비중 한도(확신 25%·일반 10%)·현금 최소 10%',()=>{
  const r=A.evaluate({now:NOON,reviews:[rv([card('NVDA','trim-review')])],weights:{asOf:NOON,cashPct:3,items:[{ticker:'MSFT',name:'마이크로소프트',weightPct:24.9,conviction:true},{ticker:'X',weightPct:25.1,conviction:true},{ticker:'Y',weightPct:10.0},{ticker:'Z',name:'제트',weightPct:10.5}]}});
  const t=r.send.map(s=>s.text).join('\n');a.match(t,/환호성 · NVDA사 분할매도 검토/);a.match(t,/현금 비중 3\.0% \(최소 10%\)/);a.match(t,/X 비중 25\.1% \(한도 25%\)/);a.match(t,/제트 비중 10\.5% \(한도 10%\)/);
  a.doesNotMatch(t,/마이크로소프트|Y 비중/,'한도 이내는 알림 없음');a.equal(r.send.length,4);});
test('중복 방지: 같은 상태 24시간 안 재발송 없음, 상태 바뀌면 즉시, 24시간 뒤 다시, 해소되면 기록 삭제',()=>{
  const inp=(now,sent,cards)=>A.evaluate({now,sent,reviews:[rv(cards)]});
  const r1=inp(NOON,{},[card('AAA','buy-review')]);a.equal(r1.send.length,1);
  const r2=inp(NOON+H,r1.sent,[card('AAA','buy-review')]);a.equal(r2.send.length,0);a.deepEqual(r2.sent,r1.sent);
  const r3=inp(NOON+2*H,r2.sent,[card('AAA','buy-review',{finConnected:true})]);a.equal(r3.send.length,1,'보류 → 매수 검토로 상태 변경');
  const r4=inp(NOON+2*H+DAY,r3.sent,[card('AAA','buy-review',{finConnected:true})]);a.equal(r4.send.length,1,'24시간 뒤 다시');
  const r5=inp(NOON+2*H+DAY+H,r4.sent,[card('AAA','wait')]);a.equal(r5.send.length,0);a.deepEqual(r5.sent,{},'해소 → 기록 삭제');
  const r6=inp(NOON+2*H+DAY+2*H,r5.sent,[card('AAA','buy-review',{finConnected:true})]);a.equal(r6.send.length,1,'재발생 즉시');});
test('조용한 시간(22~07시 KST): 자료 장애만 발송, 나머지는 보류(기록 안 남겨 다음 실행에 발송)',()=>{
  const feeds=[{name:'곡소리 시트',updatedAt:NIGHT-30*H,maxAgeHours:26},{name:'환율',updatedAt:NIGHT-H,maxAgeHours:26},{name:'시세',maxAgeHours:6}];
  const r=A.evaluate({now:NIGHT,feeds,reviews:[rv([card('AAA','trim-review')])]});
  a.equal(r.send.length,2);a.match(r.send[0].text,/곡소리 시트 자료 30시간 갱신 안 됨/);a.match(r.send[1].text,/시세 자료 없음/);a.equal(r.held.length,1);a.match(r.held[0].text,/환호성/);
  a.equal(r.sent['cheer-trim-review|AAA'],undefined);
  const m=A.evaluate({now:NIGHT+9*H,sent:r.sent,feeds,reviews:[rv([card('AAA','trim-review')])]});a.equal(m.send.length,1,'아침에 보류분 발송, 장애는 24시간 안 재발송 없음');a.match(m.send[0].text,/환호성/);
  a.equal(A.quiet(Date.parse('2026-12-01T12:59:00Z')),false);a.equal(A.quiet(Date.parse('2026-12-01T13:00:00Z')),true);a.equal(A.quiet(Date.parse('2026-12-01T22:00:00Z')),false);});
test('잘못된 입력은 조용히 건너뜀, 시각 없으면 실패',()=>{
  a.equal(A.evaluate({}).ok,false);
  const r=A.evaluate({now:NOON,reviews:[null,{cards:[card('A','buy-review')]},rv([null,{ticker:'',verdict:'buy-review'},card('B','sell-now'),card('C','buy-review',{reasons:[]})])],weights:{asOf:'x'},feeds:[{name:'n'}]});
  a.equal(r.ok,true);a.equal(r.send.length,1);a.match(r.send[0].text,/근거 없음/);});
test('모듈은 네트워크·저장·주문 기능이 없음',()=>{
  const src=fs.readFileSync(path.join(__dirname,'..','has','alert-rules.js'),'utf8').replace(/^\s*\/?\*.*$/gm,'');
  a.doesNotMatch(src,/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|UrlFetchApp|order|주문)\b/);});
test('GAS 텔레그램 초안: 토큰은 스크립트 속성에서만, 비밀값·계좌 읽기·트리거 생성 없음, 실패 건은 기록 안 함',()=>{
  const g=fs.readFileSync(path.join(__dirname,'..','gas','has-alert-telegram.gs'),'utf8');
  a.match(g,/getProperty\('HAS_TG_TOKEN'\)/);a.match(g,/getProperty\('HAS_TG_CHAT'\)/);a.doesNotMatch(g,/bot\d{6,}:/,'토큰 하드코딩 없음');
  a.doesNotMatch(g,/ScriptApp\.newTrigger/,'승인 전 트리거 생성 코드 없음');a.doesNotMatch(g,/holdings-\d|accounts|snapshots|localStorage/);
  a.match(g,/delete out\.sent\[m\.id\]/);a.match(g,/HASAlertRules\.evaluate/);});
