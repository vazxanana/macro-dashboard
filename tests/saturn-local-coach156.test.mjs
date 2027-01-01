import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function fixture(kind='goal'){
  let clock=new Date(2026,11,29,12).getTime();
  const d=Date.UTC(2026,11,29)/86400000;
  const item={id:7,kind,text:kind==='goal'?'write a journal entry':'skip my checklist',
    works:'open my notebook',at:d-10,days:[d-7,d-1,d-2],kept:[d-8,d-3,d-2,d]};
  const record={items:[item],paused:false};
  const coach=Coach.create({u:'trial',now:()=>clock,store:()=>({
    getItem:()=>JSON.stringify(record),setItem:()=>assert.fail('no write during tactic review')
  })});
  return {item,record,d,coach,tick:ms=>clock+=ms,ask:q=>{
    assert.ok(coach.ownsPractice(q),q);
    coach.heard(q);
    const result=coach.practiceFollowup(q);
    assert.equal(result?.private,true,q);
    return result.text;
  }};
}
test('separate clear goal outcomes from user-reported use, without treating silence as a skip',()=>{
  const {ask}=fixture();
  assert.match(ask('review my tactic for goal one'),/open my notebook.*Day 1 of 5.*today, still open.*unknown/s);
  assert.match(ask('I used it?'),/No answer changed/);
  assert.match(ask('I used it'),/Temporary only.*tactic used/);
  assert.match(ask('next tactic day'),/28 Dec.*missed/);
  ask('I skipped it');
  assert.match(ask('show tactic results'),/used • 1 of 1 met, skipped • 0 of 1 met.*3 unanswered/);
  assert.match(ask('show tactic gaps'),/Missing reports.*Conflicting reports • 27 Dec/s);
  assert.match(ask('review tactic date 2026-12-27'),/unchanged/);
  assert.match(ask('show unanswered days'),/Day 1 of 3.*26 Dec/);
});
test('compare explicitly reported examples by weekday and keep the selected day separate',()=>{
  const {ask}=fixture('mistake');
  ask('review tactic for mistake 1');
  ask('I tried it');
  ask('next tactic day');
  ask('I skipped it');
  ask('select tactic day 2026-12-22');
  ask('I skipped it');
  assert.match(ask('compare tactic days'),/Pair 1 of 2.*same weekday.*avoided.*happened/s);
  assert.match(ask('next tactic pair'),/different weekdays/);
  assert.match(ask('current tactic day'),/22 Dec/);
  ask('actually, I used it');
  assert.match(ask('plan my next attempt'),/22 Dec.*what got in the way.*open my notebook/is);
});
test('correct temporary answers without editing reports or retaining abandoned branches',()=>{
  const {ask,coach}=fixture();
  ask('check saved tactic for goal 1');
  ask('I used it');
  ask('last tactic day');
  assert.match(ask('undo tactic answer'),/29 Dec.*unknown/);
  assert.match(ask('redo tactic answer'),/29 Dec.*used/);
  ask('undo tactic answer');
  ask('I skipped it');
  assert.match(ask('redo tactic answer'),/No tactic answer/);
  ask('not sure');
  assert.match(ask('show tactic results'),/5 unanswered/);
  ask('close tactic review');
  assert.equal(coach.ownsPractice('I used it'),false);
});
test('expiry, changed records, pause and interruptions end the private review',()=>{
  for(const change of [x=>x.tick(120000),x=>x.item.works='new cue',x=>x.record.paused=true]){
    const f=fixture();f.ask('review tactic for goal 1');change(f);
    assert.match(f.ask('I used it'),/expired|paused/);
  }
  const f=fixture();f.ask('review tactic for goal 1');
  f.coach.heard('gold price');
  assert.equal(f.coach.ownsPractice('I used it'),false);
  f.ask('review tactic for goal 1');f.coach.release();
  assert.equal(f.coach.ownsPractice('I skipped it'),false);
});
