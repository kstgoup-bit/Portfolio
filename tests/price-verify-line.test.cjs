'use strict';
// 2026-12-04 지피 GPT-REVIEW-price-verify-20261204-2217 3항: 시세 대조 결과 '표시 전용' 한 줄 — 합성 시험(외부 접속 없음, 앱 미연결).
// 2026-12-05 지피 CR-PV-LINE-1: 검증 완료 경로 잠금, '같음' 중립 표시는 요청 종목에 결속된 실제 원결과일 때만.
const test=require('node:test'),a=require('node:assert/strict'),fs=require('fs'),path=require('path');
const P=require('../has/price-verify-us.js'),L=require('../has/price-verify-line.js');
const NOW=Date.parse('2026-11-26T01:00:00Z'),AT=NOW-60000,C={ticker:'AAA',now:NOW,at:AT};
function days(from,to){const o=[];for(let t=Date.parse(from+'T00:00:00Z');t<=Date.parse(to+'T00:00:00Z');t+=86400000){const d=new Date(t).toISOString().slice(0,10),w=new Date(t).getUTCDay();if(w&&w<6)o.push(d);}return o;}
const ALL=days('2026-10-20','2026-11-25');
const src=(s,f,last)=>({source:s,symbol:'AAA',currency:'USD',bars:(last?ALL.filter(d=>d<=last):ALL).map((d,i)=>({d,c:f?f(i,d):100+i}))});
const Y=(f,l)=>src('yahoo-chart-v8',f,l),K=(f,l)=>src('kis-overseas-daily',f,l);
const cmp=(y,k)=>P.compare(y,k,{ticker:'AAA',now:NOW});
const BAD=/매수|매도|추격|사세요|파세요|검증됨|검증 완료됨|교차 확인됨/;
const ok=o=>{a.ok(Object.isFrozen(o));for(const k of ['kind','tone','text','detail','note'])a.equal(typeof o[k],'string',k);a.ok(o.text.startsWith('시세'),o.text);a.ok(!BAD.test(o.text+o.detail),o.text+o.detail);a.ok(o.text.length<=60,o.text.length+' '+o.text);a.equal(o.tone,'neutral');return o;};
const R=()=>cmp(Y(),K()),T=r=>P.toTrust(r);
test('조회 전·24시간 지남(null)은 판단에 쓰지 않는다고 표시',()=>{const o=ok(L.line(null,null,false,C));a.equal(o.kind,'none');a.match(o.text,/판단에 쓰지 않음/);});
test('실제 compare 일치 + 결속 ctx → 숫자 같음이어도 검증 완료 아님·회색·기준일 표시(CR-PV-1)',()=>{const r=R();a.equal(r.status,'match');
 const o=ok(L.line(T(r),r,P.adjustmentApproved(),C));a.equal(o.kind,'match-unapproved');a.match(o.text,/두 출처 종가 같음 \(미국 2026-11-25 종가\) · 검증 완료 아님/);a.match(o.detail,/조정 기준/);});
test('CR-PV-LINE-1: 같음 표시 근거가 하나라도 빠지거나 어긋나면 미검증(no-evidence)',()=>{const r=R(),t=T(r),L0=r.latest,w=(p)=>Object.assign({},r,p),wl=(p)=>w({latest:Object.assign({},L0,p)});
 const bad={
  'ctx 없음':[t,r,undefined],'ctx 종목 다름':[t,r,{ticker:'BBB',now:NOW,at:AT}],'ctx 종목 형식 불량':[t,r,{ticker:'aaa',now:NOW,at:AT}],'원결과 없음':[t,null,C],'원결과 다른 종목':[t,w({ticker:'BBB'}),C],
  '수신시각 없음':[t,r,{ticker:'AAA',now:NOW}],'수신시각 미래':[t,r,{ticker:'AAA',now:NOW,at:NOW+1}],'수신 24시간 넘음':[t,r,{ticker:'AAA',now:NOW,at:NOW-24*3600000-1}],'now 무한':[t,r,{ticker:'AAA',now:Infinity,at:AT}],
  '0/0':[t,wl({yahoo:0,kis:0}),C],'-1/-1':[t,wl({yahoo:-1,kis:-1}),C],'Infinity':[t,wl({yahoo:Infinity,kis:Infinity}),C],'NaN':[t,wl({yahoo:NaN,kis:NaN}),C],'문자 값':[t,wl({yahoo:'125',kis:'125'}),C],
  '같은 날짜 값 다름':[t,wl({kis:L0.kis+0.01}),C],'원결과 상태 partial':[t,w({status:'partial'}),C],'원결과 ok 아님':[t,w({ok:'true'}),C],'stale 표시':[t,w({stale:'source-lag'}),C],'stale 칸 없음':[t,w({stale:undefined}),C],
  'KIS 최신일 다름':[t,w({kisLatest:'2026-11-24'}),C],'Yahoo 최신일 다름':[t,w({yahooLatest:'2026-11-24'}),C],'원결과 기준일 다름':[t,wl({d:'2026-11-24'}),C],
  '기준일 주말':[Object.assign({},t,{marketDate:'2026-11-22'}),w({latest:Object.assign({},L0,{d:'2026-11-22'}),kisLatest:'2026-11-22',yahooLatest:'2026-11-22'}),C],'기준일 미래':[Object.assign({},t,{marketDate:'2026-11-27'}),w({latest:Object.assign({},L0,{d:'2026-11-27'}),kisLatest:'2026-11-27',yahooLatest:'2026-11-27'}),C],
  '기준일 오래됨':[t,r,{ticker:'AAA',now:Date.parse('2026-12-03T01:00:00Z'),at:Date.parse('2026-12-03T00:00:00Z')}],'달력에 없는 날':[Object.assign({},t,{marketDate:'2026-02-30'}),r,C]};
 for(const [k,[tt,rr,cc]] of Object.entries(bad)){const o=ok(L.line(tt,rr,true,cc));a.equal(o.kind,'no-evidence',k);a.doesNotMatch(o.text,/같음/,k);a.doesNotMatch(o.text,/\d{4}-\d{2}-\d{2}/,k+' 날짜 미표시');}});
test('CR-PV-LINE-1: 검증 완료(초록) 경로 잠금 — 승인값·원결과·자유 객체 무엇으로도 verified 없음',()=>{const r=R(),f={verification:'independent-verified',status:'ok',marketDate:'2026-11-25'};a.equal(L.VERIFIED_LOCKED,true);
 for(const [t,rr,ap,cc] of [[f,r,true,C],[f,r,false,C],[f,null,true,C],[f,r,'true',C],[Object.assign({},f,{numericMatch:true}),r,true,C],[f,r,true,undefined]]){const o=ok(L.line(t,rr,ap,cc));a.equal(o.kind,'demoted');a.match(o.text,/미검증으로 봄/);}
 a.deepEqual(Object.keys(L.TONE),['neutral'],'초록 색 자체가 없다');});
test('최근 종가 불일치: 근소(0.4%)·큰 차이 모두 보류, 진단은 설명으로만',()=>{for(const [m,re] of [[1.004,/0\.5% 이내/],[1.02,/0\.5% 넘는/]]){const r=cmp(Y(),K((i)=>(100+i)*(i===ALL.length-1?m:1)));a.equal(r.status,'mismatch');const o=ok(L.line(T(r),r,false,C));a.equal(o.kind,'mismatch');a.match(o.text,/보류/);a.match(o.detail,re);}});
test('출처 지연(source-lag)·과거 일부 불일치·조회 실패',()=>{const r=cmp(Y(null,'2026-11-24'),K());const o=ok(L.line(T(r),r,false,C));a.equal(r.status,'stale');a.equal(o.kind,'stale');a.match(o.detail,/최근 거래일이 서로 다름/);
 const p=cmp(Y(),K((i)=>(100+i)+(i===ALL.length-3?0.01:0)));a.equal(p.status,'partial');a.equal(ok(L.line(T(p),p,false,C)).kind,'partial');
 a.equal(ok(L.line({verification:'unverified',status:'unknown',marketDate:null},{ok:false,reason:'missing-yahoo'},false,C)).kind,'failed');});
test('보류 문구도 기준일은 평일·미래 아님·ctx 있을 때만 적는다',()=>{const r=cmp(Y(null,'2026-11-24'),K()),t=T(r);a.match(ok(L.line(t,r,false,C)).text,/\(미국 2026-11-24 종가\)/);
 a.doesNotMatch(ok(L.line(t,r,false)).text,/\d{4}-/);a.doesNotMatch(ok(L.line(Object.assign({},t,{marketDate:'2026-11-29'}),r,false,C)).text,/\d{4}-/);a.doesNotMatch(ok(L.line(Object.assign({},t,{marketDate:'2026-11-28'}),r,false,C)).text,/\d{4}-/);a.doesNotMatch(ok(L.line(Object.assign({},t,{marketDate:'2026-11-22'}),r,false,C)).text,/\d{4}-/);});
test('저장값 복원(cache-unverified)은 검증 아님·다시 조회 필요',()=>{const m=new Map(),st={getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v))};
 m.set('has_priceVerifyUS_v1',JSON.stringify({v:1,autoDay:'',items:{AAA:{at:NOW-3600000,trust:{verification:'independent-verified',status:'ok',marketDate:'2026-11-25'},r:{ok:true,status:'match',stale:'',latest:{d:'2026-11-25'}}}}}));
 P._reset(st);const t=P.trustOf('AAA',NOW);a.equal(t.status,'cache-unverified');const o=ok(L.line(t,P.resultOf('AAA').r,P.adjustmentApproved(),C));a.equal(o.kind,'cache');a.match(o.detail,/다시 조회/);P._reset();});
test('형식 불량·예외 입력은 오류 없이 불명으로',()=>{const boom={get verification(){throw Error('x');}};for(const t of [3,'x',[],{},{verification:'verified'},{verification:'unverified'},boom]){const o=ok(L.line(t,null,false,C));a.equal(o.kind,'unknown');}
 const bc={get ticker(){throw Error('x');}};a.equal(ok(L.line(T(R()),R(),false,bc)).kind,'unknown');
 a.equal(ok(L.line({verification:'unverified',status:'zzz',marketDate:'bad'},{status:'short'},false,C)).kind,'short');});
test('색: 회색 중립만, 글자 대비 4.5 이상(#333 이상 진하게), TONE 안쪽까지 동결',()=>{const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4);return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2];};
 const t=L.TONE.neutral,r=(lum(t.background)+0.05)/(lum(t.color)+0.05);a.ok(r>=4.5,String(r));a.ok(lum(t.color)<=lum('#333333')+1e-9);a.ok(Object.isFrozen(L.TONE)&&Object.isFrozen(L.TONE.neutral));
 a.throws(()=>{'use strict';L.TONE.neutral.color='#00ff00';});a.equal(L.TONE.neutral.color,'#333333');a.match(L.NOTE,/신호가 아닙니다/);});
test('앱 미연결·브라우저 저장소·네트워크 미사용',()=>{for(const f of ['portfolio_v5.html','has/review-cards.js','has/fin-panel.js'])a.equal(fs.readFileSync(path.join(__dirname,'..',f),'utf8').includes('price-verify-line'),false,f);
 const s=fs.readFileSync(path.join(__dirname,'..','has/price-verify-line.js'),'utf8');for(const w of ['fetch(','XMLHttpRequest','localStorage','require(','document.'])a.ok(!s.includes(w),w);});
