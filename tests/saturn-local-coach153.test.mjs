import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function fixture(kind='mistake'){
  let clock=new Date(2026,11,29,12).getTime();
  const date=n=>Date.UTC(2026,11,n)/86400000;
  const item={id:4,kind,text:kind==='mistake'?'chasing price':'write my journal',works:'read the checklist',
    at:date(18),days:[19,20,22,23,24,27,28].map(date),kept:[18,21,25,26,29].map(date)};
  const record={items:[item],paused:false};
  const coach=Coach.create({u:'streak',now:()=>clock,store:()=>({
    getItem:()=>JSON.stringify(record),setItem:()=>assert.fail('a review must not save')
  })});
  return {item,record,date,tick:ms=>clock+=ms,ask:q=>{
    coach.heard(q);
    const result=coach.turn(q);
    assert.equal(result?.private,true,q);
    return result.text;
  }};
}

test('compare exact streak lengths with one observation per run at each length',()=>{
  const {ask}=fixture();
  assert.match(ask('show streak outcomes for mistake one'),/After 2 slips · recovered 1 of 2 times \(1 excluded\)/);
  assert.match(ask('what happened after two slips?'),/19 Dec to 20 Dec → 21 Dec avoided.*22 Dec to 23 Dec → 24 Dec slip/s);
  const compare=ask('compare opposite outcomes');
  assert.match(compare,/21 Dec compared with 24 Dec/);
  assert.match(compare,/read the checklist/);
  assert.doesNotMatch(compare,/29 Dec/);
});

test('compare the latest known run through yesterday without counting today',()=>{
  const {ask}=fixture('goal');
  ask('show streaks for goal 1');
  assert.match(ask('have I been here before?'),/Through yesterday · 2 misses.*29 Dec today excluded/s);
  assert.match(ask('what about after two days on track?'),/stayed on track 0 of 1 times.*27 Dec missed \(setback\)/s);
  assert.match(ask('use seven day windows'),/After 2 days on track/);
  assert.match(ask('what can I try at that point?'),/I need both outcomes.*read the checklist/s);
});

test('gaps and conflicts interrupt confirmed runs even if reporting resumes',()=>{
  const {ask,item,date}=fixture();
  item.kept.push(date(23));
  item.days=item.days.filter(x=>x!==date(27));
  ask('compare next-day results by streak length for mistake 1');
  const missed=ask('show excluded streak outcomes');
  assert.match(missed,/22 Dec → 23 Dec conflicting/);
  assert.match(missed,/26 Dec → 27 Dec missing/);
  assert.match(missed,/Unknown streak length on .*24 Dec.*28 Dec/);
  assert.match(ask('compare my current streak'),/cannot establish/);
});

test('a change of evidence, expiry or pause stops the follow-up',()=>{
  for(const change of [f=>f.tick(600000),f=>f.item.kept.pop(),f=>f.record.paused=true]){
    const f=fixture();
    f.ask('show streak outcomes for mistake 1');
    change(f);
    assert.match(f.ask('show excluded streak outcomes'),/selection changed|memory is paused/);
  }
});
