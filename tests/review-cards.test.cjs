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
  fs.mkdirSync(path.join(d,'tools'));fs.mkdirSync(path.join(d,'has'));fs.copyFileSync(path.join(__dirname,'../tools/review-publish-check.cjs'),path.join(d,'tools/review-publish-check.cjs'));fs.copyFileSync(path.join(__dirname,'../has/review-cards.js'),path.join(d,'has/review-cards.js'));
  const run=(...x)=>{try{return {code:0,out:execFileSync(process.execPath,[path.join(d,'tools/review-publish-check.cjs'),'--base',sha,...x],{cwd:d,encoding:'utf8'})};}catch(e){return {code:e.status,out:String(e.stdout)};}};
  w('holdings-20261203.json',d2);w('holdings-latest.json',d2);
  a.equal(run('--no-index-change').code,0);
  w('holdings-latest.json',d1);const r=run('--no-index-change');a.equal(r.code,1);a.match(r.out,/과거 복귀/);a.equal(JSON.parse(r.out).kinds.fear.ok,true); // 곡소리만 따로 판정 가능
  w('holdings-latest.json',d2);w('holdings-20261202.json',d2);a.match(run().out,/과거 날짜 파일 수정/);
  fs.rmSync(d,{recursive:true,force:true});
});
