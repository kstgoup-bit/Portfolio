'use strict';
// 2026-12-04 지피 GPT-REVIEW-price-verify-20261204-2217 3항: 시세 대조 결과 '표시 전용' 한 줄 — 합성 시험(외부 접속 없음, 앱 미연결).
const test=require('node:test'),a=require('node:assert/strict'),fs=require('fs'),path=require('path');
const P=require('../has/price-verify-us.js'),L=require('../has/price-verify-line.js');
const NOW=Date.parse('2026-11-26T01:00:00Z');
function days(from,to){const o=[];for(let t=Date.parse(from+'T00:00:00Z');t<=Date.parse(to+'T00:00:00Z');t+=86400000){const d=new Date(t).toISOString().slice(0,10),w=new Date(t).getUTCDay();if(w&&w<6)o.push(d);}return o;}
const ALL=days('2026-10-20','2026-11-25');
const src=(s,f,last)=>({source:s,symbol:'AAA',currency:'USD',bars:(last?ALL.filter(d=>d<=last):ALL).map((d,i)=>({d,c:f?f(i,d):100+i}))});
const Y=(f,l)=>src('yahoo-chart-v8',f,l),K=(f,l)=>src('kis-overseas-daily',f,l);
const cmp=(y,k)=>P.compare(y,k,{ticker:'AAA',now:NOW});
const BAD=/매수|매도|추격|사세요|파세요|검증됨|검증 완료됨/;
const ok=o=>{a.ok(Object.isFrozen(o));for(const k of ['kind','tone','text','detail','note'])a.equal(typeof o[k],'string',k);a.ok(o.text.startsWith('시세'),o.text);a.ok(!BAD.test(o.text+o.detail),o.text+o.detail);a.ok(o.text.length<=60,o.text.length+' '+o.text);return o;};
test('조회 전·24시간 지남(null)은 판단에 쓰지 않는다고 표시',()=>{const o=ok(L.line(null,null,false));a.equal(o.kind,'none');a.equal(o.tone,'neutral');a.match(o.text,/판단에 쓰지 않음/);});
test('실제 compare 일치 → toTrust: 숫자 같음이어도 검증 완료 아님·회색·기준일 표시(CR-PV-1)',()=>{const r=cmp(Y(),K());a.equal(r.status,'match');const t=P.toTrust(r);
 const o=ok(L.line(t,r,P.adjustmentApproved()));a.equal(o.kind,'match-unapproved');a.equal(o.tone,'neutral');a.match(o.text,/두 출처 종가 같음 \(미국 2026-11-25 종가\) · 검증 완료 아님/);a.match(o.detail,/조정 기준/);});
test('최근 종가 불일치: 근소(0.4%)·큰 차이 모두 보류, 진단은 설명으로만',()=>{for(const [m,re] of [[1.004,/0\.5% 이내/],[1.02,/0\.5% 넘는/]]){const r=cmp(Y(),K((i)=>(100+i)*(i===ALL.length-1?m:1)));a.equal(r.status,'mismatch');const o=ok(L.line(P.toTrust(r),r,false));a.equal(o.kind,'mismatch');a.equal(o.tone,'neutral');a.match(o.text,/보류/);a.match(o.detail,re);}});
test('출처 지연(source-lag)·과거 일부 불일치·조회 실패',()=>{const r=cmp(Y(null,'2026-11-24'),K());const o=ok(L.line(P.toTrust(r),r,false));a.equal(r.status,'stale');a.equal(o.kind,'stale');a.match(o.detail,/최근 거래일이 서로 다름/);
 const p=cmp(Y(),K((i)=>(100+i)+(i===ALL.length-3?0.01:0)));a.equal(p.status,'partial');a.equal(ok(L.line(P.toTrust(p),p,false)).kind,'partial');
 a.equal(ok(L.line({verification:'unverified',status:'unknown',marketDate:null},{ok:false,reason:'missing-yahoo'},false)).kind,'failed');});
test('저장값 복원(cache-unverified)은 검증 아님·다시 조회 필요',()=>{const m=new Map(),st={getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v))};
 m.set('has_priceVerifyUS_v1',JSON.stringify({v:1,autoDay:'',items:{AAA:{at:NOW-3600000,trust:{verification:'independent-verified',status:'ok',marketDate:'2026-11-25'},r:{ok:true,status:'match',stale:'',latest:{d:'2026-11-25'}}}}}));
 P._reset(st);const t=P.trustOf('AAA',NOW);a.equal(t.status,'cache-unverified');const o=ok(L.line(t,P.resultOf('AAA').r,P.adjustmentApproved()));a.equal(o.kind,'cache');a.equal(o.tone,'neutral');a.match(o.detail,/다시 조회/);P._reset();});
test('위조된 검증 주장: 승인 없음·원결과 없음·값 다름·기준일 다름·승인값이 true 아님 → 모두 미검증(demoted)',()=>{const r=cmp(Y(),K()),f={verification:'independent-verified',status:'ok',marketDate:'2026-11-25'};
 const bad=[[f,r,false],[f,null,true],[f,r,'true'],[f,r,1],[Object.assign({},f,{status:'match'}),r,true],[Object.assign({},f,{marketDate:'2026-11-24'}),r,true],[f,Object.assign({},r,{status:'partial'}),true],[f,Object.assign({},r,{latest:Object.assign({},r.latest,{kis:r.latest.kis+0.01})}),true],[Object.assign({},f,{marketDate:'2026-02-30'}),r,true]];
 for(const [t,rr,ap] of bad){const o=ok(L.line(t,rr,ap));a.equal(o.kind,'demoted',JSON.stringify([t,ap]));a.equal(o.tone,'neutral');}
 const v=ok(L.line(f,r,true));a.equal(v.kind,'verified','(가정) 조정 기준 승인 + 원결과 일치일 때만');a.equal(v.tone,'verified');a.match(v.text,/교차 확인됨 · 두 출처 종가 일치 \(미국 2026-11-25 종가\)/);});
test('형식 불량·예외 입력은 오류 없이 불명으로',()=>{const boom={get verification(){throw Error('x');}};for(const t of [3,'x',[],{},{verification:'verified'},{verification:'unverified'},boom]){const o=ok(L.line(t,null,false));a.ok(['unknown'].includes(o.kind),o.kind);}
 a.equal(ok(L.line({verification:'unverified',status:'zzz',marketDate:'bad'},{status:'short'},false)).kind,'short');});
test('색: 회색 중립과 검증 완료만 구분, 글자 대비 4.5 이상(#333 이상 진하게)',()=>{const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4);return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2];};
 for(const k of ['neutral','verified']){const t=L.TONE[k],r=(lum(t.background)+0.05)/(lum(t.color)+0.05);a.ok(r>=4.5,k+' '+r);a.ok(lum(t.color)<=lum('#333333')+1e-9,k);}a.ok(Object.isFrozen(L.TONE));a.match(L.NOTE,/신호가 아닙니다/);});
test('앱 미연결·브라우저 저장소·네트워크 미사용',()=>{for(const f of ['portfolio_v5.html','has/review-cards.js','has/fin-panel.js'])a.equal(fs.readFileSync(path.join(__dirname,'..',f),'utf8').includes('price-verify-line'),false,f);
 const s=fs.readFileSync(path.join(__dirname,'..','has/price-verify-line.js'),'utf8');for(const w of ['fetch(','XMLHttpRequest','localStorage','require(','document.'])a.ok(!s.includes(w),w);});
