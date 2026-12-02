'use strict';
// 능동 알림(순태씨 2026-12-01, 텔레그램) — 지피 CR-ALERT-1~3 + CR-ALERT-R2-1~3 + CR-ALERT-R3-1~3 + CR-ALERT-R4-1·R4-2 + CR-ALERT-R5-1 + CR-ALERT-DETAIL-R2-1. 합성 입력·가짜 GAS만, 네트워크·실제 발송·저장 없음.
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
function deliver(r,now,outcome){let s=r.state;for(const m of r.send){s=A.begin(s,m,now);s=A.commit(s,m,now,outcome||'ok');}return s;}

// 지피 CR-ALERT-DETAIL-1: 끝 자르기 없이 머리·꼬리·생략 수 보전, 완전한 행만
test('CR-ALERT-DETAIL-1: 최장 이름·티커·긴 판단·합의 상태 10행/40장에서도 1500자 안, 머리·근거: HAS 참조·자문 아님 꼬리·정확한 생략 수 보전, 서로게이트 안 쪼갬',()=>{
  const now=Date.parse('2026-12-03T03:00:00Z'),at='2026-12-02T07:45:00+09:00',rv='GPT-REVIEW-ai-review-20261202-0730.md';
  const T=i=>('Z'+String(i).padStart(2,'0')+'ABCDEFGHIJKL').slice(0,15);   // 15자 티커
  for(const nm of [n=>'가'.repeat(60),n=>'😀'.repeat(60),n=>'Ω'.repeat(59)+'😀']) for(const N of [1,9,10,11,40]){
    const cards=Array.from({length:N},(_,i)=>card(T(i),'add-review',{name:nm(i),consensus:{status:'agreed',review:rv,date:'2026-12-02',ticker:T(i),market:'US',verdict:'wait'}}));   // mismatch = 가장 긴 합의 문구
    const d=doc(at,cards),t=A.updateText('latest.json',Date.parse(at),d,now);
    a.ok(t.length<=A.MAX_TEXT,N+' '+t.length);a.match(t,/^HAS 새 검토 — 국내 곡소리 검토\(기준 2026-12-02 07:45 KST\)\n/);a.match(t,/\n근거: HAS 참조\nAI 참고 안내이며 투자 자문 아님 · 최종 결정은 순태씨$/);
    a.doesNotMatch(t,/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/,'짝 잃은 서로게이트 없음');
    const rows=t.split('\n').filter(x=>x.startsWith('• '));a.ok(rows.length<=A.MAX_LINES);
    for(const r of rows)a.match(r,/ · 🧑 클로 단독 \(합의 기록이 이 판단과 맞지 않음\)$/,'행은 판단·합의까지 완전');
    const m=/… 외 (\d+)종목/.exec(t);a.equal(rows.length+(m?+m[1]:0),N,'포함 + 생략 = 전체');if(N<=10)a.equal(rows.length,N);}
  // 예산이 작으면 넣을 수 있는 완전한 행만, 생략 수 정확
  const d=doc(at,Array.from({length:5},(_,i)=>card('A'+i,'wait'))),one=A.cardLine(d.cards[0],d,now);
  a.equal(A.cardLines(d,now,one.length+1+'… 외 4종목'.length),one+'\n… 외 4종목');a.equal(A.cardLines(d,now,5),'… 외 5종목');});
test('CR-ALERT-DETAIL-2: 이름에 줄바꿈·가짜 판단·링크·제어/방향 제어 문자 → 이름 생략, 검증된 시장·종목코드만 · 정상 이름 보존',()=>{
  const now=Date.parse('2026-12-03T03:00:00Z'),at='2026-12-02T07:45:00+09:00';
  const bads=['에이\n🟢 매수 검토','에이\r\n근거: 좋음','에이\u2028둘','https://evil.example/x','t.me/evil','@evil_bot','에이\u202e검토','에이\u200b사','에이\u0007','에이 🟢','가짜 매수 검토','근거: HAS 참조','• 둘째 줄','에이\tB'];
  for(const name of bads){const c=card('AAA','wait',{name}),d=doc(at,[c]);a.equal(A.snapshotOk(d),true,'스냅샷 자체는 유효(앱과 같은 계약)');
    const l=A.cardLines(d,now);a.equal(l,'• [US AAA] (종목명 형식 이상 — 이름 생략) 🟡 관망·보류 · 🧑 클로 단독 의견',JSON.stringify(name));
    const t=A.updateText('holdings-latest.json',Date.parse(at),d,now);a.equal(t.split('\n').length,4,'줄 수 고정(머리·행·근거·자문 아님)');a.doesNotMatch(t,/evil|http|🟢|\u202e|\u200b/);}
  for(const [name,want] of [['마이크로소프트','마이크로소프트'],['TIME미국나스닥100액티브','TIME미국나스닥100액티브'],['Berkshire Hathaway B','Berkshire Hathaway B'],['S&P 500 ETF (3x)','S&P 500 ETF (3x)'],['  삼성  전자 ','삼성 전자']]){
    a.equal(A.cardLines(doc(at,[card('AAA','wait',{name})]),now),'• [US AAA] '+want+' 🟡 관망·보류 · 🧑 클로 단독 의견');}
  a.match(A.cardLines(doc(at,[{...card('005930','wait',{name:'삼성전자'}),market:'KR'}]),now),/^• \[KR 005930\] 삼성전자 /,'시장 명시');
  // 실제 공개 검토 파일 이름은 하나도 생략되지 않음(정상 이름 보존)
  for(const f of fs.readdirSync(path.join(ROOT,'reviews')).filter(x=>x.endsWith('.json'))){let j;try{j=JSON.parse(fs.readFileSync(path.join(ROOT,'reviews',f),'utf8'));}catch(e){continue;}
    for(const c of (Array.isArray(j.cards)?j.cards:[]))if(c&&c.ticker&&typeof c.name==='string')a.doesNotMatch(A.cardLine(c,j,now),/이름 생략/,f+' '+c.name);}});
// 지피 CR-ALERT-DETAIL-R2-1: TLD 목록 없이 도메인 모양 이름 생략(NFKC 뒤), 도메인 모양 티커는 알림 출력에서만 점 치환
test('CR-ALERT-DETAIL-R2-1: evil.dev·evil.ai·전각 도메인·이상한 TLD 이름 생략, 도메인 모양 티커는 표시만 점 치환·안내, BRK.B·정상 이름·상태 키 불변',()=>{
  const now=Date.parse('2026-12-03T03:00:00Z'),at='2026-12-02T07:45:00+09:00';
  const W='• [US AAA] (종목명 형식 이상 — 이름 생략) 🟡 관망·보류 · 🧑 클로 단독 의견';
  // 순태씨 2026-12-02 '2번': 도메인 모양 이름은 생략 대신 점만 '·'로 바꿔 표시 + '(이름 점 표시 변경)'. 링크 표시(://·www.·@)나 경로(/ \\)가 있으면 계속 생략.
  for(const name of ['ｈｔｔｐｓ：//x','ｗｗｗ．x','t.me/evil','evil.com/x','evil.dev\\x','ｅｖｉｌ．ｃｏｍ／ｘ'])
    a.equal(A.cardLines(doc(at,[card('AAA','wait',{name})]),now),W,JSON.stringify(name));
  const D=' (이름 점 표시 변경) 🟡 관망·보류 · 🧑 클로 단독 의견';
  for(const [name,want] of [['evil.dev','evil·dev'],['evil.ai','evil·ai'],['공식 evil.ai 채널','공식 evil·ai 채널'],['ｅｖｉｌ．ｃｏｍ','evil·com'],['ｅｖｉｌ．ｄｅｖ','evil·dev'],['evil。dev','evil·dev'],['Ｅｖｉｌ．ＡＩ 공식','Evil·AI 공식'],['evil.xn--p1ai','evil·xn--p1ai'],['evil.рф','evil·рф'],['evil.co.kr','evil·co·kr'],['Amazon.com','Amazon·com'],['Amazon.com, Inc.','Amazon·com, Inc·'],['evil.c0m','evil·c0m'],['evil．xyz','evil·xyz'],['evil｡dev','evil·dev'],['evil\u2024dev','evil·dev'],['evil\ufe52dev','evil·dev']]){
    const l=A.cardLines(doc(at,[card('AAA','wait',{name})]),now);a.equal(l,'• [US AAA] '+want+D,JSON.stringify(name));
    a.doesNotMatch(l,/[\p{L}\p{N}][.\u3002\uff0e\uff61]\p{L}/u,'점 남지 않음 '+JSON.stringify(name));}
  // 국내 종목: 코드(숫자)만으로는 알 수 없으므로 이름이 보여야 함 — 점이 들어간 이름도 읽을 수 있게
  a.equal(A.cardLines(doc(at,[{...card('123450','wait',{name:'에이비.씨디'}),market:'KR'}]),now),'• [KR 123450] 에이비·씨디'+D);
  for(const [name,want] of [['Alphabet Inc. Class A','Alphabet Inc. Class A'],['S.p.A 홀딩스','S.p.A 홀딩스'],['3.5배 레버리지','3.5배 레버리지'],['2.0 성장 펀드','2.0 성장 펀드'],['ＳＫ하이닉스','SK하이닉스'],['㈜한화','(주)한화'],['마이크로소프트','마이크로소프트']])
    a.equal(A.cardLines(doc(at,[card('AAA','wait',{name})]),now),'• [US AAA] '+want+' 🟡 관망·보류 · 🧑 클로 단독 의견',JSON.stringify(name));
  // 티커: 계약(snapshotOk)·식별자 그대로, 출력만 바뀜
  for(const [tk,want,chg] of [['EVIL.COM','EVIL·COM',true],['EVIL.AI','EVIL·AI',true],['A.B.CD','A·B·CD',true],['BRK.B','BRK.B',false],['BF-B','BF-B',false],['005930','005930',false]]){
    const c=card(tk,'wait',{name:'정상사'}),d=doc(at,[c]);a.equal(A.snapshotOk(d),true,tk);
    a.equal(A.cardLine(c,d,now),'• [US '+want+']'+(chg?' (코드 점 표시 변경)':'')+' 정상사 🟡 관망·보류 · 🧑 클로 단독 의견',tk);
    a.equal(c.ticker,tk,'원본 식별자 불변');
    const t=A.updateText('holdings-latest.json',Date.parse(at),d,now);a.ok(t.length<=A.MAX_TEXT);if(chg)a.doesNotMatch(t,/[A-Z]\.[A-Z]{2}/,'도메인 모양 없음');}
  // 이름·티커 둘 다 이상해도 행 1개·고정 머리/꼬리·합의 표시 유지
  const rv='GPT-REVIEW-ai-review-20261202-0730.md',c=card('EVIL.COM','wait',{name:'evil.dev',consensus:{status:'agreed',review:rv,date:'2026-12-02',ticker:'EVIL.COM',market:'US',verdict:'wait'}}),d=doc(at,[c]);
  const t=A.updateText('holdings-latest.json',Date.parse(at),d,now);a.equal(t.split('\n').length,4);a.doesNotMatch(t,/evil\.dev|EVIL\.COM/i);
  a.match(t,/\n• \[US EVIL·COM\] \(코드 점 표시 변경\) evil·dev \(이름 점 표시 변경\) 🟡 관망·보류 · 🤝 지피 합의 기록\(미검증\) · 클로 의견\n근거: HAS 참조\n/);
  // 최장 티커 도메인 모양 40장에서도 길이·생략 수 보전
  const T=i=>('Z'+String(i).padStart(2,'0')+'.ABCDEFGHIJK').slice(0,15),cs=Array.from({length:40},(_,i)=>card(T(i),'trim-review',{name:'가'.repeat(60)}));
  const t2=A.updateText('holdings-latest.json',Date.parse(at),doc(at,cs),now),rows=t2.split('\n').filter(x=>x.startsWith('• ')),m=/… 외 (\d+)종목/.exec(t2);
  a.ok(t2.length<=A.MAX_TEXT);a.ok(rows.length<=A.MAX_LINES);a.equal(rows.length+(m?+m[1]:0),40);a.match(t2,/\n근거: HAS 참조\nAI 참고 안내이며 투자 자문 아님 · 최종 결정은 순태씨$/);});
const REASONS=/합성 근거|합성 반론|합성 요지|합성 출처|example\.com|분할/;   // 근거 원문은 알림에 없음(순태씨 12-02: 근거는 HAS 참조)
test('순태씨 12-02: 새 검토 안내 = 종목·판단(앱 카드와 같은 문구) + 근거 HAS 참조, 근거 원문 없음 · 매수 쪽은 판단 보류',()=>{
  const cases=[[[card('AAA','buy-review',{finConnected:true})],/\[US AAA\] AAA사 🧠 매수 후보 · 판단 보류\(재무·시세 검증 전\) · 🧑 클로 단독 의견/],
    [[card('AAA','trim-review')],/\[US AAA\] AAA사 🟠 비중 축소 검토 · 🧑 클로 단독 의견/],[[card('BBB','sell-review')],/\[US BBB\] BBB사 🔴 매도 검토/],
    [[card('AAA','buy-review',{finConnected:true,consensus:{status:'agreed'}})],/🧠 매수 후보 · 판단 보류\(재무·시세 검증 전\) · 🧑 클로 단독 \(합의 기록이 이 판단과 맞지 않음\)/]];
  for(const [cards,re] of cases){
    const base=run(NOON,E(),[ok('holdings-latest.json',doc(AT1,cards))]);a.equal(base.send.length,0,'첫 실행은 기준선만');
    const r=run(NOON+3*H,base.state,[ok('holdings-latest.json',doc(AT2,cards))]);
    a.equal(r.send.length,1);const t=r.send[0].text;
    a.match(t,/^HAS 새 검토 — 보유 종목 검토\(기준 2026-12-01 10:50 KST\)\n/);a.match(t,re);a.match(t,/\n근거: HAS 참조\n/);a.match(t,/최종 결정은 순태씨$/);
    a.doesNotMatch(t,REASONS);a.doesNotMatch(t,/🟢 매수 검토|🟢 추가 매수 검토/,'매수 쪽 행동 문구 없음(D4)');a.ok(t.length<=A.MAX_TEXT);}
  // 같은 기준 시각이면 verdict가 달라도 알림 없음(발송 여부는 판단과 무관)
  const s0=run(NOON,E(),[ok('latest.json',doc(AT1,[card('AAA','wait')]))]).state;
  const x=run(NOON+H,s0,[ok('latest.json',doc(AT1,[card('AAA','buy-review',{finConnected:true})]))]);a.equal(x.send.length,0,'판단만 바뀐 같은 시각 파일은 알림 없음');
  a.deepEqual(x.state,s0);});
test('순태씨 12-02: 알림 판단 문구 = 앱 HASReviewCards 표시와 동일(판단 6종 × 합의 상태), 정렬·10줄 제한',()=>{
  const now=Date.parse('2026-12-03T03:00:00Z'),at='2026-12-02T07:45:00+09:00',rv='GPT-REVIEW-ai-review-20261202-0730.md';
  const strip=x=>x,AG='🤝 지피 합의 기록(미검증) · 클로 의견',app=(cd,d,n)=>{const k=RC.consensusOf(cd,d,n);return k==='agreed'?AG:RC.CONS[k][0];};   // 지피 CR-ALERT-DETAIL-3: 알림은 agreed만 '미검증 기록'으로 낮춤
  for(const v of ['buy-review','add-review','hold-long','wait','trim-review','sell-review']){
    const cons=[undefined,{status:'agreed',review:rv,date:'2026-12-02',ticker:'AAA',market:'US',verdict:v},{status:'disagree',review:rv,date:'2026-12-02',ticker:'AAA',market:'US',verdict:v},
      {status:'no-response',review:rv,date:'2026-12-02',ticker:'AAA',market:'US',verdict:v},{status:'agreed',review:rv,date:'2026-12-02',ticker:'AAA',market:'US',verdict:'wait'},{status:'x'}];
    for(const c of cons){const cd=card('AAA',v,c?{consensus:c}:{}),d=doc(at,[cd]);
      a.equal(A.cardLabel(cd,d,now),strip(RC.shown(v)[0])+' · '+app(cd,d,now),v+' '+JSON.stringify(c));
      if(RC.consensusOf(cd,d,now)!=='agreed')a.equal(A.cardLabel(cd,d,now),RC.shown(v)[0]+' · '+RC.CONS[RC.consensusOf(cd,d,now)][0],'합의 외 상태는 앱과 같은 문구');
      else{a.doesNotMatch(A.cardLabel(cd,d,now),/🤝 지피 합의 ·|🤝 지피 합의$/,'확정 합의처럼 보이지 않음');a.match(A.cardLabel(cd,d,now),/미검증/);}}
    const cd=card('AAA',v,{consensus:cons[1]}),d=doc(at,[cd]);a.equal(A.cardLabel(cd,d,Date.parse('2026-12-20T03:00:00Z')),RC.shown(v)[0]+' · '+RC.CONS[RC.consensusOf(cd,d,Date.parse('2026-12-20T03:00:00Z'))][0],'만료');}
  const many=['wait','hold-long','buy-review','sell-review','trim-review','wait','wait','wait','wait','wait','wait','wait'].map((v,i)=>card('T'+i,v));
  const lines=A.cardLines(doc(at,many),now).split('\n');a.equal(lines.length,11);a.match(lines[0],/\[US T3\] T3사 🔴 매도/);a.match(lines[1],/T4사.*비중 축소/);a.match(lines[2],/T2사.*매수 후보/);a.match(lines[3],/T1사.*장기보유/);a.equal(lines[10],'… 외 2종목');
  a.equal(A.cardLines(doc(at,[{...card('SOXL','trim-review'),name:'SOXL'}]),now),'• [US SOXL] 🟠 비중 축소 검토 · 🧑 클로 단독 의견','이름 = 종목코드면 한 번만');a.match(A.cardLines(doc(at,[{...card('SOXL','trim-review'),name:'SOXL (반도체 3배 레버리지)'}]),now),/^• \[US SOXL\] \(반도체 3배 레버리지\) 🟠/,'이름이 종목코드로 시작하면 코드 한 번만');
  // 40장·긴 이름에서도 길이 제한 안
  const big=doc(at,Array.from({length:40},(_,i)=>card('X'+i,'sell-review',{name:'가'.repeat(60)})));
  const b0=run(NOON,E(),[ok('latest.json',doc(AT1,[card('AAA','wait')]))]).state,rb=run(NOON+3*H,b0,[ok('latest.json',{...big,reviewedAt:AT2})]);a.ok(rb.send[0].text.length<=A.MAX_TEXT);a.match(rb.send[0].text,/외 30종목/);});
test('CR-ALERT-1: 비중·현금 입력(2단계)은 받지 않음, 근거 없음·오래됨·미래·가격 단독 카드도 행동 알림 없음',()=>{
  const r=A.evaluate({now:NOON,state:E(),files:[ok('holdings-latest.json',doc(AT1))],weights:{asOf:NOON,cashPct:1,items:[{ticker:'X',weightPct:90}]},feeds:[{name:'x',maxAgeHours:1}]});
  a.equal(r.ok,true);a.equal(r.send.length,0);
  const s=r.state;
  const noReason=run(NOON+H,s,[ok('holdings-latest.json',doc(AT2,[card('AAA','trim-review',{reasons:[]})]))]);   // 근거 없는 trim → 판단 없는 '새 검토' 안내뿐
  a.equal(noReason.send.length,1);a.match(noReason.send[0].text,/^HAS 새 검토 — 보유 종목 검토/);a.doesNotMatch(noReason.send[0].text,REASONS);a.doesNotMatch(noReason.send[0].text,/근거 없음|환호성|곡소리 ·/);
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
test('CR-ALERT-2/R2-2: 일시 장애(503·형식 오류)를 해소로 오인하지 않음 — 회복 뒤 같은 기준 시각·시간 경과·A→B→A로 재발송 없음, 새 세대 정상 관측에서만 해소',()=>{
  const f='latest.json';let s=run(NOON,E(),[ok(f,doc(AT1))]).state;
  let r=run(NOON+H,s,[ok(f,doc(AT2))]);a.equal(r.send.length,1);s=deliver(r,NOON+H);
  r=run(NOON+2*H,s,[{file:f,status:'missing'}]);a.equal(r.send.length,1);a.match(r.send[0].text,/국내 곡소리 검토 파일: 파일을 읽지 못했어요/);a.equal(r.send[0].id,'feed|latest.json|missing');s=deliver(r,NOON+2*H);
  a.equal(s.seen[f],Date.parse(AT2),'장애가 기준선을 지우지 않음');
  r=run(NOON+3*H,s,[ok(f,doc(AT2))]);a.equal(r.send.length,0,'회복 + 같은 시각 = 알림 없음');a.ok(r.state.notified['feed|latest.json|missing'],'같은 세대 일시 회복은 해소 아님');s=r.state;
  r=run(NOON+4*H,s,[{file:f,status:'missing'}]);a.equal(r.send.length,0,'재장애 = 재발송 없음');
  for(const later of [NOON+2*H+25*H,NOON+8*DAY,NOON+40*DAY]){a.equal(run(later,s,[{file:f,status:'missing'}]).send.length,0,'시간 경과(25시간·8일·40일)로 재발송 없음');}
  r=run(NOON+5*H,s,[{file:f,status:'invalid'}]);a.equal(r.send.length,1,'다른 장애(형식 오류)는 한 번');s=deliver(r,NOON+5*H);
  r=run(NOON+6*H,s,[{file:f,status:'missing'}]);a.equal(r.send.length,0,'A→B→A: 처음 missing 기록이 남아 중복 없음');
  r=run(NOON+6*H,s,[{file:f,status:'invalid'}]);a.equal(r.send.length,0);
  r=run(EVE+6*M,s,[ok(f,doc(AT1))]);a.equal(r.send.length,1);a.match(r.send[0].text,/뒤로 갔어요/);a.equal(r.state.seen[f],Date.parse(AT2),'후퇴는 기준선 유지');
  const AT3='2026-12-01T13:50:00+09:00';
  r=run(NOON+7*H,s,[ok(f,doc(AT3))]);a.equal(r.send.length,1,'새 세대 안내');a.equal(r.send[0].id,'update|latest.json');
  a.deepEqual(Object.keys(r.state.notified).filter(k=>k.startsWith('feed|')),[],'새 세대 정상 관측 = 장애 기록 해소');s=deliver(r,NOON+7*H);
  r=run(NOON+8*H,s,[{file:f,status:'missing'}]);a.equal(r.send.length,1,'해소 뒤 새 장애는 다시 한 번');});
test('CR-ALERT-R2-2: 수신 불명 장애는 시간이 지나도 재시도 없음, 3회 차단은 8일 뒤에도 유지 → 새 세대에서만 해소',()=>{
  const f='holdings-latest.json';let s=run(NOON,E(),[ok(f,doc(AT1))]).state;
  let r=run(NOON+H,s,[{file:f,status:'missing'}]);s=deliver(r,NOON+H,'unknown');a.equal(s.notified['feed|holdings-latest.json|missing'].outcome,'unknown');
  a.equal(run(NOON+H+25*H,s,[{file:f,status:'missing'}]).send.length,0,'25시간 뒤 같은 장애 = 불명 재시도 없음');
  // 3회 확정 실패 → 8일 뒤에도 차단
  let t=run(NOON,E(),[ok(f,doc(AT1))]).state;
  for(let i=1;i<=3;i++){r=run(NOON+i*H,t,[{file:f,status:'invalid'}]);a.equal(r.send.length,1,'실패 '+i);t=A.fail(A.begin(r.state,r.send[0],NOON+i*H),r.send[0],NOON+i*H);}
  for(const later of [NOON+4*H,NOON+8*DAY,NOON+30*DAY]){r=run(later,t,[{file:f,status:'invalid'}]);a.equal(r.send.length,0);a.equal(r.blocked.length,1,'차단 유지');}
  r=run(NOON+5*H,t,[ok(f,doc(AT1))]);a.equal(r.blocked.length+r.send.length,0);a.ok(r.state.fails['feed|holdings-latest.json|invalid'],'같은 세대 회복은 차단 해소 아님');
  r=run(NOON+5*H,t,[ok(f,doc(AT2))]);a.equal(r.state.fails['feed|holdings-latest.json|invalid'],undefined,'새 세대 = 해소');});
test('CR-ALERT-R2-2: 상태 계약 — 고정 키 공간·정확한 필드·pending·시계 후퇴(기록이 미래) = 발송 중단, 초기화 없음',()=>{
  const s0=run(NOON,E(),[ok('latest.json',doc(AT1))]).state;
  const good=JSON.stringify(s0);a.equal(A.parseState(good).ok,true);
  const v=x=>JSON.stringify(Object.assign({v:3,seen:{},sent:{},notified:{},fails:{},pending:null},x));
  for(const raw of [v({notified:{'feed|latest.json|gone':{at:1,outcome:'ok',ref:0}}}),v({notified:{'update|x.json':{at:1,outcome:'ok',ref:0}}}),v({notified:{'feed|latest.json|missing':{at:1,outcome:'ok'}}}),
    v({notified:{'feed|latest.json|missing':{at:1,outcome:'ok',ref:0,extra:1}}}),v({fails:{'update|latest.json':{n:4,at:1,ref:0}}}),v({fails:{'update|latest.json':{n:1,at:1.5,ref:0}}}),
    v({pending:{id:'feed|latest.json|x',at:1,ref:0}}),v({pending:{id:'update|latest.json',at:1}}),v({pending:'x'}),v({extra:1}),JSON.stringify({v:3,seen:{},sent:{},notified:{},fails:{}}),v({seen:{'latest.json':-1},sent:{'latest.json':-1}}),JSON.stringify(Object.assign(A.emptyState(),{v:2}))])
    a.equal(A.parseState(raw).ok,false,raw.slice(0,90));
  // 시계 후퇴: 기록이 now+5분보다 미래 → state-clock(발송 없음)
  const st=deliver(run(NOON+H,s0,[ok('latest.json',doc(AT2))]),NOON+H);
  const back=A.evaluate({now:NOON-H,state:st,files:[{file:'latest.json',status:'missing'}]});a.equal(back.ok,false);a.equal(back.reason,'state-clock');a.equal(back.send.length,0);
  a.equal(A.evaluate({now:NOON+H+60000,state:st,files:[ok('latest.json',doc(AT2))]}).ok,true,'5분 안 오차는 허용');
  // 재시작(같은 상태 재평가)은 결과 동일·재발송 없음
  const r1=A.evaluate({now:NOON+2*H,state:st,files:[ok('latest.json',doc(AT2))]}),r2=A.evaluate({now:NOON+2*H,state:st,files:[ok('latest.json',doc(AT2))]});a.deepEqual(r1,r2);a.equal(r1.send.length,0);
  // begin/commit/fail 계약
  const r=run(NOON+3*H,st,[{file:'latest.json',status:'missing'}]),m=r.send[0];
  a.throws(()=>A.commit(r.state,m,NOON,'ok'),/pending-mismatch/);a.throws(()=>A.fail(r.state,m,NOON),/pending-mismatch/);
  const b=A.begin(r.state,m,NOON+3*H);a.throws(()=>A.begin(b,m,NOON+3*H),/pending-busy/);a.throws(()=>A.begin(r.state,{id:'x|y',ref:0},NOON));
  a.ok(A.checkState(b));a.equal(A.commit(b,m,NOON+3*H,'ok').pending,null);a.equal(A.fail(b,m,NOON+3*H).pending,null);});
test('CR-ALERT-R2-1: 남은 pending(발송 뒤 중단·결과 저장 실패) = 다음 평가에서 수신 불명 기록, 같은 건 재시도 없음',()=>{
  const f='fear-us-latest.json';let s=run(NOON,E(),[ok(f,doc(AT1))]).state;
  let r=run(NOON+H,s,[ok(f,doc(AT2))]);const p=A.begin(r.state,r.send[0],NOON+H);   // 발송 직후 중단 가정
  r=run(NOON+2*H,p,[ok(f,doc(AT2))]);a.deepEqual(r.unresolved,['update|fear-us-latest.json']);a.equal(r.send.length,0,'같은 세대 재시도 없음');
  a.equal(r.state.notified['update|fear-us-latest.json'].outcome,'unknown');a.equal(r.state.seen[f],Date.parse(AT2));a.equal(r.state.pending,null);
  r=run(NOON+2*H,s,[{file:f,status:'missing'}]);const q=A.begin(r.state,r.send[0],NOON+2*H);
  r=run(NOON+40*DAY,q,[{file:f,status:'missing'}]);a.deepEqual(r.unresolved,['feed|fear-us-latest.json|missing']);a.equal(r.send.length,0,'장애 불명도 재시도 없음');});
test('CR-ALERT-2: 입력 계약 — 시각·파일 목록·상태 손상은 ok:false(발송 없음), 상태 초기화 안 함',()=>{
  a.equal(A.evaluate({}).ok,false);a.equal(A.evaluate({now:-1,state:E(),files:[ok('latest.json',doc(AT1))]}).reason,'invalid-now');
  for(const files of [[],[ok('x.json',doc(AT1))],[ok('latest.json',doc(AT1)),ok('latest.json',doc(AT1))],[{file:'latest.json',status:'weird'}],Array(4).fill(0).map((_,i)=>ok('latest.json',doc(AT1))),'x'])
    a.equal(A.evaluate({now:NOON,state:E(),files}).reason,'invalid-files');
  for(const raw of ['{','[]','{"v":1,"seen":{},"notified":{},"fails":{}}','{"v":3,"seen":{"x.json":1},"sent":{"x.json":1},"notified":{},"fails":{},"pending":null}','{"v":3,"seen":{"latest.json":5},"sent":{"latest.json":5},"notified":{"update|latest.json":{"at":1,"outcome":"maybe","ref":5}},"fails":{},"pending":null}',
    '{"v":3,"seen":{"latest.json":5},"sent":{"latest.json":1},"notified":{},"fails":{"update|latest.json":{"at":1,"n":0,"ref":5}},"pending":null}',JSON.stringify({v:3,seen:{},sent:{},fails:{},pending:null,notified:Object.fromEntries(Array(61).fill(0).map((_,i)=>['k'+i,{at:1,outcome:'ok',ref:0}]))}),'x'.repeat(9001)]){
    a.equal(A.parseState(raw).ok,false,raw.slice(0,60));}
  a.equal(A.parseState(null).reason,'state-absent');a.equal(A.parseState(undefined).reason,'state-absent');a.equal(A.parseState('').reason,'state-corrupt','빈 문자열 = 손상(재초기화 안 함)');
  a.equal(A.parseState(A.initialState()).ok,true);
  a.equal(A.evaluate({now:NOON,state:{v:2},files:[ok('latest.json',doc(AT1))]}).reason,'state-corrupt');});
test('조용한 시간(22~07시 KST): 자료 장애만 발송, 새 검토 안내는 보류(기록 안 함) → 아침 발송',()=>{
  let s=run(NOON,E(),[ok('latest.json',doc(AT1)),ok('holdings-latest.json',doc(AT1))]).state;
  const r=run(NIGHT,s,[ok('latest.json',doc(AT2)),{file:'holdings-latest.json',status:'missing'}]);
  a.equal(r.send.length,1);a.match(r.send[0].text,/보유 종목 검토 파일: 파일을 읽지 못했어요/);a.equal(r.held.length,1);a.equal(r.held[0].id,'update|latest.json');
  s=deliver(r,NIGHT);a.equal(s.sent['latest.json'],Date.parse(AT1),'보류분은 전달 세대 미갱신');a.equal(s.seen['latest.json'],Date.parse(AT2),'관측 고수위는 즉시 상승');
  const m=run(NIGHT+9*H,s,[ok('latest.json',doc(AT2)),{file:'holdings-latest.json',status:'missing'}]);a.equal(m.send.length,1);a.equal(m.send[0].id,'update|latest.json');
  a.equal(A.quiet(Date.parse('2026-12-01T12:59:00Z')),false);a.equal(A.quiet(Date.parse('2026-12-01T13:00:00Z')),true);a.equal(A.quiet(Date.parse('2026-12-01T22:00:00Z')),false);});
test('CR-ALERT-3: commit/fail — 확정 실패는 기록 없이 재시도·같은 상태 3회면 중단, 불명은 보낸 것으로 기록(자동 재시도 없음), 발송 상한',()=>{
  const f='latest.json';let s=run(NOON,E(),[ok(f,doc(AT1))]).state;
  let r=run(NOON+H,s,[ok(f,doc(AT2))]);const item=r.send[0];
  for(let i=1;i<=3;i++){s=A.fail(A.begin(r.state,item,NOON+i*H),item,NOON+i*H);r=run(NOON+(i+1)*H,s,[ok(f,doc(AT2))]);}
  a.equal(r.send.length,0);a.equal(r.blocked.length,1,'3회 확정 실패 → 자동 재시도 중단');
  r=run(NOON+5*H,s,[ok(f,doc('2026-12-01T13:50:00+09:00'))]);a.equal(r.send.length,1,'상태가 바뀌면 다시');
  const u=A.commit(A.begin(r.state,r.send[0],NOON+5*H),r.send[0],NOON+5*H,'unknown');a.equal(u.notified['update|'+f].outcome,'unknown');a.deepEqual(u.fails,{},'불명 = 실패 횟수 정리');
  a.equal(run(NOON+6*H,u,[ok(f,doc('2026-12-01T13:50:00+09:00'))]).send.length,0,'불명은 재발송 안 함');
  a.throws(()=>A.commit(A.begin(E(),item,NOON),item,NOON,'fail'));
  a.ok(A.checkState(u));a.throws(()=>A.begin(E(),item,NOON),/bad-input/,'관측 없는 파일의 안내 의도 거부');
  // 발송 상한: 3파일 × (장애) 최대 3건 ≤ MAX_SEND
  const many=run(NOON,E(),Object.keys(A.FILES).map(x=>({file:x,status:'missing'})));a.ok(many.send.length<=A.MAX_SEND);a.equal(many.send.length,3);});
test('모듈은 네트워크·저장·주문 기능이 없음',()=>{
  const src=fs.readFileSync(path.join(ROOT,'has','alert-rules.js'),'utf8').replace(/^\s*\/?\*.*$/gm,'');
  a.doesNotMatch(src,/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|UrlFetchApp|PropertiesService|order|주문)\b/);});

/* ---------- 가짜 GAS(UrlFetch·Properties·Lock) 통합 시험 ---------- */
const TOKEN='999999:FAKE-TOKEN-NOT-REAL',GAS=fs.readFileSync(path.join(ROOT,'gas','has-alert-telegram.gs'),'utf8');
function gas(opts){
  const props=Object.assign({HAS_TG_TOKEN:TOKEN,HAS_TG_CHAT:'1'},opts.absent?{}:{HAS_ALERT_STATE:A.initialState()},opts.props||{}),logs=[],tg=[],reads=[];let sets=0,snap=null;
  for(const k of Object.keys(props))if(props[k]===null)delete props[k];
  const reviews=opts.reviews||{};
  const UrlFetchApp={fetch(url,o){
    if(url.startsWith('https://api.telegram.org/')){const n=tg.length;tg.push(o.payload.text);const h=(opts.tg||[])[n]||'ok';
      if(opts.snapAtTg===n)snap=JSON.parse(JSON.stringify(props));if(opts.onTg)opts.onTg(n,props);
      if(h==='throw')throw new Error('Exception: request failed for https://api.telegram.org/bot'+TOKEN+'/sendMessage');
      const [code,body]=h==='ok'?[200,JSON.stringify({ok:true,result:{message_id:100+n}})]:h==='429'?[429,'{"ok":false,"error_code":429}']:h==='403'?[403,'{"ok":false,"error_code":403}']:h==='500'?[500,'bad gateway']:h==='200junk'?[200,'<html>']:[200,'{"ok":true}'];
      return {getResponseCode:()=>code,getContentText:()=>body};}
    const f=url.replace(/^https:\/\/kstgoup-bit\.github\.io\/Portfolio\/reviews\//,'').replace(/\?t=\d+$/,'');reads.push(f);if(opts.onRead)opts.onRead(f,props);const v=reviews[f];
    if(v==='throw')throw new Error('dns');if(v===undefined)return {getResponseCode:()=>404,getContentText:()=>''};
    return {getResponseCode:()=>200,getContentText:()=>typeof v==='string'?v:JSON.stringify(v)};}};
  const PropertiesService={getScriptProperties:()=>({getProperty:k=>{if(opts.getThrow&&opts.getThrow(k))throw new Error('prop');if(opts.onGet)opts.onGet(k,props);return Object.prototype.hasOwnProperty.call(props,k)?props[k]:null;},
    setProperty:(k,v)=>{sets++;if(opts.saveFailAt&&sets>=opts.saveFailAt)throw new Error('quota');props[k]=v;if(opts.onSet)opts.onSet(k,v,props,sets);}})};
  let released=0;const LockService={getScriptLock:()=>({tryLock:()=>{if(opts.onLock)opts.onLock(props);if(opts.lock==='throw')throw new Error('x');return opts.lock!==false;},releaseLock:()=>{released++;}})};
  class FakeDate extends Date{static now(){return opts.now;}}
  const ctx={UrlFetchApp,PropertiesService,LockService,console:{log:m=>logs.push(String(m))},HASAlertRules:A,JSON,Date:FakeDate};
  vm.createContext(ctx);vm.runInContext(GAS,ctx);ctx[opts.fn||'hasAlertRun']();
  return {props,logs,tg,reads,released,snap,state:(()=>{try{return props.HAS_ALERT_STATE?JSON.parse(props.HAS_ALERT_STATE):null;}catch(e){return 'unparsable';}})()};}
const all=at=>({'latest.json':doc(at),'fear-us-latest.json':doc(at),'holdings-latest.json':doc(at)});
const seeded=()=>{const g=gas({now:NOON,reviews:all(AT1)});return g.props.HAS_ALERT_STATE;};
test('가짜 GAS: 첫 실행 기준선만 저장·발송 0, 새 검토 3건 확정 성공 시 건마다 저장, 다음 실행 재발송 없음',()=>{
  const g0=gas({now:NOON,reviews:all(AT1)});a.equal(g0.tg.length,0);a.deepEqual(Object.keys(g0.state.seen).sort(),Object.keys(A.FILES).sort());a.equal(g0.released,1);
  a.deepEqual(g0.reads,Object.keys(A.FILES),'공개 검토 파일 3개만 읽음');
  const g1=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:g0.props.HAS_ALERT_STATE}});a.equal(g1.tg.length,3);
  for(const t of g1.tg){a.doesNotMatch(t,REASONS);a.match(t,/\[US AAA\] AAA사 🟡 관망·보류/);a.match(t,/근거: HAS 참조/);}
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
  const g4=gas({now:NOON+4*H,reviews:{'latest.json':doc(AT2),'fear-us-latest.json':doc(AT1),'holdings-latest.json':doc(AT1)},props:{HAS_ALERT_STATE:st}});a.equal(g4.tg.length,0);a.match(g4.logs.at(-1),/차단 1/);});
test('가짜 GAS: 상태 손상·잠금 실패·토큰 없음·긴급 정지 = 발송 0·상태 그대로, 저장 실패 = 남은 발송 중단',()=>{
  for(const props of [{HAS_ALERT_STATE:'{broken'},{HAS_ALERT_STATE:'{"v":1}'}]){const g=gas({now:NOON,reviews:all(AT2),props});a.equal(g.tg.length,0);a.equal(g.props.HAS_ALERT_STATE,props.HAS_ALERT_STATE,'초기화 안 함');a.match(g.logs.join(),/손상/);}
  for(const lock of [false,'throw']){const g=gas({now:NOON,reviews:all(AT2),lock});a.equal(g.tg.length,0);a.deepEqual(g.state,A.emptyState());a.match(g.logs.join(),/잠금 실패/);}
  a.match(gas({now:NOON,reviews:all(AT2),props:{HAS_TG_TOKEN:null}}).logs.join(),/토큰·채팅 ID 없음/);
  for(const stopVal of ['1','']){const z=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STOP:stopVal,HAS_ALERT_STATE:seeded()}});a.equal(z.tg.length,0,'STOP 값 '+JSON.stringify(stopVal)+' = 정지');a.equal(z.reads.length,0);}
  const st=gas({now:NOON,reviews:all(AT2),props:{HAS_ALERT_STOP:'1',HAS_ALERT_STATE:seeded()}});a.equal(st.tg.length,0);a.equal(st.reads.length,0);
  const g0=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:seeded()},saveFailAt:1});a.equal(g0.tg.length,0,'평가 뒤 저장 실패 = 발송 없음');
  const g1=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:seeded()},saveFailAt:3});a.equal(g1.tg.length,1,'1건 뒤 결과 저장 실패 = 중단');a.match(g1.logs.at(-1),/결과 저장 실패/);});
test('가짜 GAS: 검토 파일 404·예외·깨진 JSON·과대 응답 → 장애 안내(조용한 시간에도), 계좌·백업 접근·트리거·시험 발송 함수 없음',()=>{
  const big='{"v":1,"x":"'+'a'.repeat(1000001)+'"}';
  const g=gas({now:NIGHT,reviews:{'latest.json':'throw','fear-us-latest.json':'{oops','holdings-latest.json':big},props:{HAS_ALERT_STATE:seeded()}});
  a.equal(g.tg.length,3);a.match(g.tg.join('\n'),/파일을 읽지 못했어요[\s\S]*형식이 맞지 않아요[\s\S]*형식이 맞지 않아요/);
  a.match(GAS,/hasAlertProp_\(props, 'HAS_TG_TOKEN'\)/);a.doesNotMatch(GAS,/bot\d{6,}:/);a.doesNotMatch(GAS,/ScriptApp|newTrigger|hasAlertTest|holdings-\d|accounts|snapshots|backup|localStorage|SpreadsheetApp|DriveApp/);
  a.doesNotMatch(GAS,/console\.log\([^)]*(e\.message|token|getContentText)/,'예외·토큰·응답 원문 로그 없음');});
test('가짜 GAS CR-ALERT-R2-1: 발송 직후 강제 중단 → 다음 실행은 그 건을 수신 불명으로 기록하고 재발송 없음, 남은 건만 이어감',()=>{
  const g=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:seeded()},snapAtTg:1});a.equal(g.tg.length,3);
  const dead=JSON.parse(g.snap.HAS_ALERT_STATE);a.equal(dead.pending.id,'update|fear-us-latest.json','호출 전에 pending 내구 저장');a.equal(dead.notified['update|latest.json'].outcome,'ok');
  const g2=gas({now:NOON+2*H,reviews:all(AT2),props:{HAS_ALERT_STATE:g.snap.HAS_ALERT_STATE}});   // 중단 시점 상태에서 재실행
  a.equal(g2.tg.length,1,'중단된 건 재발송 없음, 남은 1건만');a.match(g2.tg[0],/보유 종목 검토/);
  a.equal(g2.state.notified['update|fear-us-latest.json'].outcome,'unknown');a.equal(g2.state.pending,null);a.match(g2.logs.join('\n'),/결과 미기록 1건 = 수신 불명/);
  a.equal(gas({now:NOON+3*H,reviews:all(AT2),props:{HAS_ALERT_STATE:g2.props.HAS_ALERT_STATE}}).tg.length,0);});
test('가짜 GAS CR-ALERT-R2-1: 결과 저장 실패 → pending 보존 → 다음 실행 불명 처리(재발송 0), 발송 전 기록 실패 → 호출 0',()=>{
  const g=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:seeded()},saveFailAt:3});a.equal(g.tg.length,1);
  a.equal(g.state.pending.id,'update|latest.json','앞서 저장한 pending 그대로');
  const g2=gas({now:NOON+2*H,reviews:all(AT2),props:{HAS_ALERT_STATE:g.props.HAS_ALERT_STATE}});
  a.equal(g2.tg.length,2);a.ok(g2.tg.every(t=>!/국내 곡소리 검토가/.test(t)),'불명 건 재발송 없음');a.equal(g2.state.notified['update|latest.json'].outcome,'unknown');
  const b=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:seeded()},saveFailAt:2});a.equal(b.tg.length,0,'pending 저장 실패 = 호출 0');a.match(b.logs.at(-1),/발송 전 기록 실패/);
  a.equal(b.state.pending,null);
  // 부분 성공(1 ok, 2 확정 실패) 뒤 재실행: 성공 건은 다시 안 보내고 실패 건만 재시도
  const p=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:seeded()},tg:['ok','429']});a.equal(p.tg.length,2);
  const p2=gas({now:NOON+2*H,reviews:all(AT2),props:{HAS_ALERT_STATE:p.props.HAS_ALERT_STATE}});a.equal(p2.tg.length,2);a.match(p2.tg[0],/미국 곡소리 검토/);a.match(p2.tg[1],/보유 종목 검토/);});
test('가짜 GAS CR-ALERT-R2-3: 잠금 대기 중·검토 조회 중·첫 발송 뒤 정지, 수신 설정 변경, 속성 읽기 오류 = 그 뒤 발송 없음 · 로그에 설정 값 없음',()=>{
  const stop=p=>{p.HAS_ALERT_STOP='1';};
  const L=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:seeded()},onLock:stop});a.equal(L.tg.length,0);a.equal(L.reads.length,0,'잠금 뒤 정지 확인 → 조회 안 함');a.match(L.logs.join(),/긴급 정지 — 중단\(잠금 뒤 확인\)/);a.equal(L.released,1);
  const R=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:seeded()},onRead:(f,p)=>{if(f==='fear-us-latest.json')stop(p);}});a.equal(R.tg.length,0,'조회 중 정지 = 발송 0');a.match(R.logs.at(-1),/멈춤: 긴급 정지/);
  const T=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:seeded()},onTg:(n,p)=>{if(n===0)stop(p);}});a.equal(T.tg.length,1,'첫 발송 뒤 정지 = 나머지 중단');a.equal(T.state.notified['update|latest.json'].outcome,'ok');a.equal(T.state.pending,null);
  for(const change of [p=>{p.HAS_TG_CHAT='2';},p=>{p.HAS_TG_TOKEN='888888:OTHER-FAKE';},p=>{delete p.HAS_TG_CHAT;}]){
    const C=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:seeded()},onTg:(n,p)=>{if(n===0)change(p);}});a.equal(C.tg.length,1);a.match(C.logs.at(-1),/수신 설정 변경|설정 읽기 오류/);}
  let reads=0;const E1=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:seeded()},getThrow:k=>k==='HAS_ALERT_STOP'&&++reads>=5});a.equal(E1.tg.length,1,'두 번째 발송 직전 STOP 읽기 오류 = 중단');a.match(E1.logs.at(-1),/설정 읽기 오류/);
  const E0=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:seeded()},getThrow:k=>k==='HAS_ALERT_STOP'});a.equal(E0.tg.length,0);a.equal(E0.reads.length,0);
  const E2=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:seeded()},getThrow:k=>k==='HAS_TG_CHAT'});a.equal(E2.tg.length,0);
  for(const g of [L,R,T,E1,E0,E2])for(const l of g.logs)a.ok(!l.includes(TOKEN)&&!l.includes('888888')&&!/HAS_TG_CHAT|chat_id/.test(l),l);});

/* ---------- 지피 CR-ALERT-R3 ---------- */
const AT3='2026-12-01T13:50:00+09:00',AT4='2026-12-01T16:50:00+09:00',EVE=Date.parse('2026-12-01T08:00:00Z'),M=10*60000;   // EVE = KST 17:00
test('CR-ALERT-R3-2: A→C(3회 확정 실패 차단)→B→C — B는 regressed, C 차단 보전(덮어쓰기·해제 없음), D에서만 다시',()=>{
  const f='latest.json';let s=run(EVE,E(),[ok(f,doc(AT1))]).state;   // A
  for(let i=1;i<=3;i++){const r=run(EVE+i*M,s,[ok(f,doc(AT3))]);a.equal(r.send.length,1);a.equal(r.send[0].ref,Date.parse(AT3));s=A.fail(A.begin(r.state,r.send[0],EVE+i*M),r.send[0],EVE+i*M);}
  a.equal(s.fails['update|'+f].n,3);a.equal(s.seen[f],Date.parse(AT3),'C 관측 고수위');a.equal(s.sent[f],Date.parse(AT1),'전달 세대는 A');
  let r=run(EVE+4*M,s,[ok(f,doc(AT2))]);   // B (A<B<C)
  a.equal(r.send.length,1);a.equal(r.send[0].id,'feed|'+f+'|regressed','B = 후퇴');a.equal(r.send.filter(x=>x.id.startsWith('update|')).length,0,'B 안내 없음');
  a.deepEqual(r.state.fails['update|'+f],s.fails['update|'+f],'C 차단 그대로');s=deliver(r,EVE+4*M);
  a.throws(()=>A.fail(A.begin(r.state,{id:'update|'+f,ref:Date.parse(AT2)},NOON),{id:'update|'+f,ref:Date.parse(AT2)},NOON),'옛 세대 B로 C 실패 덮어쓰기 불가');
  r=run(EVE+5*M,s,[ok(f,doc(AT3))]);a.equal(r.send.length,0,'C 다시 = 재시도 없음');a.equal(r.blocked.length,1);a.equal(r.blocked[0].ref,Date.parse(AT3));
  a.ok(r.state.notified['feed|'+f+'|regressed'],'같은 C 회복은 후퇴 장애 해소 아님');s=r.state;
  r=run(EVE+6*M,s,[ok(f,doc(AT4))]);a.equal(r.send.length,1);a.equal(r.send[0].ref,Date.parse(AT4),'D = 새 세대 안내');a.equal(r.state.notified['feed|'+f+'|regressed'],undefined,'D에서 후퇴 장애 해소');
  s=deliver(r,EVE+6*M);a.equal(s.sent[f],Date.parse(AT4));a.equal(s.fails['update|'+f],undefined);a.ok(A.checkState(s,EVE+6*M));});
test('CR-ALERT-R3-2: 조용한 시간에 C 관측 뒤 B = regressed, 아침 C 정확한 세대 안내 · 부분 성공으로 미발송 C → D 진행 시 D 안내 · 재시작 동일',()=>{
  const f='holdings-latest.json';let s=run(NOON,E(),[ok(f,doc(AT1))]).state;
  let r=run(NIGHT,s,[ok(f,doc(AT3))]);a.equal(r.held.length,1);s=deliver(r,NIGHT);a.equal(s.seen[f],Date.parse(AT3));
  r=run(NIGHT+H,s,[ok(f,doc(AT2))]);a.equal(r.send.length,1);a.equal(r.send[0].id,'feed|'+f+'|regressed','야간 C 뒤 B = 후퇴(자료 장애라 야간에도 안내)');a.equal(r.held.length,0);s=deliver(r,NIGHT+H);
  r=run(NIGHT+9*H,s,[ok(f,doc(AT3))]);a.equal(r.send.length,1);a.match(r.send[0].text,/기준 2026-12-01 13:50 KST/,'아침에 C 세대 그대로');
  const r2=run(NIGHT+9*H,s,[ok(f,doc(AT3))]);a.deepEqual(r,r2,'재시작 = 같은 결과');
  // 부분 성공: 3파일 중 앞 건 수신 불명으로 멈춰 C 미발송 → 다음에 D가 오면 D 안내
  let g=run(EVE,E(),Object.keys(A.FILES).map(x=>ok(x,doc(AT1)))).state;
  r=run(EVE+M,g,Object.keys(A.FILES).map(x=>ok(x,doc(AT3))));a.equal(r.send.length,3);
  g=A.commit(A.begin(r.state,r.send[0],EVE+M),r.send[0],EVE+M,'unknown');   // 1건 불명 뒤 중단
  r=run(EVE+2*M,g,[ok('latest.json',doc(AT3)),ok('fear-us-latest.json',doc(AT4)),ok('holdings-latest.json',doc(AT3))]);
  a.deepEqual(r.send.map(x=>[x.id,x.ref]),[['update|fear-us-latest.json',Date.parse(AT4)],['update|holdings-latest.json',Date.parse(AT3)]]);
  a.ok(A.checkState(deliver(r,EVE+2*M),EVE+2*M));});
test('CR-ALERT-R3-2/R3-3: 무작위 합성 실행 300회 — 매 단계 상태가 의미 계약을 지키고, 관측 고수위는 줄지 않음',()=>{
  let seed=7;const rnd=n=>{seed=(seed*1103515245+12345)%2147483648;return seed%n;};
  const ats=[AT1,AT2,AT3,AT4,'2026-12-01T19:50:00+09:00'];const fs3=Object.keys(A.FILES);
  for(let trial=0;trial<20;trial++){let s=E(),now=Date.parse('2026-12-01T12:00:00Z');
    for(let step=0;step<15;step++){now+=rnd(5)*H+60000;
      const files=fs3.map(x=>{const k=rnd(8);return k===0?{file:x,status:'missing'}:k===1?{file:x,status:'invalid'}:ok(x,doc(ats[rnd(ats.length)]));});
      const prev=s.seen;const r=A.evaluate({now,state:s,files});a.equal(r.ok,true,r.reason);a.ok(A.checkState(r.state,now),'평가 뒤 '+JSON.stringify(r.state));
      for(const k in prev)a.ok(r.state.seen[k]>=prev[k],'고수위 단조');
      s=r.state;
      for(const m of r.send){s=A.begin(s,m,now);a.ok(A.checkState(s,now),'begin 뒤');const o=rnd(4);
        if(o===3)break;   // 발송 뒤 중단(pending 남김)
        s=o===0?A.fail(s,m,now):o===1?A.cancel(s,m,now):A.commit(s,m,now,o===2?'ok':'unknown');a.ok(A.checkState(s,now),'결과 뒤');}}}});
test('CR-ALERT-R3-3: 미래 ref·모순 기록·빈 문자열은 손상(발송 0), 미래 update ref로 정상 새 검토가 억제되지 않음',()=>{
  const f='latest.json',T1=Date.parse(AT1),T2=Date.parse(AT2),FUT=Date.parse('2030-01-01T00:00:00Z');
  const base={v:3,seen:{[f]:T2},sent:{[f]:T1},notified:{},fails:{},pending:null};a.ok(A.checkState(base,NOON+H));
  const mk=x=>Object.assign(JSON.parse(JSON.stringify(base)),x);
  const bads={
    '미래 update 성공 ref':mk({sent:{[f]:FUT},seen:{[f]:FUT},notified:{['update|'+f]:{at:NOON,outcome:'ok',ref:FUT}}}),
    '성공 ref > 전달 세대':mk({notified:{['update|'+f]:{at:NOON,outcome:'ok',ref:T2}}}),
    '미래 pending update ref':mk({pending:{id:'update|'+f,at:NOON,ref:FUT}}),
    'pending update ≤ 전달 세대':mk({pending:{id:'update|'+f,at:NOON,ref:T1}}),
    '실패 ref ≤ 전달 세대':mk({fails:{['update|'+f]:{n:1,at:NOON,ref:T1}}}),
    '실패 ref > 고수위':mk({fails:{['update|'+f]:{n:1,at:NOON,ref:T2+1}}}),
    '장애 ref ≠ 고수위':mk({notified:{['feed|'+f+'|missing']:{at:NOON,outcome:'ok',ref:T1}}}),
    '장애 성공·실패 공존':mk({notified:{['feed|'+f+'|missing']:{at:NOON,outcome:'ok',ref:T2}},fails:{['feed|'+f+'|missing']:{n:1,at:NOON,ref:T2}}}),
    '안내 실패 ref ≤ 성공 ref':mk({sent:{[f]:T2},notified:{['update|'+f]:{at:NOON,outcome:'ok',ref:T2}},fails:{['update|'+f]:{n:1,at:NOON,ref:T2}}}),
    '보낸 장애를 pending':mk({notified:{['feed|'+f+'|missing']:{at:NOON,outcome:'ok',ref:T2}},pending:{id:'feed|'+f+'|missing',at:NOON,ref:T2}}),
    '전달 세대 > 고수위':mk({sent:{[f]:T2+1}}),
    'seen만 있음':mk({sent:{}}),'sent만 있음':mk({seen:{},notified:{}}),
    '관측 없는 파일 안내 기록':mk({notified:{'update|holdings-latest.json':{at:NOON,outcome:'ok',ref:0}}})};
  for(const [name,st] of Object.entries(bads)){
    a.equal(A.checkState(st,NOON+H),false,name);if(!name.startsWith('미래'))a.equal(A.parseState(JSON.stringify(st)).ok,false,name);
    const r=A.evaluate({now:NOON+H,state:st,files:[ok(f,doc(AT2))]});a.equal(r.ok,false,name);a.equal(r.send.length,0);}
  // 형식상 정상이지만 ref가 now+5분보다 미래 → state-clock(억제 대신 중단)
  const fut=mk({seen:{[f]:FUT},sent:{[f]:FUT},notified:{['update|'+f]:{at:NOON,outcome:'ok',ref:FUT}}});a.equal(A.parseState(JSON.stringify(fut)).ok,true);
  a.equal(A.evaluate({now:NOON+H,state:fut,files:[ok(f,doc(AT2))]}).reason,'state-clock');
  const futPend=mk({seen:{[f]:FUT},pending:{id:'update|'+f,at:NOON,ref:FUT}});a.equal(A.evaluate({now:NOON+H,state:futPend,files:[ok(f,doc(AT2))]}).reason,'state-clock','pending 미래 ref가 기록되기 전에 중단');});
test('가짜 GAS CR-ALERT-R3-3: 상태 없음 = 자동 초기화 없이 중단, 빈 문자열 = 손상 보존, hasAlertSetup은 없을 때만 만들고 덮어쓰지 않음',()=>{
  const g=gas({now:NOON,reviews:all(AT1),absent:true});a.equal(g.tg.length,0);a.equal(g.props.HAS_ALERT_STATE,undefined,'자동 생성 없음');a.match(g.logs.join(),/알림 상태 없음 — 자동 초기화 안 함/);a.equal(g.reads.length,0);
  const e=gas({now:NOON,reviews:all(AT2),props:{HAS_ALERT_STATE:''}});a.equal(e.tg.length,0);a.equal(e.props.HAS_ALERT_STATE,'','빈 문자열 보존');a.match(e.logs.join(),/손상/);
  const s1=gas({now:NOON,absent:true,fn:'hasAlertSetup'});a.equal(s1.props.HAS_ALERT_STATE,A.initialState());a.equal(s1.tg.length,0);a.equal(s1.reads.length,0);a.equal(s1.released,1);
  for(const keep of ['','{broken',seeded()]){const s2=gas({now:NOON,fn:'hasAlertSetup',props:{HAS_ALERT_STATE:keep}});a.equal(s2.props.HAS_ALERT_STATE,keep,'덮어쓰지 않음');a.match(s2.logs.join(),/이미 있음/);}
  const s3=gas({now:NOON,absent:true,fn:'hasAlertSetup',getThrow:k=>k==='HAS_ALERT_STATE'});a.equal(s3.props.HAS_ALERT_STATE,undefined);a.match(s3.logs.join(),/읽기 오류/);});
test('가짜 GAS CR-ALERT-R3-1: pending 저장·재읽기 중 정지·채팅·토큰 변경·읽기 오류 → 호출 0, pending 취소 저장(보낸·실패 기록 없음)',()=>{
  const isPend=(k,v)=>k==='HAS_ALERT_STATE'&&JSON.parse(v).pending!==null;
  const changes={stop:p=>{p.HAS_ALERT_STOP='1';},emptyStop:p=>{p.HAS_ALERT_STOP='';},chat:p=>{p.HAS_TG_CHAT='2';},token:p=>{p.HAS_TG_TOKEN='888888:OTHER-FAKE';},chatGone:p=>{delete p.HAS_TG_CHAT;}};
  for(const [name,ch] of Object.entries(changes)){
    let fired=false;const g=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:seeded()},onSet:(k,v,p)=>{if(!fired&&isPend(k,v)){fired=true;ch(p);}}});
    a.equal(g.tg.length,0,name+': 호출 0');a.equal(g.state.pending,null,name+': pending 취소');a.deepEqual(g.state.notified,{},name);a.deepEqual(g.state.fails,{},name);
    a.match(g.logs.at(-1),/호출 안 함, 발송 의도 취소/,name);
    for(const l of g.logs)a.ok(!l.includes(TOKEN)&&!l.includes('888888'),l);}
  // 재읽기(getProperty) 시점에 정지가 켜지는 경우도 동일
  let armed=false;const g2=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:seeded()},onSet:(k,v)=>{if(isPend(k,v))armed=true;},onGet:(k,p)=>{if(armed&&k==='HAS_ALERT_STATE'){p.HAS_ALERT_STOP='1';armed=false;}}});
  a.equal(g2.tg.length,0);a.equal(g2.state.pending,null);
  // pending 저장 뒤 STOP 읽기 오류 → 호출 0·취소
  let after=false;const g3=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:seeded()},onSet:(k,v)=>{if(isPend(k,v))after=true;},getThrow:k=>after&&k==='HAS_ALERT_STOP'});
  a.equal(g3.tg.length,0);a.equal(g3.state.pending,null);a.match(g3.logs.at(-1),/설정 읽기 오류\(호출 안 함, 발송 의도 취소\)/);
  // 두 번째 건에서 변경 → 첫 건은 성공 기록, 두 번째는 호출 0·취소
  let cnt=0;const g4=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:seeded()},onSet:(k,v,p)=>{if(isPend(k,v)&&++cnt===2)p.HAS_ALERT_STOP='1';}});
  a.equal(g4.tg.length,1);a.equal(g4.state.notified['update|latest.json'].outcome,'ok');a.equal(g4.state.pending,null);a.equal(g4.state.notified['update|fear-us-latest.json'],undefined);});
test('가짜 GAS CR-ALERT-R3-1: 취소 저장 실패 → pending 유지·호출 0 → 다음 실행 수신 불명(재발송 0), 다른 건은 이어감',()=>{
  let fired=false;
  const g=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:seeded()},onSet:(k,v,p,n)=>{if(!fired&&k==='HAS_ALERT_STATE'&&JSON.parse(v).pending){fired=true;p.HAS_ALERT_STOP='1';}},saveFailAt:3});
  a.equal(g.tg.length,0,'호출 0');a.equal(g.state.pending.id,'update|latest.json','취소 저장 실패 = pending 유지');a.match(g.logs.at(-1),/취소 기록 실패 — 다음 실행 수신 불명 처리/);
  const props=Object.assign({},g.props);delete props.HAS_ALERT_STOP;
  const g2=gas({now:NOON+2*H,reviews:all(AT2),props});
  a.equal(g2.tg.length,2,'남은 2건만');a.ok(g2.tg.every(t=>!/국내 곡소리 검토가/.test(t)),'보수적 불명 = 재발송 없음');a.equal(g2.state.notified['update|latest.json'].outcome,'unknown');a.match(g2.logs.join('\n'),/결과 미기록 1건 = 수신 불명/);});

/* ---------- 지피 CR-ALERT-R4 ---------- */
test('CR-ALERT-R4-2: 같은 id·세대 3회 차단과 pending 공존 거부(안내·장애), 직접 begin 거부, 중간 세대 pending 거부, 새 세대 D는 허용',()=>{
  const f='latest.json',T1=Date.parse(AT1),T2=Date.parse(AT2),T3=Date.parse(AT3),T4=Date.parse(AT4);
  // 안내: A→C 3회 확정 실패 차단
  let s=run(EVE,E(),[ok(f,doc(AT1))]).state;
  for(let i=1;i<=3;i++){const r=run(EVE+i*M,s,[ok(f,doc(AT3))]);s=A.fail(A.begin(r.state,r.send[0],EVE+i*M),r.send[0],EVE+i*M);}
  a.equal(s.fails['update|'+f].n,3);
  const upd={id:'update|'+f,ref:T3};
  a.equal(A.checkState(Object.assign(A.emptyState(),JSON.parse(JSON.stringify(s)),{pending:{id:upd.id,at:EVE+4*M,ref:T3}}),EVE+4*M),false,'차단 + 같은 세대 pending = 손상');
  a.throws(()=>A.begin(s,upd,EVE+4*M),/bad-input/,'차단 건 직접 begin 거부');
  const forged=JSON.parse(JSON.stringify(s));forged.pending={id:upd.id,at:EVE+4*M,ref:T3};
  const ev=A.evaluate({now:EVE+5*M,state:forged,files:[ok(f,doc(AT3))]});a.equal(ev.ok,false,'위조 pending으로 차단 우회(불명 확정) 불가');a.equal(ev.send.length,0);
  // 1·2회 실패 뒤 정상 재시도는 허용
  let t=run(EVE,E(),[ok(f,doc(AT1))]).state;
  for(let i=1;i<=2;i++){const r=run(EVE+i*M,t,[ok(f,doc(AT3))]);t=A.fail(A.begin(r.state,r.send[0],EVE+i*M),r.send[0],EVE+i*M);}
  const rr=run(EVE+3*M,t,[ok(f,doc(AT3))]);a.equal(rr.send.length,1);const tb=A.begin(rr.state,rr.send[0],EVE+3*M);a.ok(A.checkState(tb,EVE+3*M),'2회 실패 뒤 재시도 허용');
  a.ok(A.checkState(A.cancel(tb,rr.send[0],EVE+3*M)));a.equal(A.commit(tb,rr.send[0],EVE+3*M,'unknown').notified[upd.id].outcome,'unknown');
  // 중간 세대: seen=C, sent=A, pending B 거부
  const mid={v:3,seen:{[f]:T3},sent:{[f]:T1},notified:{},fails:{},pending:{id:'update|'+f,at:EVE,ref:T2}};
  a.equal(A.checkState(mid,EVE+M),false,'중간 세대 pending = 손상');
  a.throws(()=>A.begin(Object.assign({},mid,{pending:null}),{id:'update|'+f,ref:T2},EVE+M),/bad-input/,'중간 세대 begin 거부');
  a.ok(A.checkState(Object.assign({},mid,{pending:{id:'update|'+f,at:EVE,ref:T3}}),EVE+M),'최신 세대 pending 허용');
  // 새 세대 D: C 차단이 남아 있어도 D 의도 허용 → 성공하면 차단 정리
  const rd=run(EVE+6*M,s,[ok(f,doc(AT4))]);a.equal(rd.send.length,1);a.equal(rd.send[0].ref,T4);
  const db=A.begin(rd.state,rd.send[0],EVE+6*M);a.ok(A.checkState(db,EVE+6*M),'D pending 허용(C 차단 공존)');a.equal(db.fails['update|'+f].ref,T3);
  const dc=A.commit(db,rd.send[0],EVE+6*M,'ok');a.equal(dc.fails['update|'+f],undefined);a.equal(dc.sent[f],T4);
  // 장애: 같은 ref 3회 차단 + 같은 장애 pending 거부
  const g='holdings-latest.json';let u=run(NOON,E(),[ok(g,doc(AT1))]).state;
  for(let i=1;i<=3;i++){const r=run(NOON+i*H,u,[{file:g,status:'invalid'}]);u=A.fail(A.begin(r.state,r.send[0],NOON+i*H),r.send[0],NOON+i*H);}
  const fid='feed|'+g+'|invalid';a.equal(u.fails[fid].n,3);
  a.throws(()=>A.begin(u,{id:fid,ref:T1},NOON+4*H),/bad-input/,'장애 차단 건 직접 begin 거부');
  const uf=JSON.parse(JSON.stringify(u));uf.pending={id:fid,at:NOON+4*H,ref:T1};a.equal(A.checkState(uf),false);
  a.equal(A.evaluate({now:NOON+5*H,state:uf,files:[{file:g,status:'invalid'}]}).ok,false,'feed 위조 pending도 중단');
  a.ok(A.checkState(A.begin(u,{id:'feed|'+g+'|missing',ref:T1},NOON+4*H)),'다른 장애는 허용');});
const R4seed=()=>seeded(),isPendRaw=v=>{try{return JSON.parse(v).pending!==null;}catch(e){return false;}};
test('가짜 GAS CR-ALERT-R4-1: 조회 중 상태 삭제·빈 문자열·손상·교체·읽기 오류 → 덮어쓰기 없음·호출 0',()=>{
  const other=(()=>{const g=gas({now:NOON-3*H,reviews:all('2026-11-30T07:50:00+09:00')});return g.props.HAS_ALERT_STATE;})();
  const muts={삭제:p=>{delete p.HAS_ALERT_STATE;},빈문자열:p=>{p.HAS_ALERT_STATE='';},손상:p=>{p.HAS_ALERT_STATE='{broken';},교체:p=>{p.HAS_ALERT_STATE=other;}};
  for(const [name,mu] of Object.entries(muts)){
    let sets=0;const g=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:R4seed()},onRead:(f,p)=>{if(f==='fear-us-latest.json')mu(p);},onSet:k=>{if(k==='HAS_ALERT_STATE')sets++;}});
    a.equal(g.tg.length,0,name+': 호출 0');a.equal(sets,0,name+': 쓰기 0');
    const want=name==='삭제'?undefined:name==='빈문자열'?'':name==='손상'?'{broken':other;a.equal(g.props.HAS_ALERT_STATE,want,name+': 바뀐 상태 보존');
    a.match(g.logs.at(-1),/조회 중 알림 상태가 바뀌거나 사라짐 — 덮어쓰지 않고/,name);}
  let n=0;const e=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:R4seed()},getThrow:k=>k==='HAS_ALERT_STATE'&&++n>=2});
  a.equal(e.tg.length,0,'읽기 오류 = 호출 0');a.match(e.logs.at(-1),/바뀌거나 사라짐/);});
test('가짜 GAS CR-ALERT-R4-1: pending 재읽기 뒤·호출 직전 변경 → 호출 0·취소로 덮지 않음, 발송 뒤 변경 → 결과 미기록·추가 호출 0, 정상 경로 유지',()=>{
  // 호출 직전(마지막 설정 확인 중) 상태 교체
  let armed=false,sets=0;const g=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:R4seed()},onSet:(k,v)=>{if(k==='HAS_ALERT_STATE')sets++;if(isPendRaw(v))armed=true;},onGet:(k,p)=>{if(armed&&k==='HAS_TG_CHAT'){p.HAS_ALERT_STATE='{"manual":1}';armed=false;}}});
  a.equal(g.tg.length,0,'호출 0');a.equal(g.props.HAS_ALERT_STATE,'{"manual":1}','바뀐 상태 보존');a.equal(sets,2,'기준 저장 + pending 저장뿐(취소·결과로 덮지 않음)');
  a.match(g.logs.at(-1),/외부 호출 직전 알림 상태가 바뀌거나 사라짐\(호출 안 함/);
  // pending 저장·재읽기 뒤 정지 + 상태 삭제 동시 → 호출 0, 취소 저장 안 함
  let arm2=false;const g2=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:R4seed()},onSet:(k,v)=>{if(isPendRaw(v))arm2=true;},onGet:(k,p)=>{if(arm2&&k==='HAS_ALERT_STOP'){p.HAS_ALERT_STOP='1';delete p.HAS_ALERT_STATE;arm2=false;}}});
  a.equal(g2.tg.length,0);a.equal(g2.props.HAS_ALERT_STATE,undefined,'취소 저장으로 다시 만들지 않음');a.match(g2.logs.at(-1),/알림 상태가 바뀌어 취소 기록 안 함/);
  // 첫 발송 뒤 상태 삭제·교체 → 결과 기록 안 함·추가 호출 0
  for(const mu of [p=>{delete p.HAS_ALERT_STATE;},p=>{p.HAS_ALERT_STATE='X';}]){
    const t=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:R4seed()},onTg:(n,p)=>{if(n===0)mu(p);}});
    a.equal(t.tg.length,1,'추가 호출 0');a.match(t.logs.at(-1),/발송 뒤 알림 상태가 바뀌거나 사라짐 — 결과 기록 안 함, 수신 불명/);
    a.ok(t.props.HAS_ALERT_STATE===undefined||t.props.HAS_ALERT_STATE==='X','바뀐 상태 보존');}
  // 두 번째 건 발송 뒤 결과 저장 시 읽기 오류 → 첫 건 기록 보존·세 번째 호출 0
  let tgn=-1;const t3=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:R4seed()},onTg:n=>{tgn=n;},getThrow:k=>k==='HAS_ALERT_STATE'&&tgn===1});
  a.equal(t3.tg.length,2);a.equal(t3.state.notified['update|latest.json'].outcome,'ok');a.ok(t3.state.pending,'2번째 pending 남음 → 다음 실행 불명');
  // 정상 경로: 3건 성공·상태 일관
  const okRun=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:R4seed()}});a.equal(okRun.tg.length,3);a.equal(okRun.state.pending,null);a.ok(A.checkState(okRun.state,NOON+H));
  for(const x of [g,g2,t3])for(const l of x.logs)a.ok(!l.includes(TOKEN),l);});

/* ---------- 지피 CR-ALERT-R5-1: 상태 충돌 뒤 영속 복구 필요 표시 ---------- */
const recOf=g=>g.props.HAS_ALERT_RECOVERY;
test('가짜 GAS CR-ALERT-R5-1: 첫 발송 뒤 정상 옛 상태 A로 교체 → 복구 표시, 다음 실행 같은 B 재조회에도 발송 0·A 그대로, 수동 해제 뒤에만 재개',()=>{
  const A0=R4seed();
  const g1=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:A0},onTg:(n,p)=>{if(n===0)p.HAS_ALERT_STATE=A0;}});
  a.equal(g1.tg.length,1,'첫 건만');a.equal(g1.props.HAS_ALERT_STATE,A0,'A 보존');a.match(recOf(g1),/^\d+ state-changed-after-send$/);
  a.match(g1.logs.at(-1),/결과 기록 안 함, 수신 불명.*복구 필요 표시 저장/);
  // 다음 예약 실행: 상태는 형식상 정상 A, 같은 B 파일 — 표시 때문에 발송 0·상태 쓰기 0·검토 조회 0
  let sets=0;const g2=gas({now:NOON+2*H,reviews:all(AT2),props:{HAS_ALERT_STATE:g1.props.HAS_ALERT_STATE,HAS_ALERT_RECOVERY:recOf(g1)},onSet:()=>{sets++;}});
  a.equal(g2.tg.length,0,'재발송 0');a.equal(sets,0);a.equal(g2.props.HAS_ALERT_STATE,A0);a.equal(g2.reads.length,0);a.equal(recOf(g2),recOf(g1),'표시 유지');
  a.match(g2.logs.at(-1),/복구 필요 표시 또는 설정 읽기 오류 — 중단/);
  // 빈 문자열 표시·표시 읽기 오류도 중지
  a.equal(gas({now:NOON+2*H,reviews:all(AT2),props:{HAS_ALERT_STATE:A0,HAS_ALERT_RECOVERY:''}}).tg.length,0);
  a.equal(gas({now:NOON+2*H,reviews:all(AT2),props:{HAS_ALERT_STATE:A0},getThrow:k=>k==='HAS_ALERT_RECOVERY'}).tg.length,0);
  // 잠금 대기 중 표시가 생겨도(잠금 뒤 확인) 중지
  a.equal(gas({now:NOON+2*H,reviews:all(AT2),props:{HAS_ALERT_STATE:A0},onLock:p=>{p.HAS_ALERT_RECOVERY='x';}}).tg.length,0);
  // 호출 직전 확인: pending 저장 뒤 표시가 생기면 호출 0·pending 취소
  let armed=false;const g3=gas({now:NOON+2*H,reviews:all(AT2),props:{HAS_ALERT_STATE:A0},onSet:(k,v,p)=>{if(k==='HAS_ALERT_STATE'&&isPendRaw(v))armed=true;},onGet:(k,p)=>{if(armed&&k==='HAS_ALERT_RECOVERY'){p.HAS_ALERT_RECOVERY='x';armed=false;}}});
  a.equal(g3.tg.length,0);a.equal(g3.state.pending,null,'pending 취소');a.match(g3.logs.at(-1),/복구 필요 표시\(수동 해제 전 중지\)\(호출 안 함, 발송 의도 취소\)/);
  // 수동 해제(표시 삭제) 뒤: 기존 A 기준으로 정상 진행(별도 승인 절차의 결과로만)
  const g4=gas({now:NOON+2*H,reviews:all(AT2),props:{HAS_ALERT_STATE:A0}});a.equal(g4.tg.length,3);a.equal(recOf(g4),undefined,'정상 실행은 표시를 만들지 않음');});
test('가짜 GAS CR-ALERT-R5-1: 조회 중·pending·호출 직전·취소·결과 저장 충돌 = 표시, 기존 표시·STOP·설정은 덮지 않음, 표시 저장 실패 = 이번 실행 중단·경고',()=>{
  const other=(()=>{const g=gas({now:NOON-3*H,reviews:all('2026-11-30T07:50:00+09:00')});return g.props.HAS_ALERT_STATE;})();
  const scan=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:R4seed()},onRead:(f,p)=>{if(f==='fear-us-latest.json')p.HAS_ALERT_STATE=other;}});
  a.equal(scan.tg.length,0);a.equal(scan.props.HAS_ALERT_STATE,other);a.match(recOf(scan),/ state-changed-scan$/);
  let n=0;const rd=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:R4seed()},getThrow:k=>k==='HAS_ALERT_STATE'&&++n===1});
  a.equal(rd.tg.length,0);a.match(recOf(rd),/ state-read-error$/);
  let armed=false;const pre=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:R4seed()},onSet:(k,v)=>{if(k==='HAS_ALERT_STATE'&&isPendRaw(v))armed=true;},onGet:(k,p)=>{if(armed&&k==='HAS_TG_CHAT'){p.HAS_ALERT_STATE='{"manual":1}';armed=false;}}});
  a.equal(pre.tg.length,0);a.match(recOf(pre),/ state-changed-precall$/);
  let arm2=false;const can=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:R4seed()},onSet:(k,v)=>{if(k==='HAS_ALERT_STATE'&&isPendRaw(v))arm2=true;},onGet:(k,p)=>{if(arm2&&k==='HAS_ALERT_STOP'){p.HAS_ALERT_STOP='mine';delete p.HAS_ALERT_STATE;arm2=false;}}});
  a.equal(can.tg.length,0);a.match(recOf(can),/ state-changed-cancel$/);a.equal(can.props.HAS_ALERT_STOP,'mine','사용자 STOP 그대로');
  // 2번째 건 결과 저장 시 상태 읽기 오류(pending 보전 확인 불가) → 표시
  let tgn=-1;const aft=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:R4seed()},onTg:n2=>{tgn=n2;},getThrow:k=>k==='HAS_ALERT_STATE'&&tgn===1});
  a.equal(aft.tg.length,2);a.match(recOf(aft),/ state-changed-after-send$/);
  // 이미 있는 표시는 덮지 않음, 토큰·채팅 ID 그대로
  const keep=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:R4seed()},onTg:(n2,p)=>{if(n2===0){p.HAS_ALERT_STATE='X';p.HAS_ALERT_RECOVERY='first';}}});
  a.equal(keep.tg.length,1);a.equal(recOf(keep),'first');a.match(keep.logs.at(-1),/복구 필요 표시 이미 있음/);a.equal(keep.props.HAS_TG_TOKEN,TOKEN);a.equal(keep.props.HAS_TG_CHAT,'1');
  // 표시 저장 실패: 이번 실행 발송 중단 + 명확한 경고(다음 실행 중지 보장 못 함)
  const fail=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:R4seed()},onTg:(n2,p)=>{if(n2===0)p.HAS_ALERT_STATE='X';},onSet:k=>{if(k==='HAS_ALERT_RECOVERY')throw new Error('quota');}});
  a.equal(fail.tg.length,1,'추가 발송 0');a.match(fail.logs.at(-1),/경고: 복구 필요 표시 저장 실패 — 다음 실행 중지 보장 못 함, 즉시 HAS_ALERT_STOP 수동 추가 필요/);
  for(const x of [scan,rd,pre,can,aft,keep,fail]){for(const l of x.logs)a.ok(!l.includes(TOKEN)&&!l.includes('HAS_TG_CHAT'),l);a.ok(!/TOKEN|chat/i.test(String(recOf(x))),'표시에 비밀값 없음');}});
test('가짜 GAS CR-ALERT-R5-1: 정상 경로 회귀 — 결과 저장 실패(pending 보전) = 표시 없이 다음 실행 수신 불명, 3회 차단·조용한 시간·불명 정상 반복은 표시 없음',()=>{
  // 결과 저장 실패이지만 pending 그대로 → 기존 R2-1 복구 경로(표시 없음)
  const s0=R4seed();const g1=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:s0},saveFailAt:3});
  a.equal(g1.tg.length,1);a.ok(g1.state.pending,'pending 보전');a.equal(recOf(g1),undefined,'표시 없음');a.match(g1.logs.at(-1),/결과 저장 실패\(다음 실행에 수신 불명으로 기록\)/);
  const g2=gas({now:NOON+2*H,reviews:all(AT2),props:{HAS_ALERT_STATE:g1.props.HAS_ALERT_STATE}});
  a.equal(g2.tg.length,2,'남은 2건만');a.equal(g2.state.notified['update|latest.json'].outcome,'unknown');a.equal(recOf(g2),undefined);
  // 불명 결과(5xx)·확정 실패 3회·조용한 시간: 표시 없음
  const u=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:R4seed()},tg:['500']});a.equal(u.tg.length,1);a.equal(recOf(u),undefined);
  let st=R4seed();for(let i=1;i<=4;i++){const r=gas({now:NOON+i*H,reviews:{'latest.json':'{broken','fear-us-latest.json':doc(AT1),'holdings-latest.json':doc(AT1)},props:{HAS_ALERT_STATE:st},tg:['403','403','403','403']});st=r.props.HAS_ALERT_STATE;a.equal(recOf(r),undefined);if(i===4)a.equal(r.tg.length,0,'3회 뒤 차단');}
  const q=gas({now:NOON+12*H,reviews:all(AT2),props:{HAS_ALERT_STATE:R4seed()}});a.equal(recOf(q),undefined);
  // 정상 반복 2회
  const r1=gas({now:NOON+H,reviews:all(AT2),props:{HAS_ALERT_STATE:R4seed()}}),r2=gas({now:NOON+2*H,reviews:all(AT2),props:{HAS_ALERT_STATE:r1.props.HAS_ALERT_STATE}});
  a.equal(r1.tg.length,3);a.equal(r2.tg.length,0,'재발송 없음');a.equal(recOf(r1),undefined);a.equal(recOf(r2),undefined);});
