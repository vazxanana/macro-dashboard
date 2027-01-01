import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function fixture(kind='goal'){
  let clock=new Date(2026,11,29,12).getTime();
  const d=Date.UTC(2026,11,29)/86400000;
  const item={id:7,kind,text:kind==='goal'?'write a journal entry':'skip my checklist',
    at:d-10,days:[d-7,d-1],kept:[d-10,d-9,d-8,d-6,d-5,d-4,d-3,d-2]};
  const record={items:[item],paused:false};
  const coach=Coach.create({u:'coverage',now:()=>clock,store:()=>({
    getItem:()=>JSON.stringify(record),setItem:()=>assert.fail('no coaching write during sensitivity review')
  })});
  return {item,record,d,tick:ms=>clock+=ms,ask:q=>{
    coach.heard(q);
    const result=coach.turn(q);
    assert.equal(result?.private,true,q);
    return result.text;
  }};
}
test('distinguish observed comparison from a hypothetical reversal',()=>{
  const {ask}=fixture();
  assert.match(ask('show my baseline for goal 1'),/higher/);
  assert.match(ask('could missing days change that?'),/6 of 7 clear.*5 to 6 of 7.*lower to higher.*1 individual date/s);
  assert.match(ask('show pivotal dates'),/today, still open.*If met.*6 of 7 recent.*higher.*If missed.*5 of 7 recent.*lower/s);
  assert.match(ask('next baseline gap'),/selection is unchanged/);
});
test('earlier conflicts and recent missing dates are separate, and summary keeps cursor',()=>{
  const {item,d,ask}=fixture('mistake');
  item.days.push(d-8,d-8);
  ask('show my baseline for mistake 1');
  assert.match(ask('review baseline gaps'),/date 1 of 2.*still too few/s);
  ask('show baseline coverage');
  assert.match(ask('next baseline gap'),/Earlier.*conflicting.*If avoided.*If happened.*meet the minimum/s);
  assert.match(ask('review baseline conflicts'),/conflicting.*date 1 of 1/s);
  assert.match(ask('show unreported baseline dates'),/unreported.*date 1 of 1/s);
});
test('tracking age and robust results constrain conclusions',()=>{
  const {item,d,ask}=fixture();
  item.at=d-6;
  ask('show baseline for goal 1');
  assert.match(ask('show baseline limits'),/No earlier tracking dates/);
  item.at=d-9;
  ask('show baseline for goal 1');
  assert.match(ask('show baseline limits'),/too short/);
  item.at=d-10;
  item.kept=item.kept.filter(x=>x>=d-6);
  item.days.push(d-10,d-9,d-8);
  ask('show baseline for goal 1');
  assert.match(ask('how reliable is my baseline?'),/Every complete scenario.*higher/);
  assert.match(ask('show pivotal dates'),/No dates in that group/);
});
test('stale date selection cannot disclose changed or paused reports',()=>{
  for(const mutate of [f=>f.item.days.push(f.d),f=>f.tick(600000),f=>f.record.paused=true]){
    const f=fixture();
    f.ask('show baseline for goal 1');
    f.ask('review baseline gaps');
    mutate(f);
    assert.match(f.ask('first baseline gap'),/Choose a current number|paused/);
  }
});
