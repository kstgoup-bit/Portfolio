'use strict';
const test=require('node:test'),a=require('node:assert/strict'),R=require('../has/review-cards.js'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const P=require('../tools/review-publish-check.cjs'),RD=path.join(__dirname,'../reviews');
// 2026-12-03 지피 CR-FEAR-DAILY-1: 변형 검증은 실제 latest 카드 수(매일 바뀜)에 기대지 않고 3장 이상 독립 합성 자료로.
const NOTICE='AI 검토 의견이며 투자 자문이 아닙니다. 최종 결정은 순태씨가 합니다.';
const card=(t,o)=>Object.assign({ticker:t,market:'KR',name:'회사'+t,verdict:'wait',headline:'요지 '+t,reasons:['근거'],risks:['반론'],sources:[{title:'공시',url:'https://dart.fss.or.kr/x'}]},o||{});
const buy=(t,r,o)=>card(t,Object.assign({verdict:'buy-review',rank:r,watch:['확인1','확인2']},o||{}));
const fdoc=(cards,o)=>Object.assign({v:1,kind:'fear',reviewedAt:'2026-12-04T07:46:00+09:00',reviewer:'클로',notice:NOTICE,cards},o||{});
test('review cards: published latest.json validates; bad cards and non-https links are dropped',()=>{
  const doc=JSON.parse(fs.readFileSync(path.join(RD,'latest.json'),'utf8'));const v=R.validate(doc);
  a.ok(v);a.equal(v.cards.length,doc.cards.length);a.match(v.notice,/투자 자문이 아닙니다/);
  const fx=fdoc([buy('000001',1),card('000002'),card('000003'),card('000004')]);a.equal(R.validate(fx).cards.length,4);
  const bad=JSON.parse(JSON.stringify(fx));bad.cards[0].verdict='strong-buy';bad.cards[1].sources=[{title:'x',url:'http://x.invalid'}];bad.cards[2].headline='';
  a.equal(R.validate(bad).cards.length,1);
  a.equal(R.validate({v:2}),null);a.equal(R.validate(Object.assign({},doc,{notice:''})),null);
});
test('review cards: holdings-latest.json validates with all verdict kinds known',()=>{
  const doc=JSON.parse(fs.readFileSync(path.join(RD,'holdings-latest.json'),'utf8'));const v=R.validate(doc);
  a.ok(v);a.equal(v.cards.length,doc.cards.length);a.ok(v.cards.some(c=>c.verdict==='trim-review'));a.match(v.notice,/투자 자문이 아닙니다/);
  a.deepEqual(P.checkDoc(fs.readFileSync(path.join(RD,'holdings-latest.json'),'utf8'),'holdings'),[]);
});
test('review cards: 국내 곡소리 latest — 매수 검토는 0건도 허용, 있으면 rank 1..n 연속·watch 2개 이상, 전부 KR·중복 없음',()=>{
  a.deepEqual(P.checkDoc(fs.readFileSync(path.join(RD,'latest.json'),'utf8'),'fear'),[]);
});
test('review cards: US fear review (fear-us-latest.json) validates, all US, ranked buys have watch criteria, listed in index',()=>{
  const doc=JSON.parse(fs.readFileSync(path.join(RD,'fear-us-latest.json'),'utf8'));const v=R.validate(doc);
  a.ok(v);a.equal(v.cards.length,doc.cards.length);a.match(v.notice,/투자 자문이 아닙니다/);
  a.deepEqual(P.checkDoc(fs.readFileSync(path.join(RD,'fear-us-latest.json'),'utf8'),'fear-us'),[]);
  const ix=JSON.parse(fs.readFileSync(path.join(RD,'index.json'),'utf8'));a.ok(ix.files.includes('fear-us-20261125.json'));
});
test('CR-FEAR-DAILY-1 합성: 0매수·1장·2장 정상, 순위 공백·중복·watch 부족·시장 불일치·종목 중복·0장·검증 탈락은 거부',()=>{
  const ok=(cards,k)=>a.deepEqual(P.checkDoc(JSON.stringify(fdoc(cards)),k||'fear'),[]);
  const no=(cards,re,k)=>{const e=P.checkDoc(JSON.stringify(fdoc(cards)),k||'fear');a.ok(e.some(x=>re.test(x)),JSON.stringify(e));};
  ok([card('000001'),card('000002'),card('000003')]);                        // 국내 매수 검토 0건
  ok([card('AAA',{market:'US'}),card('BBB',{market:'US'})],'fear-us');        // 미국 매수 검토 0건·2장
  ok([buy('000001',1)]);ok([buy('000001',2),buy('000002',1)]);                 // 1장, 순서 섞인 1..2
  ok([buy('AAA',1,{market:'US'})],'fear-us');
  no([buy('000001',1),buy('000002',3)],/순위/);no([buy('000001',1),buy('000002',1)],/순위/);no([buy('000001',2)],/순위/);
  no([buy('AAA',1,{market:'US',watch:['하나']})],/watch/,'fear-us');           // 미국도 국내와 같은 watch 2개
  no([buy('000001',1,{rank:undefined})],/순위/);no([card('000001',{rank:1})],/rank/);
  no([card('AAA',{market:'US'})],/시장/);no([card('000001')],/시장/,'fear-us');
  no([card('000001'),card('000001')],/중복/);
  no([],/0장/);                                                                // 빈 목록은 자료 실패와 구분 불가 → 발행 보류
  no([card('000001'),card('000002',{sources:[{title:'x',url:'http://x.invalid'}]})],/빠진 카드/);
  no(Array.from({length:11},(_,i)=>card(String(100000+i))),/> 10/);
  a.ok(P.checkDoc(JSON.stringify(fdoc([card('000001')],{kind:'holdings'})),'fear').some(x=>/kind/.test(x)));
});
// sameAsDated: latest 파일 = 가장 최신의 유효한 날짜 사본(2026-12-03 지피 CR-FEAR-DAILY-2로 '아무 과거 사본과 같음'에서 강화).
// 07:45 아침 반영은 main 시험에 이 이름이 있을 때만 곡소리 매일 갱신을 켠다.
function sameAsDated(kind){return P.checkLatest(P.readDir(RD),kind);}
test('review cards: 곡소리·보유 latest 파일은 각각 최신 유효 날짜 사본과 같고, index는 형식·중복·존재 확인',()=>{
  for(const k of ['fear','fear-us','holdings']){const r=sameAsDated(k);a.ok(r.ok,k+': '+r.errors.join(' / '));}
  a.deepEqual(P.checkIndex(P.readDir(RD)),[]);
});
const H=(day,hm,extra)=>JSON.stringify({v:1,kind:'holdings',reviewedAt:day+'T'+hm+':00+09:00',reviewer:'클로',notice:NOTICE,cards:[card('005930',Object.assign({verdict:'hold-long'},extra||{}))]});
const M=o=>new Map(Object.entries(o));
test('CR-FEAR-DAILY-2 합성: 새 날짜 사본 정상, 과거 복귀·파일명 날짜 불일치·최신 사본 없음·순서 불일치·동률 충돌은 실패(벽시계 미사용)',()=>{
  const d1=H('2026-12-02','07:46'),d2=H('2026-12-03','07:46'),d3=H('2026-12-03','09:10',{headline:'오후 갱신'});
  const r=(files)=>P.checkLatest(M(files),'holdings');
  a.ok(r({'holdings-20261202.json':d1,'holdings-20261203.json':d2,'holdings-latest.json':d2}).ok);
  a.equal(r({'holdings-20261202.json':d1,'holdings-20261203.json':d2,'holdings-latest.json':d2}).newest,'holdings-20261203.json');
  a.ok(r({'holdings-20261203.json':d2,'holdings-20261203-0910.json':d3,'holdings-latest.json':d3}).ok);            // 같은 날 -HHMM 뒤 사본
  const bad=(files,re)=>{const x=r(files);a.equal(x.ok,false);a.ok(x.errors.some(e=>re.test(e)),x.errors.join(' / '));};
  bad({'holdings-20261202.json':d1,'holdings-20261203.json':d2,'holdings-latest.json':d1},/과거 복귀/);               // 후퇴
  bad({'holdings-20261204.json':d2,'holdings-latest.json':d2},/파일명 날짜/);                                         // 이름 날짜 ≠ reviewedAt
  bad({'holdings-20261203-0700.json':d3,'holdings-latest.json':d3},/파일명 시각/);
  bad({'holdings-latest.json':d2},/날짜 사본 없음/);
  bad({'holdings-20261203.json':d2},/latest.json 없음/);
  bad({'holdings-20261203.json':d3,'holdings-20261203-0746.json':d2,'holdings-latest.json':d2},/순서 불일치/);
  bad({'holdings-20261203.json':d2,'holdings-20261203-0746.json':H('2026-12-03','07:46',{headline:'다른 내용'}),'holdings-latest.json':d2},/동률/);
  bad({'holdings-20261203.json':'{','holdings-latest.json':d2},/JSON/);
});
test('CR-FEAR-DAILY-2 합성: 이전 main 대비 과거 날짜 파일 원문·index 순서 보존, 새 파일만 index 추가',()=>{
  const ix=f=>JSON.stringify({v:1,files:f}),d1=H('2026-12-02','07:46'),d2=H('2026-12-03','07:46');
  const base=M({'holdings-20261202.json':d1,'holdings-latest.json':d1,'index.json':ix(['holdings-20261202.json'])});
  a.deepEqual(P.checkPreserved(base,M({'holdings-20261202.json':d1,'holdings-20261203.json':d2,'holdings-latest.json':d2,'index.json':ix(['holdings-20261202.json'])}),{indexChange:false}),[]);
  a.deepEqual(P.checkPreserved(base,M({'holdings-20261202.json':d1,'holdings-20261203.json':d2,'holdings-latest.json':d2,'index.json':ix(['holdings-20261202.json','holdings-20261203.json'])})),[]);
  const no=(head,re,o)=>{const e=P.checkPreserved(base,M(head),o);a.ok(e.some(x=>re.test(x)),JSON.stringify(e));};
  no({'holdings-20261202.json':d2,'holdings-latest.json':d2,'index.json':ix(['holdings-20261202.json'])},/수정/);
  no({'holdings-20261203.json':d2,'holdings-latest.json':d2,'index.json':ix(['holdings-20261202.json'])},/삭제/);
  no({'holdings-20261202.json':d1,'holdings-20261203.json':d2,'index.json':ix(['holdings-20261202.json','holdings-20261203.json'])},/판단 변경 없는 날/,{indexChange:false});
  no({'holdings-20261202.json':d1,'holdings-20261203.json':d2,'index.json':ix(['holdings-20261203.json','holdings-20261202.json'])},/순서/);
  no({'holdings-20261202.json':d1,'index.json':ix([])},/순서/);
  const b2=M({'holdings-20261202.json':d1,'holdings-20261203.json':d2,'index.json':ix(['holdings-20261202.json'])});
  a.ok(P.checkPreserved(b2,M({'holdings-20261202.json':d1,'holdings-20261203.json':d2,'index.json':ix(['holdings-20261202.json','holdings-20261203.json'])})).some(x=>/소급/.test(x)));
  for(const f of [['holdings-20261202.json','holdings-20261202.json'],['latest.json'],['holdings-2026120.json'],['holdings-20261209.json']]){
    const e=P.checkIndex(M({'holdings-20261202.json':d1,'latest.json':d1,'index.json':ix(f)}));a.ok(e.length,JSON.stringify(f));}
});
test('CR-FEAR-DAILY-2: CLI가 git 이전 커밋과 작업 폴더를 비교(임시 저장소, 네트워크 없음)',t=>{
  const {execFileSync}=require('node:child_process');try{execFileSync('git',['--version'],{stdio:'ignore'});}catch(e){t.skip('git 없음');return;}
  const d=fs.mkdtempSync(path.join(os.tmpdir(),'rpc-')),g=(...x)=>execFileSync('git',x,{cwd:d,encoding:'utf8'}).trim(),w=(f,b)=>{fs.mkdirSync(path.join(d,'reviews'),{recursive:true});fs.writeFileSync(path.join(d,'reviews',f),b);};
  g('init','-q');g('config','user.email','t@example.invalid');g('config','user.name','t');
  const d1=H('2026-12-02','07:46'),d2=H('2026-12-03','07:46'),ix=f=>JSON.stringify({v:1,files:f});
  const fe=JSON.stringify(fdoc([buy('000001',1),card('000002')],{reviewedAt:'2026-12-02T07:46:00+09:00'})),fu=JSON.stringify(fdoc([card('AAA',{market:'US'})],{reviewedAt:'2026-12-02T07:46:00+09:00'}));
  for(const [f,b] of [['holdings-20261202.json',d1],['holdings-latest.json',d1],['fear-20261202.json',fe],['latest.json',fe],['fear-us-20261202.json',fu],['fear-us-latest.json',fu],['index.json',ix(['holdings-20261202.json'])]])w(f,b);
  g('add','-A');g('commit','-qm','base');const sha=g('rev-parse','HEAD');
  fs.mkdirSync(path.join(d,'tools'));fs.mkdirSync(path.join(d,'has'));fs.copyFileSync(path.join(__dirname,'../tools/review-publish-check.cjs'),path.join(d,'tools/review-publish-check.cjs'));fs.copyFileSync(path.join(__dirname,'../has/review-cards.js'),path.join(d,'has/review-cards.js'));fs.copyFileSync(path.join(__dirname,'../tools/consensus-evidence.cjs'),path.join(d,'tools/consensus-evidence.cjs'));
  const run=(...x)=>{try{return {code:0,out:execFileSync(process.execPath,[path.join(d,'tools/review-publish-check.cjs'),'--base',sha,...x],{cwd:d,encoding:'utf8'})};}catch(e){return {code:e.status,out:String(e.stdout)};}};
  w('holdings-20261203.json',d2);w('holdings-latest.json',d2);
  a.equal(run('--no-index-change').code,4);                                               // R2-1: 대상일·대상 없으면 진단 전용(성공 아님)
  a.equal(run('--no-index-change','--date','20261203','--targets','holdings').code,0);     // 보유만 오늘 발행
  const nu=run('--no-index-change','--date','20261203','--targets','holdings,fear');a.equal(nu.code,1);a.equal(JSON.parse(nu.out).targets.fear.status,'NOT_UPDATED');
  a.equal(run('--date','20261203').code,2);a.equal(run('--date','2026-12-03','--targets','holdings').code,2);
  for(const bad of ['20260229','20260230','20261399','20261301','20260001','20261200','202612031','2026123'])a.equal(run('--no-index-change','--date',bad,'--targets','holdings').code,2,bad); // R3-1: 달력에 없는 대상일은 사용법 오류
  w('holdings-latest.json',d1);const r=run('--no-index-change');a.equal(r.code,1);a.match(r.out,/과거 복귀/);a.equal(JSON.parse(r.out).kinds.fear.ok,true); // 곡소리만 따로 판정 가능
  w('holdings-latest.json',d2);w('holdings-20261202.json',d2);a.match(run().out,/과거 날짜 파일 수정/);
  fs.rmSync(d,{recursive:true,force:true});
});

test('CR-FEAR-DAILY-R2-1 합성: 발행 직전 판정 — 대상일·대상 종류 결속, 새 파일 전부 검사, index 새 항목 제한, consensus 거부, 공통 차단',()=>{
  const ix=f=>JSON.stringify({v:1,files:f}),h=(day,hm,x)=>H(day,hm,x);
  const F=(day,hm,cards,o)=>JSON.stringify(fdoc(cards,Object.assign({reviewedAt:day+'T'+hm+':00+09:00'},o||{})));
  const U=(day,hm,cards)=>F(day,hm,cards||[card('AAA',{market:'US'})]);
  const f2=F('2026-12-02','07:46',[buy('000001',1),card('000002')]),u2=U('2026-12-02','07:46'),h2=h('2026-12-02','07:46');
  const baseO={'fear-20261202.json':f2,'latest.json':f2,'fear-us-20261202.json':u2,'fear-us-latest.json':u2,'holdings-20261202.json':h2,'holdings-latest.json':h2,'index.json':ix(['fear-20261202.json'])};
  const base=M(baseO),pub=(head,targets,o)=>P.checkPublish(base,M(Object.assign({},baseO,head)),Object.assign({date:'20261203',targets},o||{}));
  const okp=(x,st)=>{a.equal(x.ok,true,JSON.stringify(x,null,1));a.equal(x.status,st);};
  const nok=(x,re)=>{a.equal(x.ok,false);a.match(JSON.stringify(x),re);};
  // 정상: 대상일 유효한 0매수 갱신 + index 무변경
  const f3=F('2026-12-03','07:46',[card('000002'),card('000005')]);
  okp(pub({'fear-20261203.json':f3,'latest.json':f3},['fear'],{indexChange:false}),'PUBLISHED');
  // 정상: 세 종류 모두 + 새 파일만 index 추가
  const u3=U('2026-12-03','07:46'),h3=h('2026-12-03','07:46');
  okp(pub({'fear-20261203.json':f3,'latest.json':f3,'fear-us-20261203.json':u3,'fear-us-latest.json':u3,'holdings-20261203.json':h3,'holdings-latest.json':h3,'index.json':ix(['fear-20261202.json','fear-20261203.json'])},['fear','fear-us','holdings']),'PUBLISHED');
  // 정상: 곡소리 실패를 빼고 보유만 최종 후보로 재검사
  okp(pub({'holdings-20261203.json':h3,'holdings-latest.json':h3},['holdings'],{indexChange:false}),'PUBLISHED');
  // 정상: 같은 날 이미 발행된 기준에서 정상 후속 시각
  const b3=M(Object.assign({},baseO,{'holdings-20261203.json':h3,'holdings-latest.json':h3}));const h4=h('2026-12-03','09:10');
  const fol=P.checkPublish(b3,M(Object.assign({},baseO,{'holdings-20261203.json':h3,'holdings-20261203-0910.json':h4,'holdings-latest.json':h4})),{date:'20261203',targets:['holdings']});okp(fol,'PUBLISHED');
  // 같은 날 재실행(변경 없음) = ALREADY_PUBLISHED(새 발행 아님), base=head 당일 미갱신 = NOT_UPDATED 실패
  const same=P.checkPublish(b3,b3,{date:'20261203',targets:['holdings'],indexChange:false});okp(same,'ALREADY_PUBLISHED');a.equal(same.targets.holdings.status,'ALREADY_PUBLISHED');
  const nu=P.checkPublish(base,base,{date:'20261203',targets:['holdings'],indexChange:false});nok(nu,/미갱신/);a.equal(nu.targets.holdings.status,'NOT_UPDATED');
  a.equal(P.runAll(base,base,{indexChange:false}).ok,true); // 진단 runAll 통과는 성공 근거가 아님(위 NOT_UPDATED와 대비)
  // 음성: 최신보다 오래된 신규 파일(소급 사본) — 정상 오늘자와 함께여도 차단
  const old=h('2026-12-01','07:46');
  const ro=pub({'holdings-20261201.json':old,'holdings-20261203.json':h3,'holdings-latest.json':h3},['holdings']);nok(ro,/소급/);
  a.ok(ro.newFiles['holdings-20261201.json'].some(e=>/대상일/.test(e))&&ro.newFiles['holdings-20261201.json'].some(e=>/소급/.test(e)));a.deepEqual(ro.newFiles['holdings-20261203.json'],[]);
  // 음성: 잘못된 kind/카드의 신규 비최신 파일 + index 추가
  const badKind=JSON.stringify(Object.assign(JSON.parse(h('2026-12-03','07:40')),{kind:'fear'})),badCard=F('2026-12-03','07:40',[card('000002',{market:'US'})]);
  nok(pub({'holdings-20261203-0740.json':badKind,'holdings-20261203.json':h3,'holdings-latest.json':h3,'index.json':ix(['fear-20261202.json','holdings-20261203-0740.json'])},['holdings']),/kind/);
  const r2=pub({'fear-20261203-0740.json':badCard,'fear-20261203.json':f3,'latest.json':f3,'index.json':ix(['fear-20261202.json','fear-20261203-0740.json'])},['fear']);nok(r2,/시장/);a.ok(r2.errors.some(e=>/검증한 새 날짜 파일이 아님/.test(e)));
  // 음성: 신규 consensus 필드(카드·문서)
  const cons=F('2026-12-03','07:46',[card('000002',{consensus:{review:'GPT-REVIEW-x.md',verdict:'wait'}})]);
  a.equal(R.validate(JSON.parse(cons)).cards.length,1);
  nok(pub({'fear-20261203.json':cons,'latest.json':cons},['fear']),/consensus/);
  const consDoc=JSON.stringify(Object.assign(JSON.parse(f3),{consensus:{}}));nok(pub({'fear-20261203.json':consDoc,'latest.json':consDoc},['fear']),/consensus/);
  // 음성: 공통 보존 실패는 대상 종류가 PUBLISHED여도 전체 차단
  const pres=pub({'holdings-20261202.json':h('2026-12-02','07:46',{headline:'고침'}),'holdings-20261203.json':h3,'holdings-latest.json':h3},['holdings']);
  a.equal(pres.targets.holdings.status,'PUBLISHED');nok(pres,/과거 날짜 파일 수정/);a.equal(pres.status,'BLOCKED');
  nok(pub({'holdings-20261203.json':h3,'holdings-latest.json':h3,'index.json':ix(['fear-20261202.json','holdings-20261203.json'])},['holdings'],{indexChange:false}),/index/);
  // 음성: 대상 아닌 종류의 변경(곡소리 실패분을 빼지 않고 보유만 대상으로 판정)
  const rr=pub({'fear-20261203.json':f3,'latest.json':f3,'holdings-20261203.json':h3,'holdings-latest.json':h3},['holdings']);nok(rr,/대상이 아님|대상이 아닌/);a.equal(rr.targets.fear.status,'BLOCKED');
  // 음성: 대상일·대상 형식
  nok(P.checkPublish(base,base,{targets:['holdings']}),/대상일/);
  // R3-1: 달력에 없는 대상일 — 정상 발행 내용이라도 PUBLISHED·ALREADY_PUBLISHED 금지
  for(const bad of ['20260229','20260230','20261399','20261301','20260001','20261200','202612031','2026123',20261203,null]){const r=pub({'holdings-20261203.json':h3,'holdings-latest.json':h3},['holdings'],{date:bad});nok(r,/달력에 없는 날짜/);a.equal(r.status,'BLOCKED',String(bad));a.deepEqual(r.targets,{});}nok(P.checkPublish(base,base,{date:'20261203',targets:['x']}),/대상 종류/);nok(P.checkPublish(base,base,{date:'20261203',targets:[]}),/대상 종류/);
  // 음성: 미래 날짜 새 파일
  const h5=h('2026-12-04','07:46'),rf=pub({'holdings-20261204.json':h5,'holdings-latest.json':h5},['holdings']);nok(rf,/대상일/);a.ok(rf.newFiles['holdings-20261204.json'].some(e=>/대상일/.test(e)));
  // 대상 아닌 종류의 새 파일은 새 파일 검사에서도 차단
  const rn=pub({'fear-us-20261203.json':u3,'fear-us-latest.json':u3,'holdings-20261203.json':h3,'holdings-latest.json':h3},['holdings']);nok(rn,/대상이 아닌 종류/);a.ok(rn.newFiles['fear-us-20261203.json'].some(e=>/대상이 아닌 종류/.test(e)));
});

test('CR-FEAR-DAILY-R3-1: 대상일 실제 달력 검사(윤년 포함)',()=>{
  const P=require('../tools/review-publish-check.cjs');
  for(const ok of ['20240229','20000229','20261203','20261231','20260131','20260228','20260430'])a.equal(P.isValidYmd(ok),true,ok);
  for(const no of ['20260229','21000229','19000229','20260230','20260431','20261399','20261301','20260001','20261200','20261232','202612031','2026123','2026-12-03','',null,undefined,20261203,'2026120a','00001203'])a.equal(P.isValidYmd(no),false,String(no));
});
