import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function fixture(){
 const d=Date.UTC(2026,11,18)/86400000;
 let now=new Date(2026,11,18,12).getTime();
 const item={kind:'mistake',id:8,text:'chasing entries',at:d-14,days:[d,d-1],kept:[d-1,d-3],works:'review the checklist'};
 const record={items:[item]};
 const c=Coach.create({u:'practice',now:()=>now,store:()=>({
  getItem:()=>JSON.stringify(record),setItem:()=>assert.fail('practice must not write to memory')
 })});
 return {d,item,record,c,tick:ms=>now+=ms,ask(q){c.heard(q);return c.turn(q)?.text||'';}};
}

test('distinguishes a saved tactic from evidence of its use',()=>{
 const f=fixture();
 f.ask('practice plan for mistake 1');
 assert.match(f.ask('why that one?'),/18 Dec.*review the checklist.*whether you used it/s);
 assert.match(f.ask('how do you know?'),/Excluded conflicting reports — 17 Dec/);
 const comparison=f.ask('compare those two');
 assert.match(comparison,/18 Dec.*reported a slip.*15 Dec.*avoided the pattern/s);
 assert.doesNotMatch(comparison,/17 Dec/);
});
test('an alternate drill changes the rationale and the reflection prompts',()=>{
 const f=fixture();
 f.ask('next step for mistake 1');
 assert.match(f.ask('something else'),/visible reminder/);
 assert.match(f.ask('why?'),/pause point/);
 assert.match(f.ask('walk me through it'),/last decision/);
 assert.match(f.ask('next question'),/reminder have been visible/);
 assert.match(f.ask('end reflection'),/No report was added/);
 assert.doesNotMatch(f.ask('next question'),/Reflection/);
});
test('step through and revisit questions without saving reports',()=>{
 const f=fixture();
 f.ask('practice drill for mistake 1');
 const first=f.ask('guide me');
 assert.match(first,/Reflection 1 of 3/);
 assert.match(f.ask('next'),/review the checklist/);
 assert.match(f.ask('repeat'),/Reflection 2 of 3/);
 assert.match(f.ask('previous question'),/Reflection 1 of 3/);
 f.ask('next');
 assert.match(f.ask('next'),/Reflection 3 of 3/);
 assert.match(f.ask('next'),/Reflection complete/);
});
test('missing and contradictory reports lead to different questions',()=>{
 const f=fixture();
 f.item.kept.push(f.d);
 f.ask('next step for mistake 1');
 assert.match(f.ask('show me'),/conflicting marks/);
 assert.match(f.ask('guide me'),/Which event on 18 Dec/);
 f.item.kept=[]; f.item.days=[];
 f.ask('next step for mistake 1');
 assert.match(f.ask('why'),/no clear outcome/);
 assert.match(f.ask('guide me'),/clear success/);
});
test('single-sided evidence never invents a comparison or a missed day',()=>{
 const f=fixture();
 f.item.kind='goal'; f.item.text='write a journal entry'; f.item.days=[];
 f.ask('next step for goal 1');
 assert.match(f.ask('compare them'),/17 Dec.*met the goal.*No opposite outcome/);
 assert.match(f.ask('give me an alternative'),/smallest part/);
});
test('turns and evidence do not renew the original time limit',()=>{
 const f=fixture();
 f.ask('next step for mistake 1');
 f.tick(90000);
 f.ask('walk me through it');
 f.ask('how do you know');
 f.tick(30000);
 assert.match(f.ask('next question'),/changed or expired/);
});
test('changed memory, pause, release and unrelated topics invalidate reflection',()=>{
 for(const change of [f=>f.item.works='private replacement',f=>f.record.paused=true,f=>f.c.release(),f=>f.ask('what is gold')]){
  const f=fixture();
  f.ask('next step for mistake 1');
  f.ask('guide me');
  change(f);
  assert.doesNotMatch(f.ask('next question'),/Reflection|private replacement|review the checklist/);
 }
});
test('claim reflection navigation only while the guided questions are active',()=>{
 const f=fixture();
 assert.equal(f.c.ownsPractice('go back'),false);
 f.ask('practice plan for mistake 1');
 assert.equal(f.c.ownsPractice('walk me through it'),true);
 f.c.heard('walk me through it');
 assert.match(f.c.practiceFollowup('walk me through it').text,/Reflection 1/);
 assert.equal(f.c.ownsPractice('next'),true);
 f.c.heard('next');
 assert.match(f.c.practiceFollowup('next').text,/Reflection 2/);
 assert.equal(f.c.ownsPractice('go back'),true);
 f.c.heard('go back');
 assert.match(f.c.practiceFollowup('go back').text,/Reflection 1/);
 f.c.heard('end reflection');
 assert.match(f.c.practiceFollowup('end reflection').text,/ended/);
 assert.equal(f.c.ownsPractice('go back'),false);
});
