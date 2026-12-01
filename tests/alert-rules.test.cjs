'use strict';
// 능동 알림(순태씨 2026-12-01, 텔레그램) — 지피 CR-ALERT-1~3. 합성 입력·가짜 GAS만, 네트워크·실제 발송·저장 없음.
const test=require('node:test'),a=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const A=require('../has/alert-rules.js'),RC=require('../has/review-cards.js');
const ROOT=path.join(__dirname,'..'),H=3600000,DAY=24*H;
const NOON=Date.parse('2026-12-01T03:00:00Z'),NIGHT=Date.parse('2026-12-01T14:00:00Z');   // KST 12:00, 23:00
const card=(ticker,verdict,extra)=>Object.assign({ticker,name:ticker+'사',market:'US',verdict,headline:'합성 요지',reasons:['합성 근거'],risks:['합성 반론'],sources:[{title:'합성 출처',url:'https://example.com/a?x=1'}]},extra||{});
const doc=(at,cards)=>({v:1,kind:'holdings',reviewedAt:at,reviewer:'클로',basis:'합성',notice:'합성 안내',cards:cards||[card('AAA','wait')]});
const AT1='2026-12-01T07:50:00+09:00',AT2='2026-12-01T10:50:00+09:00';
const ok=(file,d)=>({file,status:'ok',doc:d});
const E=()=>A.emptyState();
const SECRET=/AAA|BBB|AAA사|매수|매도|비중 축소|추가 매수|합성 근거|합성 반론|합성 요지|분할/;
function run(now,state,files){const r=A.evaluate({now,state,files});a.equal(r.ok,true,r.reason);return r;}
function deliver(r,now){let s=r.state;for(const m of r.send)s=A.commit(s,m,now,'ok');return s;}

test('CR-ALERT-1: 판단(verdict·finConnected·근거)을 알림으로 내보내지 않음 — 종목·행동 문구 없는 HAS 확인 필요만',()=>{
  for(const cards of [[card('AAA','buy-review',{finConnected:true})],[card('AAA','trim-review')],[card('BBB','sell-review')],[card('AAA','buy-review',{finConnected:true,consensus:{status:'agreed'}})]]){
    const base=run(NOON,E(),[ok('holdings-latest.json',doc(AT1,cards))]);a.equal(base.send.length,0,'첫 실행은 기준선만');
    const r=run(NOON+3*H,base.state,[ok('holdings-latest.json',doc(AT2,cards))]);
    a.equal(r.send.length,1);const t=r.send[0].text;
    a.match(t,/^HAS 확인 필요 — 보유 종목 검토가 새로 올라왔어요\(기준 2026-12-01 10:50 KST\)/);a.match(t,/HAS 앱에서만 확인/);a.match(t,/최종 결정은 순태씨/);
    a.doesNotMatch(t,SECRET);a.ok(t.length<=A.MAX_TEXT);}
  // 같은 기준 시각이면 verdict가 달라도 결과 동일(판단 해석 없음)
  const s0=run(NOON,E(),[ok('latest.json',doc(AT1,[card('AAA','wait')]))]).state;
  const x=run(NOON+H,s0,[ok('latest.json',doc(AT1,[card('AAA','buy-review',{finConnected:true})]))]);a.equal(x.send.length,0,'판단만 바뀐 같은 시각 파일은 알림 없음');
  a.deepEqual(x.state,s0);});
test('CR-ALERT-1: 비중·현금 입력(2단계)은 받지 않음, 근거 없음·오래됨·미래·가격 단독 카드도 행동 알림 없음',()=>{
  const r=A.evaluate({now:NOON,state:E(),files:[ok('holdings-latest.json',doc(AT1))],weights:{asOf:NOON,cashPct:1,items:[{ticker:'X',weightPct:90}]},feeds:[{name:'x',maxAgeHours:1}]});
  a.equal(r.ok,true);a.equal(r.send.length,0);
  const s=r.state;
  const noReason=run(NOON+H,s,[ok('holdings-latest.json',doc(AT2,[card('AAA','trim-review',{reasons:[]})]))]);   // 근거 없는 trim → 판단 없는 '새 검토' 안내뿐
  a.equal(noReason.send.length,1);a.match(noReason.send[0].text,/^HAS 확인 필요 — 보유 종목 검토가 새로 올라왔어요/);a.doesNotMatch(noReason.send[0].text,SECRET);a.doesNotMatch(noReason.send[0].text,/근거 없음|환호성|곡소리 ·/);
  const old=run(NOON+9*DAY,s,[ok('holdings-latest.json',doc(AT1,[card('AAA','trim-review')]))]);   // 9일 전 trim
  a.equal(old.send.length,1);a.match(old.send[0].text,/8일 넘게 갱신되지 않았어요/);a.doesNotMatch(old.send[0].text,SECRET);
  const fut=run(NOON,s,[ok('holdings-latest.json',doc('2026-12-02T07:50:00+09:00',[card('AAA','trim-review')]))]);
  a.equal(fut.send.length,1);a.match(fut.send[0].text,/기준 시각이 미래예요/);a.equal(fut.state.seen['holdings-latest.json'],s.seen['holdings-latest.json'],'미래 시각을 기준선으로 쓰지 않음');
  const priceOnly=run(NOON+H,s,[ok('holdings-latest.json',doc(AT2,[{ticker:'AAA',market:'US',verdict:'buy-review',priceDrop:-30}]))]);
  a.match(priceOnly.send[0].text,/형식이 맞지 않아요/);});
test('CR-ALERT-2: 완전한 스냅샷만 — 같은 시장·종목 중복, 일부 카드 오류, 빈 카드, 시간대 없는 시각, 임의 JSON은 invalid',()=>{
  const bads=[doc(AT1,[card('AAA','wait'),card('AAA','trim-review')]),doc(AT1,[card('AAA','wait'),{ticker:'b'}]),doc(AT1,[]),doc('2026-12-01T07:50:00'),doc('2026-02-30T07:50:00+09:00'),doc('2026-12-01T24:00:00+09:00'),doc('2026-12-01T07:50:00+15:00'),
    {ok:true},[],'x',null,Object.assign(doc(AT1),{v:2}),doc(AT1,[card('AAA','wait',{sources:[{title:'t',url:'http://a.com'}]})]),doc(AT1,[card('AAA','wait',{sources:[{title:'t',url:'https://u:p@a.com'}]})])];
  for(const d of bads){a.equal(A.snapshotOk(d),false,JSON.stringify(d).slice(0,80));}
  a.equal(A.snapshotOk(doc(AT1,[card('AAA','wait'),card('AAA','wait',{market:'KR'})])),true,'시장이 다르면 다른 종목');
  // 실제 공개 검토 파일 3개: 앱 검증(HASReviewCards.validate)과 같은 판정, 카드 누락 없음
  for(const f of Object.keys(A.FILES)){const d=JSON.parse(fs.readFileSync(path.join(ROOT,'reviews',f),'utf8'));a.equal(A.snapshotOk(d),true,f);const v=RC.validate(JSON.parse(JSON.stringify(d)));a.ok(v);a.equal(v.cards.length,d.cards.length,f);}
  a.equal(RC.validate(JSON.parse(JSON.stringify(bads[1]))).cards.length,1,'앱은 틀린 카드만 걸러 내지만 알림은 파일 전체를 보류');});
test('CR-ALERT-2: 일시 장애(503·형식 오류)를 해소로 오인하지 않음 — 회복 뒤 같은 기준 시각이면 재발송 없음, 장애 알림도 24시간 안 재발송 없음',()=>{
  const f='latest.json';let s=run(NOON,E(),[ok(f,doc(AT1))]).state;
  let r=run(NOON+H,s,[ok(f,doc(AT2))]);a.equal(r.send.length,1);s=deliver(r,NOON+H);
  r=run(NOON+2*H,s,[{file:f,status:'missing'}]);a.equal(r.send.length,1);a.match(r.send[0].text,/국내 곡소리 검토 파일: 파일을 읽지 못했어요/);s=deliver(r,NOON+2*H);
  a.equal(s.seen[f],Date.parse(AT2),'장애가 기준선을 지우지 않음');
  r=run(NOON+3*H,s,[ok(f,doc(AT2))]);a.equal(r.send.length,0,'회복 + 같은 시각 = 알림 없음');s=r.state;
  r=run(NOON+4*H,s,[{file:f,status:'missing'}]);a.equal(r.send.length,0,'재장애 24시간 안 = 재발송 없음');
  r=run(NOON+2*H+DAY,s,[{file:f,status:'missing'}]);a.equal(r.send.length,1,'24시간 뒤 다시');
  r=run(NOON+5*H,s,[{file:f,status:'invalid'}]);a.equal(r.send.length,1,'상태가 바뀌면(형식 오류) 바로');
  r=run(NOON+5*H,s,[ok(f,doc(AT1))]);a.equal(r.send.length,1);a.match(r.send[0].text,/뒤로 갔어요/);a.equal(r.state.seen[f],Date.parse(AT2),'후퇴는 기준선 유지');
  r=run(NOON+5*H+KEEP(),s,[ok(f,doc(AT2))]);a.deepEqual(r.state.notified,{},'7일 지난 기록 정리');});
function KEEP(){return A.KEEP_MS+H;}
test('CR-ALERT-2: 입력 계약 — 시각·파일 목록·상태 손상은 ok:false(발송 없음), 상태 초기화 안 함',()=>{
  a.equal(A.evaluate({}).ok,false);a.equal(A.evaluate({now:-1,state:E(),files:[ok('latest.json',doc(AT1))]}).reason,'invalid-now');
  for(const files of [[],[ok('x.json',doc(AT1))],[ok('latest.json',doc(AT1)),ok('latest.json',doc(AT1))],[{file:'latest.json',status:'weird'}],Array(4).fill(0).map((_,i)=>ok('latest.json',doc(AT1))),'x'])
    a.equal(A.evaluate({now:NOON,state:E(),files}).reason,'invalid-files');
  for(const raw of ['{','[]','{"v":2,"seen":{},"notified":{},"fails":{}}','{"v":1,"seen":{"x.json":1},"notified":{},"fails":{}}','{"v":1,"seen":{},"notified":{"a":{"state":"s","at":1,"outcome":"maybe"}},"fails":{}}',
    '{"v":1,"seen":{},"notified":{},"fails":{"a":{"state":"s","at":1,"n":0}}}',JSON.stringify({v:1,seen:{},fails:{},notified:Object.fromEntries(Array(61).fill(0).map((_,i)=>['k'+i,{state:'s',at:1,outcome:'ok'}]))}),'x'.repeat(9001)]){
    a.equal(A.parseState(raw).ok,false,raw.slice(0,60));}
  a.equal(A.parseState(null).fresh,true);a.equal(A.parseState('').fresh,true);
  a.equal(A.evaluate({now:NOON,state:{v:1},files:[ok('latest.json',doc(AT1))]}).reason,'state-corrupt');});
test('조용한 시간(22~07시 KST): 자료 장애만 발송, 새 검토 안내는 보류(기록 안 함) → 아침 발송',()=>{
  let s=run(NOON,E(),[ok('latest.json',doc(AT1)),ok('holdings-latest.json',doc(AT1))]).state;
  const r=run(NIGHT,s,[ok('latest.json',doc(AT2)),{file:'holdings-latest.json',status:'missing'}]);
  a.equal(r.send.length,1);a.match(r.send[0].text,/보유 종목 검토 파일: 파일을 읽지 못했어요/);a.equal(r.held.length,1);a.equal(r.held[0].id,'update|latest.json');
  s=deliver(r,NIGHT);a.equal(s.seen['latest.json'],Date.parse(AT1),'보류분은 기준선 미갱신');
  const m=run(NIGHT+9*H,s,[ok('latest.json',doc(AT2)),{file:'holdings-latest.json',status:'missing'}]);a.equal(m.send.length,1);a.equal(m.send[0].id,'update|latest.json');
  a.equal(A.quiet(Date.parse('2026-12-01T12:59:00Z')),false);a.equal(A.quiet(Date.parse('2026-12-01T13:00:00Z')),true);a.equal(A.quiet(Date.parse('2026-12-01T22:00:00Z')),false);});
test('CR-ALERT-3: commit/fail — 확정 실패는 기록 없이 재시도·같은 상태 3회면 중단, 불명은 보낸 것으로 기록(자동 재시도 없음), 발송 상한',()=>{
  const f='latest.json';let s=run(NOON,E(),[ok(f,doc(AT1))]).state;
  let r=run(NOON+H,s,[ok(f,doc(AT2))]);const item=r.send[0];
  for(let i=1;i<=3;i++){s=A.fail(r.state,item,NOON+i*H);r=run(NOON+(i+1)*H,s,[ok(f,doc(AT2))]);}
  a.equal(r.send.length,0);a.equal(r.blocked.length,1,'3회 확정 실패 → 자동 재시도 중단');
  r=run(NOON+5*H,s,[ok(f,doc('2026-12-01T13:50:00+09:00'))]);a.equal(r.send.length,1,'상태가 바뀌면 다시');
  const u=A.commit(r.state,r.send[0],NOON+5*H,'unknown');a.equal(u.notified['update|'+f].outcome,'unknown');a.deepEqual(u.fails,{},'불명 = 실패 횟수 정리');
  a.equal(run(NOON+6*H,u,[ok(f,doc('2026-12-01T13:50:00+09:00'))]).send.length,0,'불명은 재발송 안 함');
  a.throws(()=>A.commit(s,item,NOON,'fail'));
  a.ok(A.checkState(u));a.ok(A.checkState(A.fail(E(),item,NOON)));
  // 발송 상한: 3파일 × (장애) 최대 3건 ≤ MAX_SEND
  const many=run(NOON,E(),Object.keys(A.FILES).map(x=>({file:x,status:'missing'})));a.ok(many.send.length<=A.MAX_SEND);a.equal(many.send.length,3);});
test('모듈은 네트워크·저장·주문 기능이 없음',()=>{
  const src=fs.readFileSync(path.join(ROOT,'has','alert-rules.js'),'utf8').replace(/^\s*\/?\*.*$/gm,'');
  a.doesNotMatch(src,/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|UrlFetchApp|PropertiesService|order|주문)\b/);});

/* ---------- 가짜 GAS(UrlFetch·Properties·Lock) 통합 시험 ---------- */
const TOKEN='999999:FAKE-TOKEN-NOT-REAL',GAS=fs.readFileSync(path.join(ROOT,'gas','has-alert-telegram.gs'),'utf8');
function gas(opts){
  const props=Object.assign({HAS_TG_TOKEN:TOKEN,HAS_TG_CHAT:'1'},opts.props||{}),logs=[],tg=[],reads=[];let sets=0;
  const reviews=opts.reviews||{};
  const UrlFetchApp={fetch(url,o){
    if(url.startsWith('https://api.telegram.org/')){const n=tg.length;tg.push(o.payload.text);const h=(opts.tg||[])[n]||'ok';
      if(h==='throw')throw new Error('Exception: request failed for https://api.telegram.org/bot'+TOKEN+'/sendMessage');
      const [code,body]=h==='ok'?[200,JSON.stringify({ok:true,result:{message_id:100+n}})]:h==='429'?[429,'{"ok":false,"error_code":429}']:h==='403'?[403,'{"ok":false,"error_code":403}']:h==='500'?[500,'bad gateway']:h==='200junk'?[200,'<html>']:[200,'{"ok":true}'];
      return {getResponseCode:()=>code,getContentText:()=>body};}
    const f=url.replace(/^https:\/\/kstgoup-bit\.github\.io\/Portfolio\/reviews\//,'').replace(/\?t=\d+$/,'');reads.push(f);const v=reviews[f];
    if(v==='throw')throw new Error('dns');if(v===undefined)return {getResponseCode:()=>404,getContentText:()=>''};
    return {getResponseCode:()=>200,getContentText:()=>typeof v==='string'?v:JSON.stringify(v)};}};
  const PropertiesService={getScriptProperties:()=>({getProperty:k=>Object.prototype.hasOwnProperty.call(props,k)?props[k]:null,
    setProperty:(k,v)=>{sets++;if(opts.saveFailAt&&sets>=opts.saveFailAt)throw new Error('quota');props[k]=v;}})};
  let released=0;const LockService={getScriptLock:()=>({tryLock:()=>{if(opts.lock==='throw')throw new Error('x');return opts.lock!==false;},releaseLock:()=>{released++;}})};
  class FakeDate extends Date{static now(){return opts.now;}}
  const ctx={UrlFetchApp,PropertiesService,LockService,console:{log:m=>logs.push(String(m))},HASAlertRules:A,JSON,Date:FakeDate};
  vm.createContext(ctx);vm.runInContext(GAS,ctx);ctx.hasAlertRun();
  return {props,logs,tg,reads,released,state:(()=>{try{return props.HAS_ALERT_STATE?JSON.parse(props.HAS_ALERT_STATE):null;}catch(e){return 'unparsable';}})()};}
const all=at=>({'latest.json':doc(at),'fear-us-latest.json':doc(at),'holdings-latest.json':doc(at)});
const seeded=()=>{const g=gas({now:NOON,reviews:all(AT1)});return g.props.HAS_ALERT_STATE;};
test('가짜 GAS: 첫 실행 기준선만 저장·발송 0, 새 검토 3건 확정 성공 시 건마다 저장, 다음 실행 재발송 없음',()=>{
  const g0=gas({now:NOON,reviews:all(AT1)});a.equal(g0.tg.length,0);a.deepEqual(Object.keys(g0.state.seen).sort(),Object.keys(A.FILES).sort());a.equal(g0.released,1);
  a.deepEqual(g0.reads,Object.keys(A.FILES),'공개 검토 파일 3개만 읽음');
  const g1=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:g0.props.HAS_ALERT_STATE}});a.equal(g1.tg.length,3);
  for(const t of g1.tg)a.doesNotMatch(t,SECRET);
  a.equal(Object.keys(g1.state.notified).length,3);a.match(g1.logs.at(-1),/발송 3\/3/);
  const g2=gas({now:NOON+2*H,reviews:all(AT2),props:{HAS_ALERT_STATE:g1.props.HAS_ALERT_STATE}});a.equal(g2.tg.length,0);});
test('가짜 GAS: 부분 성공 뒤 예외 → 앞선 성공은 보전, 불명 건은 보낸 것으로 기록, 남은 건 중단 · 토큰은 로그에 없음',()=>{
  const g=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:seeded()},tg:['ok','throw','ok']});
  a.equal(g.tg.length,2,'불명 뒤 남은 발송 중단');
  const n=g.state.notified;a.equal(n['update|latest.json'].outcome,'ok');a.equal(n['update|fear-us-latest.json'].outcome,'unknown');a.equal(n['update|holdings-latest.json'],undefined);
  a.match(g.logs.join('\n'),/수신 불명/);for(const l of g.logs){a.ok(!l.includes(TOKEN)&&!l.includes('api.telegram.org'),l);}
  const g2=gas({now:NOON+2*H,reviews:all(AT2),props:{HAS_ALERT_STATE:g.props.HAS_ALERT_STATE}});a.equal(g2.tg.length,1,'다음 실행엔 남은 1건만');a.match(g2.tg[0],/보유 종목 검토/);});
test('가짜 GAS: 429·403(ok:false) = 확정 실패(기록 없이 실패 횟수), 5xx·200 형식 이상·ok만 = 수신 불명(재시도 안 함)',()=>{
  for(const h of ['429','403']){const g=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:seeded()},tg:[h]});a.equal(g.tg.length,1);a.deepEqual(g.state.notified,{});a.equal(g.state.fails['update|latest.json'].n,1);a.match(g.logs.at(-1),/확정 실패/);}
  for(const h of ['500','200junk','200nomsg']){const g=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:seeded()},tg:[h]});a.equal(g.tg.length,1);a.equal(g.state.notified['update|latest.json'].outcome,'unknown',h);}
  // 확정 실패 3회 → 4번째 실행은 그 건 시도 안 함
  let st=seeded();for(let i=1;i<=3;i++){st=gas({now:NOON+i*H,reviews:{'latest.json':doc(AT2),'fear-us-latest.json':doc(AT1),'holdings-latest.json':doc(AT1)},props:{HAS_ALERT_STATE:st},tg:['429']}).props.HAS_ALERT_STATE;}
  const g4=gas({now:NOON+4*H,reviews:{'latest.json':doc(AT2),'fear-us-latest.json':doc(AT1),'holdings-latest.json':doc(AT1)},props:{HAS_ALERT_STATE:st}});a.equal(g4.tg.length,0);a.match(g4.logs.at(-1),/중단 1/);});
test('가짜 GAS: 상태 손상·잠금 실패·토큰 없음·긴급 정지 = 발송 0·상태 그대로, 저장 실패 = 남은 발송 중단',()=>{
  for(const props of [{HAS_ALERT_STATE:'{broken'},{HAS_ALERT_STATE:'{"v":1}'}]){const g=gas({now:NOON,reviews:all(AT2),props});a.equal(g.tg.length,0);a.equal(g.props.HAS_ALERT_STATE,props.HAS_ALERT_STATE,'초기화 안 함');a.match(g.logs.join(),/손상/);}
  for(const lock of [false,'throw']){const g=gas({now:NOON,reviews:all(AT2),lock});a.equal(g.tg.length,0);a.equal(g.state,null);a.match(g.logs.join(),/잠금 실패/);}
  a.match(gas({now:NOON,reviews:all(AT2),props:{HAS_TG_TOKEN:null}}).logs.join(),/토큰·채팅 ID 없음/);
  const st=gas({now:NOON,reviews:all(AT2),props:{HAS_ALERT_STOP:'1',HAS_ALERT_STATE:seeded()}});a.equal(st.tg.length,0);a.equal(st.reads.length,0);
  const g0=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:seeded()},saveFailAt:1});a.equal(g0.tg.length,0,'발송 전 저장 실패 = 발송 없음');
  const g1=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:seeded()},saveFailAt:2});a.equal(g1.tg.length,1,'1건 뒤 저장 실패 = 중단');a.match(g1.logs.at(-1),/저장 실패/);});
test('가짜 GAS: 검토 파일 404·예외·깨진 JSON·과대 응답 → 장애 안내(조용한 시간에도), 계좌·백업 접근·트리거·시험 발송 함수 없음',()=>{
  const big='{"v":1,"x":"'+'a'.repeat(1000001)+'"}';
  const g=gas({now:NIGHT,reviews:{'latest.json':'throw','fear-us-latest.json':'{oops','holdings-latest.json':big},props:{HAS_ALERT_STATE:seeded()}});
  a.equal(g.tg.length,3);a.match(g.tg.join('\n'),/파일을 읽지 못했어요[\s\S]*형식이 맞지 않아요[\s\S]*형식이 맞지 않아요/);
  a.match(GAS,/getProperty\('HAS_TG_TOKEN'\)/);a.doesNotMatch(GAS,/bot\d{6,}:/);a.doesNotMatch(GAS,/ScriptApp|newTrigger|hasAlertTest|holdings-\d|accounts|snapshots|backup|localStorage|SpreadsheetApp|DriveApp/);
  a.doesNotMatch(GAS,/console\.log\([^)]*(e\.message|token|getContentText)/,'예외·토큰·응답 원문 로그 없음');});
