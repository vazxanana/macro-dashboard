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
test('next-day use does not bridge a missing date or assume a skip',()=>{
 const {ask}=fixture();
 ask('review my tactic for goal one');
 assert.match(ask('did I use it after a setback?'),/2 next calendar days.*0 used, 0 skipped, 1 unanswered, 1 missing.*0 to 1.*Today is still open/s);
 assert.match(ask('first missing follow-up day'),/22 Dec.*23 Dec.*missing report/);
 assert.match(ask('select the follow-up day'),/Only clear reports/);
 assert.match(ask('I used it'),/No answer changed/);
 assert.match(ask('why was that day excluded?'),/No outcome was recorded/);
 assert.match(ask('select the preceding day'),/Selected 22 Dec/);
 ask('I tried it');
 assert.match(ask('show follow-up coverage'),/0 used, 0 skipped, 1 unanswered/);
});
test('success review leaves today open and conflicts outside the denominator',()=>{
 const {ask}=fixture('mistake');
 ask('review tactic for mistake 1');
 assert.match(ask('review tactic use after a success'),/After “avoided”.*2 next calendar days.*1 conflicting.*no following day yet/s);
 assert.match(ask('first conflicting follow-up day'),/26 Dec.*27 Dec.*conflicting/);
 assert.match(ask('why was that day excluded?'),/Both outcomes/);
 assert.match(ask('first clear follow-up day'),/22 Dec.*happened/);
 ask('select the follow-up day');ask('I used it');
 assert.match(ask('rehearse that follow-up'),/still reported “happened”.*open my notebook/s);
 assert.match(ask('compare follow-up outcomes'),/Used.*0 of 1 avoided.*both groups/s);
});
test('navigate by date and recompute after temporary answers and undo',()=>{
 const {ask,item,d}=fixture();
 item.days=[d-4,d-3,d-1];item.kept=[d-2,d];
 ask('review my tactic for goal one');ask('did I try it after a miss?');
 ask('first unanswered follow-up day');ask('select the follow-up day');ask('I used it');
 assert.match(ask('next follow-up day'),/26 Dec.*27 Dec/);
 ask('select the follow-up day');ask('I skipped it');
 assert.match(ask('compare follow-up outcomes'),/Used.*1 of 1 met.*Skipped.*1 of 1 met/s);
 ask('undo tactic answer');
 assert.match(ask('show follow-up coverage'),/1 used, 0 skipped, 2 unanswered/);
 assert.match(ask('next unanswered follow-up day'),/25 Dec.*26 Dec/);
 assert.match(ask('next follow-up day'),/selection is unchanged/);
});
test('follow-up inspection cannot extend the original deadline or ignore an edited record',()=>{
 for(const mutate of [f=>f.tick(120000),f=>f.item.works='changed']){
  const f=fixture();f.ask('review tactic for goal 1');f.ask('show tactic use after a slip');
  f.ask('first follow-up day');mutate(f);
  assert.match(f.ask('rehearse that follow-up'),/expired or your record changed/);
 }
});
