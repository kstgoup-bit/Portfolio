'use strict';
// GAS 초안(gas/has-dart-fundamental.gs)을 가짜 UrlFetchApp·속성·캐시·잠금으로 실행. 네트워크·실제 GAS·실제 키 없음(키는 시험용 가짜 40자).
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const R=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const src=R('gas/has-dart-fundamental.gs').replace(/var HAS_DART_CORPS = \{[\s\S]*?\n\};/,"var HAS_DART_CORPS = {'000001':{corpCode:'00000001',name:'시험전자',fiscalYearEnd:'12-31',reviewedOn:'2026-11-25'},'000002':{corpCode:'00000002',name:'시험중공업',fiscalYearEnd:'12-31',reviewedOn:'2026-11-25'},'000003':{corpCode:'bad',name:'x',fiscalYearEnd:'12-31',reviewedOn:'2026-11-25'}};");
const adapter=R('has/dart-facts-adapter.js'),hist=R('gas/has-history-request.gs');
const KEY='a'.repeat(40);
const rows=(corp,y)=>{const b={corp_code:corp,bsns_year:String(y),reprt_code:'11011',rcept_no:(y+1)+'0320000001',currency:'KRW',account_detail:'-'},r=(sj,id,a)=>({...b,sj_div:sj,account_id:id,thstrm_amount:a});return [r('IS','ifrs-full_Revenue','1,000'),r('IS','ifrs-full_ProfitLoss','100'),r('BS','ifrs-full_Equity','900')];};
function env(o){o=o||{};const calls=[],store={},props=o.props||{HAS_DART_KEY:KEY},clock={t:1_700_000_000_000};let held=false;
 const FD=class extends Date{constructor(...a){super(...(a.length?a:[Date.parse(o.now||'2026-11-26T00:00:00Z')+0]));}static now(){return clock.t;}};
 const ctx={calls,store,clock,JSON,Math,Object,Array,Number,String,Error,isFinite,encodeURIComponent,Date:FD,
  UrlFetchApp:{fetch(url,opt){calls.push({url,opt,t:clock.t});clock.t+=20;if(o.throwFetch)throw Error('net '+url);const m=/corp_code=(\d{8})&bsns_year=(\d{4})/.exec(url);const st=o.status?o.status(m[1],+m[2]):'000';
   if(o.http)return {getResponseCode:()=>o.http,getContentText:()=>''};if(o.badJson)return {getResponseCode:()=>200,getContentText:()=>'<html>'};
   return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({status:st,message:'x',list:st==='000'?(o.rows||rows)(m[1],+m[2]):[]})};}},
  CacheService:{getScriptCache:()=>({get:k=>k in store?store[k]:null,put:(k,v)=>{store[k]=String(v);}})},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>k in props?props[k]:null})},
  LockService:{getScriptLock:()=>({tryLock(){if(o.busy||held)return false;held=true;return true;},releaseLock(){held=false;}})},
  Utilities:{sleep(ms){clock.t+=ms;}},ContentService:{MimeType:{JSON:'J',JAVASCRIPT:'JS'},createTextOutput(t){return {t,setMimeType(m){this.m=m;return this;}};}}};
 vm.createContext(ctx);vm.runInContext(adapter,ctx);vm.runInContext(hist,ctx);vm.runInContext(o.src||src,ctx);return ctx;}
const call=(c,q,cb)=>JSON.parse(c.hasDartFundamentalResponse_({parameter:q},cb).t);
test('정상: 종목당 5건 요청, 키·연결·사업보고서 코드 고정, 변환 결과 반환, 키는 응답에 없음',()=>{const c=env();const raw=c.hasDartFundamentalResponse_({parameter:{tickers:'000001'}}).t;const d=JSON.parse(raw);assert.equal(d.ok,true);assert.equal(d.items['000001'].ok,true);assert.equal(d.items['000001'].years.length,5);assert.equal(c.calls.length,5);
 assert.ok(c.calls.every(x=>/^https:\/\/opendart\.fss\.or\.kr\/api\/fnlttSinglAcntAll\.json\?crtfc_key=a{40}&corp_code=00000001&bsns_year=20\d\d&reprt_code=11011&fs_div=CFS$/.test(x.url)&&x.opt.followRedirects===false));assert.ok(!raw.includes(KEY));assert.ok(!raw.includes('opendart'));assert.equal(d.items['000001'].synthetic,false);});
test('요청 간격 250ms 이상·직렬',()=>{const c=env();call(c,{tickers:'000001,000002'});for(let i=1;i<c.calls.length;i++)assert.ok(c.calls[i].t-c.calls[i-1].t>=250);});
test('잘못된 요청 거부(요청 0건)',()=>{for(const t of [undefined,'','12345','1234567','000001,000002,000004,000005','00000a','000001;x','../x','000001,,000002']){const c=env();assert.deepEqual(call(c,{tickers:t}),{error:'bad-request'},String(t));assert.equal(c.calls.length,0);}});
test('키 없음·형식 불량이면 요청 0건',()=>{for(const p of [{},{HAS_DART_KEY:'short'},{HAS_DART_KEY:'z'.repeat(40)}]){const c=env({props:p});assert.deepEqual(call(c,{tickers:'000001'}),{error:'dart-key-missing'});assert.equal(c.calls.length,0);}});
test('목록에 없거나 확인값이 불량한 종목은 요청 0건',()=>{const c=env();const d=call(c,{tickers:'000009,000003'});assert.deepEqual([d.items['000009'].reason,d.items['000003'].reason],['unknown-ticker','identity-review-invalid']);assert.equal(c.calls.length,0);});
test('status 013(자료 없음)은 그 해만 비고 계속, 전부 013이면 변환 거부',()=>{const c=env({status:(corp,y)=>y===2024?'013':'000'});const d=call(c,{tickers:'000001'});assert.equal(d.items['000001'].ok,true);assert.equal(d.items['000001'].years.length,4);assert.equal(c.calls.length,5);const e=env({status:()=>'013'});assert.equal(call(e,{tickers:'000001'}).items['000001'].reason,'no-usable-year');});
test('키 오류·한도(010·011·012·020)·기타 상태는 즉시 전체 중단, 사유 코드만',()=>{for(const st of ['010','011','012','020','800','900']){const c=env({status:()=>st});const d=call(c,{tickers:'000001,000002'});assert.equal(d.items['000001'].reason,'dart-status-'+st);assert.equal(d.items['000002'].reason,'dart-status-'+st);assert.equal(c.calls.length,1);}});
test('HTTP 오류·예외·깨진 응답도 중단하고 주소·키 노출 없음',()=>{for(const o of [{http:503},{throwFetch:true},{badJson:true}]){const c=env(o);const raw=c.hasDartFundamentalResponse_({parameter:{tickers:'000001,000002'}}).t;assert.equal(c.calls.length,1);assert.ok(!raw.includes(KEY));assert.ok(!raw.includes('https://')&&!raw.includes('opendart'));assert.equal(JSON.parse(raw).items['000002'].ok,false);}});
test('변환 결과 캐시: 두 번째 요청은 DART 재호출 없음, 위조 캐시는 무시',()=>{const c=env();call(c,{tickers:'000001'});assert.equal(c.calls.length,5);call(c,{tickers:'000001'});assert.equal(c.calls.length,5);const k=Object.keys(c.store).find(x=>x.startsWith('HAS_DART_F_'));assert.ok(!c.store[k].includes(KEY));c.store[k]=JSON.stringify({ok:true,ticker:'000002',corpCode:'00000002'});call(c,{tickers:'000001'});assert.equal(c.calls.length,10);});
test('다른 실행이 잠금 중이면 요청 0건 dart-busy, 실행 뒤 잠금 해제',()=>{assert.deepEqual(call(env({busy:true}),{tickers:'000001'}),{error:'dart-busy'});const c=env();call(c,{tickers:'000001'});assert.deepEqual(Object.keys(call(c,{tickers:'000001'})),['ok','asOf','items']);});
test('JSONP: 안전한 콜백만, 응답에 < > & 없음',()=>{const c=env();const o=c.hasDartFundamentalResponse_({parameter:{tickers:'000001'}},'cb1');assert.match(o.t,/^cb1\(/);assert.equal(o.m,'JS');const x=c.hasDartFundamentalResponse_({parameter:{tickers:'000001'}},'alert(1)//');assert.equal(x.m,'J');assert.ok(!/[<>&]/.test(x.t));});
test('저장소 파일에 실제 키·회사코드·연락처 없음, 자리표시자 목록은 비어 있음',()=>{const raw=R('gas/has-dart-fundamental.gs');assert.ok(!/crtfc_key=[0-9a-fA-F]{40}/.test(raw));assert.ok(/var HAS_DART_CORPS = \{\s*\/\/[^\n]*\n\};/.test(raw));assert.ok(!/@/.test(raw.replace(/e\.parameter/g,'')));});
test('기존 doGet은 건드리지 않음(연결은 주석 안내뿐)',()=>{const raw=R('gas/has-dart-fundamental.gs');assert.ok(!/^function doGet/m.test(raw));assert.ok(/^ \*   if \(e\.parameter/m.test(raw));});
// ---- CR-FIN-P3 (2026-11-29): 결산일 사람 확인 필수, 캐시 봉투 전체 검사(스키마·회사 확인값·수집시각·연도 범위·정규화 구조). 가짜 환경만.
const ck0=c=>Object.keys(c.store).find(x=>x.startsWith('HAS_DART_F_'));
const envOf=c=>JSON.parse(c.store[ck0(c)]);
const forge=(mut)=>{const c=env();call(c,{tickers:'000001'});assert.equal(c.calls.length,5);const e=envOf(c);mut(e);c.store[ck0(c)]=JSON.stringify(e);const d=call(c,{tickers:'000001'});return {c,d};};
test('P3 결산일 확인값이 없거나 12-31이 아니면 요청 0건',()=>{for(const fy of [undefined,'03-31','']){const s2=src.replace("'000001':{corpCode:'00000001',name:'시험전자',fiscalYearEnd:'12-31',","'000001':{corpCode:'00000001',name:'시험전자',"+(fy===undefined?'':"fiscalYearEnd:'"+fy+"',"));const c=env();vm.runInContext(s2,c);const d=call(c,{tickers:'000001'});assert.equal(d.items['000001'].reason,'fiscal-year-end-unreviewed',String(fy));assert.equal(c.calls.length,0);}});
test('P3 신규 수집 항목은 수집시각·캐시 여부를 싣고, 캐시는 봉투(스키마·확인값·수집시각)로 저장',()=>{const c=env();const d=call(c,{tickers:'000001'});assert.equal(d.items['000001'].fromCache,false);assert.equal(d.items['000001'].fetchedAt,'2026-11-26T00:00:00Z');const e=envOf(c);assert.deepEqual(Object.keys(e),['schema','ticker','corpCode','name','fiscalYearEnd','reviewedOn','fetchedAt','value']);assert.equal(e.schema,'has-dart-cache-v1');assert.equal(e.value.fetchedAt,undefined);const d2=call(c,{tickers:'000001'});assert.equal(c.calls.length,5);assert.equal(d2.items['000001'].fromCache,true);assert.equal(d2.items['000001'].fetchedAt,'2026-11-26T00:00:00Z');});
test('P3 옛 형식(세 필드만 맞는 ok:true) 캐시는 받지 않고 재수집',()=>{const c=env();call(c,{tickers:'000001'});const k=ck0(c);c.store[k]=JSON.stringify({ok:true,ticker:'000001',corpCode:'00000001',years:[{end:'2099-12-31'}],note:'임의'});const d=call(c,{tickers:'000001'});assert.equal(c.calls.length,10);assert.equal(d.items['000001'].fromCache,false);assert.ok(!JSON.stringify(d).includes('2099'));});
test('P3 위조·변질 캐시 봉투는 전부 재수집(임의 내용·오래됨·미래·합성·스키마·확인값 변경)',()=>{const muts=[e=>e.schema='v0',e=>e.name='다른회사',e=>e.reviewedOn='2026-01-01',e=>e.fiscalYearEnd='03-31',e=>e.ticker='000002',e=>e.fetchedAt='2026-11-26T00:00:01Z',e=>e.fetchedAt='2026-11-25T17:59:59Z',e=>e.fetchedAt='2025-12-31T23:00:00Z',e=>e.fetchedAt='2026-11-26',
 e=>e.value.synthetic=true,e=>e.value.verification='verified',e=>e.value.years[0].revenue=123.4,e=>e.value.years[0].sources.revenue.accn='20260320000002',e=>e.value.years[0].end='2026-12-31',e=>e.value.extra='x',e=>{e.value.years.push({...e.value.years[4],end:'2020-12-31',filed:'2021-03-20'});},e=>{e.value.years=[e.value.years[0]];e.value.years[0].end='2019-12-31';e.value.years[0].filed='2020-03-20';},e=>e.value=null,e=>delete e.value];
 muts.forEach((m,i)=>{const {c,d}=forge(m);assert.equal(c.calls.length,10,'mut '+i);assert.equal(d.items['000001'].fromCache,false,'mut '+i);});});
test('P3 깨진 JSON·배열·문자열 캐시도 예외 없이 재수집',()=>{for(const raw of ['{','[]','"x"','null','{"schema":"has-dart-cache-v1"}']){const c=env();call(c,{tickers:'000001'});c.store[ck0(c)]=raw;const d=call(c,{tickers:'000001'});assert.equal(d.ok,true);assert.equal(c.calls.length,10,raw);}});
test('P3 TTL 안의 정상 봉투는 재사용(경계 포함), 캐시 사본에 키 없음',()=>{const {c,d}=forge(e=>e.fetchedAt='2026-11-25T18:00:00Z');assert.equal(c.calls.length,5);assert.equal(d.items['000001'].fromCache,true);assert.ok(!c.store[ck0(c)].includes(KEY));});
// ---- CR-FIN-P3-R1~R3 (2026-11-29 20시): 수집 기준시각 결속·엄격 시각, 확인값 사전 검사, 5개 연도 설명 완전성·충돌 후보 생성 규칙. 가짜 환경·가상 자료만.
const A=require('../has/dart-facts-adapter.js');
const withCorp=(fields)=>src.replace("'000001':{corpCode:'00000001',name:'시험전자',fiscalYearEnd:'12-31',reviewedOn:'2026-11-25'}","'000001':"+JSON.stringify({corpCode:'00000001',name:'시험전자',fiscalYearEnd:'12-31',reviewedOn:'2026-11-25',...fields}));
const forgeAt=(o,mut)=>{const c=env(o);call(c,{tickers:'000001'});const n0=c.calls.length;const e=envOf(c);mut(e);c.store[ck0(c)]=JSON.stringify(e);const d=call(c,{tickers:'000001'});return {c,d,n0};};
const refetched=({c,d,n0},msg)=>{assert.equal(c.calls.length,n0*2,msg);assert.equal(d.items['000001'].fromCache,false,msg);};
test('P3-R1 시간 역전 반례: TTL 안 fetchedAt 뒤 접수일로 일관되게 바꾼 봉투는 조회 시각 기준으론 통과하지만 거부·재수집',()=>{
 const mut=e=>{e.fetchedAt='2026-11-25T18:00:00Z';const y=e.value.years[0];y.filed='2026-11-26';for(const k of Object.keys(y.sources)){y.sources[k].filed='2026-11-26';y.sources[k].accn='20261126000001';}};
 const c0=env();call(c0,{tickers:'000001'});const e0=envOf(c0);mut(e0);
 assert.equal(A.checkNormalized(e0.value,{ticker:'000001',corpCode:'00000001',name:'시험전자'},'2026-11-26T00:00:00Z').ok,true,'반례 자체는 조회 시각 기준 구조 검사를 통과');
 assert.equal(A.checkNormalized(e0.value,{ticker:'000001',corpCode:'00000001',name:'시험전자'},'2026-11-25T18:00:00Z').reason,'filed');
 const r=forgeAt({},mut);refetched(r);assert.ok(!JSON.stringify(r.d).includes('20261126000001'));});
test('P3-R1 존재하지 않는 시각(2월 30일·24:00)은 TTL 안이라도 거부',()=>{
 refetched(forgeAt({},e=>e.fetchedAt='2026-11-25T24:00:00Z'),'24:00');
 refetched(forgeAt({now:'2026-03-02T01:00:00Z',src:withCorp({reviewedOn:'2026-01-05'})},e=>e.fetchedAt='2026-02-30T00:00:00Z'),'02-30');
 refetched(forgeAt({},e=>e.fetchedAt='2026-11-25T23:59:60Z'),'60s');});
test('P3-R1 연도 경계(UTC): 새해 첫 수집 봉투는 재사용, 전년 12-31 봉투는 TTL 안이어도 재수집',()=>{
 const o={now:'2026-01-01T03:00:00Z',src:withCorp({reviewedOn:'2025-12-01'})};
 const ok=forgeAt(o,e=>e.fetchedAt='2026-01-01T00:00:00Z');assert.equal(ok.c.calls.length,ok.n0);assert.equal(ok.d.items['000001'].fromCache,true);
 refetched(forgeAt(o,e=>e.fetchedAt='2025-12-31T23:00:00Z'));});
test('P3-R1 검토일이 수집 기준일보다 뒤인 봉투는 거부',()=>{const r=forgeAt({src:withCorp({reviewedOn:'2026-11-26'})},e=>e.fetchedAt='2026-11-25T18:00:00Z');refetched(r);
 const ok=forgeAt({src:withCorp({reviewedOn:'2026-11-26'})},e=>e);assert.equal(ok.d.items['000001'].fromCache,true);});
test('P3-R2 확인값 불량(미래·불가능 검토일, 빈·공백·앞뒤 공백·초과·제어문자 이름, 결산일 누락)은 요청 0건',()=>{
 const cases=[[{reviewedOn:'2027-01-01'},'identity-review-invalid'],[{reviewedOn:'2026-11-27'},'identity-review-invalid'],[{reviewedOn:'2026-02-30'},'identity-review-invalid'],[{reviewedOn:'20261125'},'identity-review-invalid'],[{reviewedOn:undefined},'identity-review-invalid'],
  [{name:''},'identity-review-invalid'],[{name:'   '},'identity-review-invalid'],[{name:' 시험전자'},'identity-review-invalid'],[{name:'시험전자 '},'identity-review-invalid'],[{name:'가'.repeat(121)},'identity-review-invalid'],[{name:'시험\n전자'},'identity-review-invalid'],[{name:5},'identity-review-invalid'],
  [{fiscalYearEnd:undefined},'fiscal-year-end-unreviewed'],[{corpCode:'0000001'},'identity-review-invalid']];
 for(const [f,why] of cases){const c=env({src:withCorp(f)});const d=call(c,{tickers:'000001'});assert.equal(d.items['000001'].reason,why,JSON.stringify(f));assert.equal(c.calls.length,0,JSON.stringify(f));}
 const c=env({src:withCorp({name:'가'.repeat(120)})});assert.equal(call(c,{tickers:'000001'}).items['000001'].ok,true);});
test('P3-R2 같은 불량 확인값으로 조작한 캐시 봉투도 반환 0건·요청 0건',()=>{for(const f of [{reviewedOn:'2027-01-01'},{reviewedOn:'2026-02-30'},{name:' 시험전자'},{fiscalYearEnd:undefined}]){
 const c=env();call(c,{tickers:'000001'});const e=envOf(c);Object.assign(e,f);if(f.name){e.value.name=f.name.trim();}c.store[ck0(c)]=JSON.stringify(e);
 vm.runInContext(withCorp(f),c);const d=call(c,{tickers:'000001'});assert.equal(d.items['000001'].ok,false,JSON.stringify(f));assert.equal(d.items['000001'].years,undefined);assert.equal(c.calls.length,5,JSON.stringify(f));}});
test('P3-R3 요청 5개 연도 설명 완전성: 최신 해 삭제·정상 해에 사유 중복·사유 누락/중복/범위 밖·GAS로는 생길 수 없는 사유는 재수집',()=>{
 refetched(forgeAt({},e=>e.value.years.shift()),'최신 해 삭제');
 refetched(forgeAt({},e=>e.value.years.pop()),'가장 오래된 해 삭제');
 refetched(forgeAt({},e=>e.value.issues.push({code:'no-data',year:'2025'})),'정상 해에 사유');
 const p={status:(corp,y)=>y===2024?'013':'000'};
 refetched(forgeAt(p,e=>e.value.issues=[]),'사유 누락');
 refetched(forgeAt(p,e=>e.value.issues.push({code:'no-data',year:'2024'})),'사유 중복');
 refetched(forgeAt(p,e=>e.value.issues[0].year='2019'),'범위 밖');
 refetched(forgeAt(p,e=>e.value.issues[0].year=null),'연도 없음');
 for(const code of ['invalid-year','duplicate-year','consolidated-required','bad-status','year-not-ended'])refetched(forgeAt(p,e=>e.value.issues[0].code=code),code);});
test('P3-R3 정상 013 부분응답은 캐시 왕복(재사용)',()=>{const c=env({status:(corp,y)=>y===2024?'013':'000'});const d1=call(c,{tickers:'000001'});assert.deepEqual(d1.items['000001'].issues,[{code:'no-data',year:'2024'}]);const d2=call(c,{tickers:'000001'});assert.equal(c.calls.length,5);assert.equal(d2.items['000001'].fromCache,true);});
const rowsConflict=(corp,y)=>{const r=rows(corp,y);const rev=r[0];return [...r,{...rev,thstrm_amount:'1,000'},{...rev,thstrm_amount:'2,000'},{...r[2],thstrm_amount:'9.5'}];};
test('P3-R3 실제 변환이 만든 충돌·잘못된 금액은 캐시 왕복, 불가능한 후보(1개·같은 값·5개)는 재수집',()=>{
 const c=env({rows:rowsConflict});const d1=call(c,{tickers:'000001'});const cf=d1.items['000001'].years[0].conflicts;
 assert.deepEqual(cf.map(x=>[x.field,x.candidates.map(v=>v.val)]),[['revenue',[1000,2000]],['equity',[]]]);
 const d2=call(c,{tickers:'000001'});assert.equal(c.calls.length,5);assert.equal(d2.items['000001'].fromCache,true);
 refetched(forgeAt({rows:rowsConflict},e=>e.value.years[0].conflicts[0].candidates.pop()),'후보 1개');
 refetched(forgeAt({rows:rowsConflict},e=>{const k=e.value.years[0].conflicts[0].candidates;k[1]={...k[1],val:k[0].val};}),'같은 값');
 refetched(forgeAt({rows:rowsConflict},e=>{const k=e.value.years[0].conflicts[0].candidates;for(const v of [3,4,5])k.push({...k[0],val:v});}),'5개');});
