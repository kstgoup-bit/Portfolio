'use strict';
const test=require('node:test'),a=require('node:assert/strict'),S=require('../has/scorecard.js'),fs=require('node:fs'),path=require('node:path');
const bars=(arr)=>arr.map(([d,c])=>({d,c}));
test('scorecard: excess vs benchmark decides hits; wait is not scored; too-early when no new close',()=>{
  const now=Date.parse('2026-12-24T10:00:00+09:00'),at='2026-11-24T22:30:00+09:00';
  const series={'KR:001440':bars([['2026-11-23',16590],['2026-11-24',16000],['2026-12-23',19908]]),'KR:069500':bars([['2026-11-24',50000],['2026-12-23',55000]]),
    'KR:011070':bars([['2026-11-24',256500],['2026-12-23',230000]]),'US:SOXL':bars([['2026-11-23',43.21],['2026-12-23',40]]),'US:QQQ':bars([['2026-11-23',500],['2026-12-23',520]]),'US:MSFT':bars([['2026-11-23',492.5]])};
  const r=S.score([{ticker:'001440',market:'KR',name:'대한전선',verdict:'buy-review',reviewedAt:at},{ticker:'011070',market:'KR',name:'LG이노텍',verdict:'wait',reviewedAt:at},
    {ticker:'SOXL',market:'US',name:'SOXL',verdict:'trim-review',reviewedAt:at},{ticker:'MSFT',market:'US',name:'MSFT',verdict:'hold-long',reviewedAt:at},{ticker:'X',market:'US',name:'X',verdict:'buy-review',reviewedAt:at}],series,now);
  const by=Object.fromEntries(r.rows.map(x=>[x.ticker,x]));
  a.equal(by['001440'].base,16000);a.ok(Math.abs(by['001440'].ret-24.425)<0.01);a.ok(Math.abs(by['001440'].excess-14.425)<0.01);a.equal(by['001440'].hit,true);
  a.equal(by['011070'].hit,undefined);a.equal(by.SOXL.hit,true);a.equal(by.MSFT.status,'too-early');a.equal(by.X.status,'no-data');
  a.equal(r.groups['buy-review'].hits,1);
  a.equal(S.baseDate('US',Date.parse('2026-11-24T23:00:00+09:00')),'2026-11-23');a.equal(S.baseDate('KR',Date.parse('2026-11-24T22:30:00+09:00')),'2026-11-24');a.equal(S.baseDate('KR',Date.parse('2026-11-24T10:00:00+09:00')),'2026-11-23');a.equal(r.groups['buy-review'].scored,1);
});
test('scorecard: review index lists only existing immutable review files',()=>{
  const ix=JSON.parse(fs.readFileSync(path.join(__dirname,'../reviews/index.json'),'utf8'));a.ok(ix.files.length>=2);
  for(const f of ix.files){a.match(f,/^[a-z0-9-]+\.json$/);a.ok(fs.existsSync(path.join(__dirname,'../reviews',f)),f);}
});
test('trial trades: validation, return and excess vs benchmark, card link, sold trade uses sell price',()=>{
  const t1={id:'trial-a',market:'KR',ticker:'001440',date:'2026-11-25',qty:10,price:16000},t2={id:'trial-b',market:'US',ticker:'SOXL',date:'2026-11-25',qty:2,price:40,sellDate:'2026-12-10',sellPrice:44};
  a.ok(S.validTrade(t1));a.ok(S.validTrade(t2));a.equal(S.validTrade({...t1,ticker:'1440'}),false);a.equal(S.validTrade({...t2,sellDate:'2026-11-01'}),false);
  a.deepEqual(S.parseTrades(JSON.stringify([t1,t2])).length,2);a.equal(S.parseTrades('[{"x":1}]'),null);a.deepEqual(S.parseTrades(null),[]);
  const series={'KR:001440':bars([['2026-11-25',16000],['2026-12-23',20000]]),'KR:069500':bars([['2026-11-25',50000],['2026-12-23',55000]]),'US:QQQ':bars([['2026-11-25',500],['2026-12-10',490]])};
  const r=S.trialScore([t1,t2],series,[{market:'KR',ticker:'001440',name:'대한전선',verdict:'buy-review',reviewedAt:'2026-11-24T22:30:00+09:00'}]);
  a.ok(Math.abs(r.rows[0].ret-25)<1e-9);a.ok(Math.abs(r.rows[0].excess-15)<1e-9);a.equal(r.rows[0].card.name,'대한전선');
  a.ok(Math.abs(r.rows[1].ret-10)<1e-9);a.ok(Math.abs(r.rows[1].excess-12)<1e-9);a.equal(r.rows[1].card,null);
  a.equal(r.total.KR.cost,160000);a.equal(r.total.KR.val,200000);
});
test('trial sell: full sell marks record, partial sell splits; invalid sells rejected',()=>{
  const t={id:'trial-a',market:'US',ticker:'SOXL',date:'2026-11-25',qty:10,price:40};
  let r=S.applySell([t],'trial-a',{date:'2026-12-01',qty:10,price:45},'trial-n');a.equal(r.trades.length,1);a.equal(r.trades[0].sellPrice,45);
  r=S.applySell([t],'trial-a',{date:'2026-12-01',qty:4,price:45},'trial-n');a.equal(r.trades.length,2);a.equal(r.trades[0].qty,6);a.equal(r.trades[0].sellDate,undefined);a.equal(r.trades[1].qty,4);a.equal(r.trades[1].sellDate,'2026-12-01');a.equal(r.trades[1].date,'2026-11-25');
  a.ok(S.applySell([t],'trial-a',{date:'2026-11-01',qty:1,price:45},'x').error);a.ok(S.applySell([t],'trial-a',{date:'2026-12-01',qty:11,price:45},'x').error);
  a.ok(S.applySell([r.trades[1]],'trial-n',{date:'2026-12-02',qty:1,price:45},'x').error);
  const sc=S.trialScore(r.trades,{},[]);a.equal(sc.realized.US,20);
});
test('backup includes trial trades and KIS cross-check log, rejects malformed',()=>{
  const B=require('../backup/core.js');
  a.doesNotThrow(()=>B.validateStoredValue('has_trialTrades_v1',JSON.stringify([{id:'trial-a',market:'KR',ticker:'001440',date:'2026-11-25',qty:1,price:16000}])));
  a.throws(()=>B.validateStoredValue('has_trialTrades_v1','[{"ticker":"X"}]'));
  a.doesNotThrow(()=>B.validateStoredValue('has_kisCrossLog_v1',JSON.stringify({v:1,autoDay:'',rows:[]})));
  a.throws(()=>B.validateStoredValue('has_kisCrossLog_v1','{"v":2}'));
});
test('trial: exception scout (kind=exception) is valid, unknown kinds rejected, and scored separately from normal buys',()=>{
  const base={id:'a',market:'KR',ticker:'001440',date:'2026-11-02',qty:1,price:100};
  a.ok(S.validTrade({...base,kind:'exception'}));a.equal(S.validTrade({...base,kind:'yolo'}),false);
  const sc=S.trialScore([{...base,kind:'exception',sellDate:'2026-11-10',sellPrice:90},{...base,id:'b',sellDate:'2026-11-10',sellPrice:120}],{},[]);
  a.equal(sc.byKind.exception.n,1);a.ok(Math.abs(sc.byKind.exception.avg+10)<1e-9);a.ok(Math.abs(sc.byKind.normal.avg-20)<1e-9);
});
test('scorecard (순태씨 12-02): 같은 판단 재검토는 처음 판단일 1번만, 판단이 바뀌면 새 건 · 레버리지 ETF는 별도(전체 맞힘 제외) · 평가 기간',()=>{
  const now=Date.parse('2026-12-02T09:16:00+09:00'),A1='2026-11-24T23:00:00+09:00',A2='2026-12-01T07:50:00+09:00';
  const series={'US:QQQ':bars([['2026-11-21',500],['2026-11-28',520],['2026-12-01',530]]),'US:SOXL':bars([['2026-11-21',40],['2026-11-28',48],['2026-12-01',50]]),
    'US:NVDA':bars([['2026-11-21',180],['2026-11-28',175],['2026-12-01',176]]),'US:MSFT':bars([['2026-11-21',480],['2026-11-28',500],['2026-12-01',510]])};
  const e=(t,v,at,name)=>({ticker:t,market:'US',name:name||t,verdict:v,reviewedAt:at});
  // 12-01 파일이 먼저 와도 시각순으로 처리
  const r=S.score([e('SOXL','trim-review',A2,'SOXL (반도체 3배 레버리지)'),e('NVDA','trim-review',A2),e('MSFT','hold-long',A2),e('SOXL','trim-review',A1,'SOXL (반도체 3배 레버리지)'),e('NVDA','wait',A1),e('MSFT','hold-long',A1)],series,now);
  a.equal(r.dup,2,'SOXL·MSFT 재검토 2건 제외');a.equal(r.rows.length,4);
  const soxl=r.rows.filter(x=>x.ticker==='SOXL');a.equal(soxl.length,1);a.equal(soxl[0].baseDate,'2026-11-23','처음 판단일 기준');a.equal(soxl[0].lev,3);
  a.deepEqual(r.rows.filter(x=>x.ticker==='NVDA').map(x=>x.verdict),['wait','trim-review'],'판단 바뀜 = 새 건');
  a.equal(r.groups['trim-review'].n,1,'레버리지는 비중 축소 묶음에서 빠짐');a.equal(r.lev.n,1);a.equal(r.lev.scored,1);a.equal(r.lev.hits,0);
  const tot=Object.values(r.groups).reduce((s,g)=>s+g.scored,0);a.equal(tot,2,'전체 맞힘 = NVDA 축소 + MSFT 장기보유');
  a.deepEqual(r.period,{min:3,max:10,n:2,lt30:2,lt90:2},'실제 종가일 11-28→12-01·11-21→12-01 (CR-SCORE-1)');
  // 이름에 '레버리지'만 있는 국내 ETF도 별도 표시, 같은 시각·같은 판단 중복도 1번
  a.equal(S.isLev({market:'KR',ticker:'122630',name:'KODEX 레버리지'}),true);a.equal(S.isLev({market:'US',ticker:'QQQ',name:'QQQ'}),false);a.equal(S.isLev({market:'US',ticker:'QLD',name:'QLD'}),true);
  const dq=S.dedupe([e('A','wait',A1),e('A','wait',A1),e('A','hold-long',A2),e('A','wait',A2)]);a.equal(dq.entries.length,1,'같은 시각 상충은 새 판단 아님 (CR-SCORE-3)');a.equal(dq.conflicts.length,2);a.equal(dq.dup,1);
  a.equal(S.score([],{},now).period,null);});

// ---- 지피 CR-SCORE-1~3 (2026-12-02 11:30) ----
const E=(t,v,at,m,name)=>({ticker:t,market:m||'US',name:name||t,verdict:v,reviewedAt:at});
test('CR-SCORE-1: 오래된 가격은 실제 기간·지연 표시, 미확정·미래 봉 제외, 지수 같은 날 없으면 미채점',()=>{
  const at='2026-11-24T22:30:00+09:00';
  // 11-23~11-25 종가만 있고 12-31에 계산 → 38일이 아니라 실제 2일, 자료 지연 표시
  let r=S.score([E('001440','buy-review',at,'KR')],{'KR:001440':bars([['2026-11-24',100],['2026-11-25',110]]),'KR:069500':bars([['2026-11-24',100],['2026-11-25',101]])},Date.parse('2026-12-31T10:00:00+09:00'));
  let x=r.rows[0];a.equal(x.days,1);a.equal(x.startDate,'2026-11-24');a.equal(x.lastDate,'2026-11-25');a.equal(x.lag,35);a.equal(x.hit,true);a.deepEqual(r.period,{min:1,max:1,n:1,lt30:1,lt90:1});
  // 장 중(KR 10:00)에는 오늘 봉(미확정)·미래 봉 제외 → 어제 종가가 끝
  r=S.score([E('001440','buy-review',at,'KR')],{'KR:001440':bars([['2026-11-24',100],['2026-12-01',120],['2026-12-02',90],['2026-12-03',80]]),'KR:069500':bars([['2026-11-24',100],['2026-12-01',110],['2026-12-02',100],['2026-12-03',100]])},Date.parse('2026-12-02T10:00:00+09:00'));
  x=r.rows[0];a.equal(x.lastDate,'2026-12-01');a.equal(x.last,120);a.ok(Math.abs(x.excess-10)<1e-9);
  // 장 마감 1시간 뒤(16:40, CR-SCORE-R2-1 확정 여유)에는 오늘 종가 확정 · 15:40은 아직 제외
  r=S.score([E('001440','buy-review',at,'KR')],{'KR:001440':bars([['2026-11-24',100],['2026-12-02',90]]),'KR:069500':bars([['2026-11-24',100],['2026-12-02',100]])},Date.parse('2026-12-02T16:40:00+09:00'));
  a.equal(r.rows[0].lastDate,'2026-12-02');a.equal(r.rows[0].hit,false);
  r=S.score([E('001440','buy-review',at,'KR')],{'KR:001440':bars([['2026-11-24',100],['2026-12-01',110],['2026-12-02',90]]),'KR:069500':bars([['2026-11-24',100],['2026-12-01',100],['2026-12-02',100]])},Date.parse('2026-12-02T15:40:00+09:00'));
  a.equal(r.rows[0].lastDate,'2026-12-01');
  // 지수 한쪽 날짜 불일치 → 수익률은 보이되 미채점(맞힘·평균 제외)
  r=S.score([E('001440','buy-review',at,'KR')],{'KR:001440':bars([['2026-11-24',100],['2026-12-01',120]]),'KR:069500':bars([['2026-11-24',100],['2026-11-28',110]])},Date.parse('2026-12-02T10:00:00+09:00'));
  x=r.rows[0];a.equal(x.status,'ok');a.equal(x.hit,undefined);a.equal(x.excess,undefined);a.match(x.unscored,/2026-12-01/);a.equal(r.groups['buy-review'].scored,0);a.equal(r.groups['buy-review'].nEx,0);a.equal(r.period,null);
  // 휴장일 검토(토요일) → 직전 거래일 종가 기준, 지수도 같은 날
  r=S.score([E('001440','buy-review','2026-11-28T12:00:00+09:00','KR')],{'KR:001440':bars([['2026-11-27',100],['2026-12-01',105]]),'KR:069500':bars([['2026-11-27',100],['2026-12-01',100]])},Date.parse('2026-12-02T10:00:00+09:00'));
  a.equal(r.rows[0].startDate,'2026-11-27');a.equal(r.rows[0].hit,true);
  // 검토일 근처 종가가 10일 넘게 비면 stale(미채점)
  r=S.score([E('001440','buy-review',at,'KR')],{'KR:001440':bars([['2026-11-01',100],['2026-12-01',120]]),'KR:069500':bars([['2026-11-01',100],['2026-12-01',100]])},Date.parse('2026-12-02T10:00:00+09:00'));
  a.equal(r.rows[0].status,'stale');a.equal(r.rows[0].hit,undefined);
});
test('CR-SCORE-1: 30/90일 경계와 오래된 관망·레버리지가 짧은 채점 경고를 지우지 않음',()=>{
  const now=Date.parse('2026-12-02T10:00:00+09:00');
  const days=(d)=>new Date(Date.parse('2026-12-01')-d*86400000).toISOString().slice(0,10);
  const b=(d0)=>bars([[d0,100],['2026-12-01',110]]),q=(d0)=>bars([[d0,100],['2026-12-01',100]]);
  const at=(d)=>d+'T16:00:00+09:00';
  // 실제 기간 29·30·89·90일 일반 채점 + 200일 된 관망 + 200일 된 레버리지
  const series={'KR:000010':b(days(29)),'KR:000020':b(days(30)),'KR:000030':b(days(89)),'KR:000040':b(days(90)),'KR:000050':b(days(200)),'KR:122630':b(days(200)),
    'KR:069500':bars([[days(200),100],[days(90),100],[days(89),100],[days(30),100],[days(29),100],['2026-12-01',100]])};
  const r=S.score([E('000010','buy-review',at(days(29)),'KR'),E('000020','buy-review',at(days(30)),'KR'),E('000030','hold-long',at(days(89)),'KR'),E('000040','hold-long',at(days(90)),'KR'),
    E('000050','wait',at(days(200)),'KR'),E('122630','trim-review',at(days(200)),'KR','KODEX 레버리지')],series,now);
  a.deepEqual(r.period,{min:29,max:90,n:4,lt30:1,lt90:3});a.equal(r.lev.n,1);
});
test('CR-SCORE-2: 레버리지는 가격 없음·새 종가 없음이어도 별도 묶음, 일반 묶음·전체 성적에서 빠짐',()=>{
  const at='2026-11-24T23:00:00+09:00',now=Date.parse('2026-12-02T09:00:00+09:00');
  const series={'US:QQQ':bars([['2026-11-21',100],['2026-12-01',100]]),'US:TQQQ':bars([['2026-11-21',50]]),'US:SPY':bars([['2026-11-21',100],['2026-12-01',103]]),'US:QLD':bars([['2026-11-21',100],['2026-12-01',103]])};
  const r=S.score([E('SOXL','trim-review',at),E('TQQQ','trim-review',at),E('QLD','trim-review',at),E('SPY','trim-review',at)],series,now);
  const by=Object.fromEntries(r.rows.map(x=>[x.ticker,x]));
  a.equal(by.SOXL.status,'no-data');a.equal(by.SOXL.lev,3);a.equal(by.TQQQ.status,'too-early');a.equal(by.TQQQ.lev,3);a.equal(by.QLD.lev,2);a.equal(by.SPY.lev,undefined);
  a.equal(r.lev.n,3);a.equal(r.lev.scored,1);a.equal(r.groups['trim-review'].n,1);a.equal(r.groups['trim-review'].scored,1);a.equal(r.period.n,1);
});
test('CR-SCORE-3: 같은 순간 상충(오프셋 달라도)은 미채점·별도, 입력 순서 무관, 다른 시각 A→B→A는 각각',()=>{
  const now=Date.parse('2026-12-02T09:00:00+09:00');
  const series={'US:QQQ':bars([['2026-11-21',100],['2026-11-26',100],['2026-12-01',100]]),'US:NVDA':bars([['2026-11-21',100],['2026-11-26',90],['2026-12-01',95]])};
  const x=[E('NVDA','wait','2026-11-24T23:00:00+09:00'),E('NVDA','trim-review','2026-11-24T14:00:00Z'),E('NVDA','trim-review','2026-11-24T23:00:00+09:00')];
  const r1=S.score(x,series,now),r2=S.score(x.slice().reverse(),series,now);
  a.deepEqual(r1,r2,'순서 바꿔도 같음');a.equal(r1.conflict,2);a.equal(r1.dup,1);a.equal(r1.rows.filter(z=>z.status==='conflict').length,2);
  a.equal(Object.values(r1.groups).reduce((s,g)=>s+g.n,0),0,'상충은 묶음에 없음');
  // 실제 다른 시각 A→B→A
  const r3=S.score([E('NVDA','wait','2026-11-24T23:00:00+09:00'),E('NVDA','trim-review','2026-11-27T23:00:00+09:00'),E('NVDA','wait','2026-11-29T23:00:00+09:00')],series,now);
  a.equal(r3.rows.length,3);a.equal(r3.conflict,0);a.equal(r3.dup,0);
  // 상충 뒤 같은 판단은 새 건(직전 판단 불명)
  const r4=S.dedupe([E('A','wait','2026-11-24T23:00:00+09:00'),E('A','hold-long','2026-11-24T23:00:00+09:00'),E('A','wait','2026-11-25T23:00:00+09:00')]);a.equal(r4.entries.length,1);a.equal(r4.conflicts.length,2);
});
test('CR-SCORE-R2-1: 수집 시작 시각 기준 컷오프(마감 전 시작·뒤 종료), 같은 날 상충 가격 미채점·같은 값 중복은 하나, 지수 상충은 미채점, 지난 거래일 정상',()=>{
  const at='2026-11-24T22:30:00+09:00';
  // KR: 15:29 시작(첫 묶음 = 미확정 오늘 봉 90), 15:40 종료 → 시작 시각 기준이라 오늘 봉 제외, 어제(12-01) 종가가 끝
  const kr={'KR:001440':bars([['2026-11-24',100],['2026-12-01',120],['2026-12-02',90]]),'KR:069500':bars([['2026-11-24',100],['2026-12-01',110],['2026-12-02',100]])};
  let r=S.score([E('001440','buy-review',at,'KR')],kr,Date.parse('2026-12-02T15:29:00+09:00'));
  a.equal(r.rows[0].lastDate,'2026-12-01');a.equal(r.asOf.KR,'2026-12-01');a.equal(r.rows[0].hit,true);
  // US: 뉴욕 15:50(KST 05:50, 12-02 겨울) 시작 → 12-01 봉 제외
  const us={'US:MSFT':bars([['2026-11-23',100],['2026-11-28',105],['2026-12-01',90]]),'US:QQQ':bars([['2026-11-23',100],['2026-11-28',100],['2026-12-01',100]])};
  r=S.score([E('MSFT','hold-long',at,'US')],us,Date.parse('2026-12-02T05:50:00+09:00'));
  a.equal(r.asOf.US,'2026-11-30');a.equal(r.rows[0].lastDate,'2026-11-28');a.equal(r.rows[0].hit,true);
  // 뉴욕 17:10(KST 07:10) 시작이면 12-01 확정
  r=S.score([E('MSFT','hold-long',at,'US')],us,Date.parse('2026-12-02T07:10:00+09:00'));a.equal(r.rows[0].lastDate,'2026-12-01');a.equal(r.rows[0].hit,false);
  // 같은 날 다른 가격(캐시 미확정 혼재) → 어느 쪽도 고르지 않고 미채점, 입력 순서 무관
  for(const order of [[['2026-12-01',120],['2026-12-01',121]],[['2026-12-01',121],['2026-12-01',120]]]){
    const b=S.cleanBars({bars:bars([['2026-11-24',100],...order])});a.equal(b.length,2);a.equal(b[1].x,true);a.equal(b[1].c,null);
    r=S.score([E('001440','buy-review',at,'KR')],{'KR:001440':b,'KR:069500':kr['KR:069500']},Date.parse('2026-12-02T10:00:00+09:00'));
    a.equal(r.rows[0].status,'price-conflict');a.match(r.rows[0].reason,/2026-12-01/);a.equal(r.rows[0].hit,undefined);a.equal(r.groups['buy-review'].scored,0);a.equal(r.period,null);
  }
  // 검토일 기준 봉 상충도 미채점
  let b=S.cleanBars({bars:bars([['2026-11-24',100],['2026-11-24',99],['2026-12-01',120]])});
  r=S.score([E('001440','buy-review',at,'KR')],{'KR:001440':b,'KR:069500':kr['KR:069500']},Date.parse('2026-12-02T10:00:00+09:00'));a.equal(r.rows[0].status,'price-conflict');a.match(r.rows[0].reason,/2026-11-24/);
  // 같은 값 중복은 하나로(정상 채점)
  b=S.cleanBars({bars:bars([['2026-12-01',120],['2026-11-24',100],['2026-12-01',120]])});a.deepEqual(b,[{d:'2026-11-24',c:100},{d:'2026-12-01',c:120}]);
  r=S.score([E('001440','buy-review',at,'KR')],{'KR:001440':b,'KR:069500':kr['KR:069500']},Date.parse('2026-12-02T10:00:00+09:00'));a.equal(r.rows[0].status,'ok');a.equal(r.rows[0].hit,true);
  // 지수 같은 날 상충 → 수익률은 보이되 미채점
  const bb=S.cleanBars({bars:bars([['2026-11-24',100],['2026-12-01',110],['2026-12-01',111]])});
  r=S.score([E('001440','buy-review',at,'KR')],{'KR:001440':kr['KR:001440'],'KR:069500':bb},Date.parse('2026-12-02T10:00:00+09:00'));
  a.equal(r.rows[0].status,'ok');a.equal(r.rows[0].hit,undefined);a.equal(r.rows[0].excess,undefined);a.match(r.rows[0].unscored,/지수 가격이 서로 달라/);a.equal(r.groups['buy-review'].nEx,0);
  // 실전 검증: 지수 상충이면 초과수익 없음(NaN이 평균에 섞이지 않음)
  const tr=S.trialScore([{id:'trial-a',market:'KR',ticker:'001440',date:'2026-11-24',qty:1,price:100}],{'KR:001440':kr['KR:001440'],'KR:069500':bb},[]);
  a.equal(tr.rows[0].excess,undefined);a.ok(Number.isNaN(tr.avgExcess));
  // run(): 수집 전에 잡은 시작 시각(t0)으로 채점(끝난 시각 Date.now() 아님)
  const src=fs.readFileSync(path.join(__dirname,'../has/scorecard.js'),'utf8');a.match(src,/var t0 = Date\.now\(\);[^\n]*\n\s*loadEntries\(\)/);a.match(src,/score\(entries, series, t0\)/);a.doesNotMatch(src,/score\(entries, series, Date\.now\(\)\)/);
});
