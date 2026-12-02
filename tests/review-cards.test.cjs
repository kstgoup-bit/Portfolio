'use strict';
const test=require('node:test'),a=require('node:assert/strict'),R=require('../has/review-cards.js'),fs=require('node:fs'),path=require('node:path');
test('review cards: published latest.json validates; bad cards and non-https links are dropped',()=>{
  const doc=JSON.parse(fs.readFileSync(path.join(__dirname,'../reviews/latest.json'),'utf8'));const v=R.validate(doc);
  a.ok(v);a.equal(v.cards.length,doc.cards.length);a.match(v.notice,/투자 자문이 아닙니다/);
  const bad=JSON.parse(JSON.stringify(doc));bad.cards[0].verdict='strong-buy';bad.cards[1].sources=[{title:'x',url:'http://x.invalid'}];bad.cards[2].headline='';
  a.equal(R.validate(bad).cards.length,doc.cards.length-3);
  a.equal(R.validate({v:2}),null);a.equal(R.validate(Object.assign({},doc,{notice:''})),null);
});
test('review cards: holdings-latest.json validates with all verdict kinds known',()=>{
  const doc=JSON.parse(fs.readFileSync(path.join(__dirname,'../reviews/holdings-latest.json'),'utf8'));const v=R.validate(doc);
  a.ok(v);a.equal(v.cards.length,doc.cards.length);a.ok(v.cards.some(c=>c.verdict==='trim-review'));a.match(v.notice,/투자 자문이 아닙니다/);
});
test('review cards: buy-review cards carry priority rank and post-buy watch criteria',()=>{
  const v=R.validate(JSON.parse(fs.readFileSync(path.join(__dirname,'../reviews/latest.json'),'utf8')));
  const buys=v.cards.filter(c=>c.verdict==='buy-review');a.ok(buys.length);for(const c of buys){a.ok(Number.isInteger(c.rank));a.ok(c.watch.length>=2);}
  a.deepEqual(buys.map(c=>c.rank).sort((x,y)=>x-y),buys.map((_,i)=>i+1)); // 1..n 연속·중복 없음(곡소리 카드 신설·제외로 개수는 바뀜, 2026-12-03)
});
test('review cards: US fear review (fear-us-latest.json) validates, all US, ranked buys have watch criteria, listed in index',()=>{
  const doc=JSON.parse(fs.readFileSync(path.join(__dirname,'../reviews/fear-us-latest.json'),'utf8'));const v=R.validate(doc);
  a.ok(v);a.equal(v.cards.length,doc.cards.length);a.ok(v.cards.length>=1&&v.cards.length<=10);a.ok(v.cards.every(c=>c.market==='US'));
  const buys=v.cards.filter(c=>c.verdict==='buy-review');a.ok(buys.length>0&&buys.every(c=>c.rank&&c.watch&&c.watch.length));
  a.match(v.notice,/투자 자문이 아닙니다/);
  const ix=JSON.parse(fs.readFileSync(path.join(__dirname,'../reviews/index.json'),'utf8'));a.ok(ix.files.includes('fear-us-20261125.json'));
  // 2026-12-03 순태씨 '1번': 판단 변경 없는 날도 곡소리 날짜 파일을 새로 만들고 latest를 갱신(index에는 판단이 바뀐 날만). latest는 어느 한 날짜 파일과 같아야 함.
  a.ok(sameAsDated('fear-us-latest.json',/^fear-us-\d{8}(-\d{4})?\.json$/));
});
function sameAsDated(latest,re){const dir=path.join(__dirname,'../reviews'),body=fs.readFileSync(path.join(dir,latest),'utf8');return fs.readdirSync(dir).filter(f=>re.test(f)).some(f=>fs.readFileSync(path.join(dir,f),'utf8')===body);}
test('review cards: 곡소리·보유 latest 파일은 각각 어느 한 날짜 파일과 같음(과거 날짜 파일은 고치지 않고 새로 만듦)',()=>{
  a.ok(sameAsDated('latest.json',/^fear-\d{8}(-\d{4})?\.json$/),'latest.json');
  a.ok(sameAsDated('fear-us-latest.json',/^fear-us-\d{8}(-\d{4})?\.json$/),'fear-us-latest.json');
  a.ok(sameAsDated('holdings-latest.json',/^holdings-\d{8}(-\d{4})?\.json$/),'holdings-latest.json');
  const ix=JSON.parse(fs.readFileSync(path.join(__dirname,'../reviews/index.json'),'utf8'));for(const f of ix.files)a.ok(fs.existsSync(path.join(__dirname,'../reviews',f)),f);
});
