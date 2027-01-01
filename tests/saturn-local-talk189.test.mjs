import test from 'node:test';
import assert from 'node:assert/strict';
import talk from '../assets/saturn-talk.js';

function fixture(){
 let time=1000,care=false;
 const t=talk.create({now:()=>time,store:{
  getItem(key){assert.equal(key,'aureum.saturn.care');return care?JSON.stringify({left:3,at:time}):null;},
  setItem(){assert.fail('an example is not a report');}
 },desk:new Proxy({},{get(){assert.fail('an example never reads the chart');}})});
 const ask=q=>{t.hear();return t.instant(q);};
 return {t,ask,advance:ms=>time+=ms,hold:()=>care=true};
}
test('a measurable goal can become a habit, with a cue, evidence and a smaller version',()=>{
 const {ask}=fixture();
 assert.match(ask('Could you help me set a measurable goal?'),/Goal example.*one observation/);
 assert.match(ask('turn that into a habit'),/Habit example.*finish a session.*expected/);
 assert.match(ask('what is the cue?'),/finish a session/);
 assert.match(ask('how do I check it?'),/dated note.*unknown.*haven’t logged/);
 assert.match(ask('make it smaller'),/write one word/);
 assert.match(ask('how do I measure progress?'),/one word.*small step only/);
 assert.match(ask('show the full version'),/expected and what I saw/);
});
test('an ordinary exchange can lead to an example without becoming a memory request',()=>{
 const {ask}=fixture();
 ask('hello');
 assert.match(ask('what can you help me with?'),/goal example/);
 assert.match(ask('a goal example'),/Goal example/);
 assert.match(ask('how would I word that?'),/My goal is to write.*confirming.*Nothing saved/);
 assert.equal(ask('save it'),null);
});
test('repeated mistake guidance explains the evidence needed before assuming recurrence',()=>{
 const {ask}=fixture();
 assert.match(ask('How can I stop repeating the same mistake?'),/Mistake example/);
 assert.match(ask('the checklist example'),/skipping the opening checklist/);
 assert.match(ask('how do I spot a pattern?'),/different days.*each day once.*missing or conflicting.*show my mistake patterns/);
 assert.match(ask('what if it keeps happening?'),/another day you avoided it.*open my workspace/);
 assert.match(ask('what if I forget?'),/keyboard.*first item/);
 assert.match(ask('how can I save that?'),/My mistake is skipping.*Nothing saved/);
 assert.match(ask('is that about me?'),/generic checklist.*personal reports/);
});
test('navigate fixed examples without forgetting the smaller version or the chosen subject',()=>{
 const {ask}=fixture();
 ask('help me build a habit');
 assert.match(ask('list the examples'),/journal.*checklist.*focus/);
 ask('I only have a minute');
 assert.match(ask('next example'),/Habit example.*first item/);
 assert.match(ask('another example'),/close one distracting tab/);
 assert.match(ask('what’s the difference?'),/finish one review.*close one distracting tab/);
 assert.match(ask('put it together'),/First step.*resume/);
 assert.match(ask('previous example'),/first item/);
 assert.match(ask('how do I save it?'),/My habit is when I open my workspace/);
 assert.match(ask('end the example'),/Nothing was logged/);
 assert.equal(ask('make it smaller'),null);
});
test('real coach, replay, safety and mixed instructions are left to their normal handlers',()=>{
 for(const q of ['my goal is to review my notes','I keep chasing entries','I missed a day',
  'record that','yes','remember this','show my mistake patterns','forget my goals','repeat that',
  'skip this step','what if I forget and buy gold','make it smaller and save it','I feel hopeless']){
  const {ask}=fixture();ask('help me set a goal');assert.equal(ask(q),null,q);
 }
 const {ask,hold}=fixture();ask('help me set a goal');hold();
 assert.equal(ask('give me another example'),null);
});
test('example context expires without renewal and clears on reset or interruption',()=>{
 const f=fixture();f.ask('how do I form a habit?');
 f.advance(119999);
 assert.match(f.ask('turn this into a goal'),/Goal example/);
 f.advance(1);assert.equal(f.ask('what counts as evidence?'),null);
 f.ask('help me build a habit');f.t.reset();
 assert.equal(f.ask('how do I save it?'),null);
 f.ask('help me set a goal');f.t.hear();
 assert.equal(f.ask('what if I forget?'),null);
});
