import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function fixture(){
 const p=historyPage();
 p.state.layout=2;
 p.reads=0;
 p.cx.bars=()=>{p.reads++;return p.bars;};
 p.say=async(q,pattern)=>{
  const route=tasks.chartRequest(q,p.env);
  assert.equal(route.owns(),true,q);
  const answer=await tasks.run(route.review(),p.env);
  assert.match(answer.text,pattern,q);
  return answer;
 };
 await p.say('how close are we to a supply retest on gold?',/Supply 12 to 15/);
 return p;
}
test('read back a finished scan and correct two fields without resampling or switching panels',async()=>{
 const p=await fixture();
 await p.say('what did you hear for the scan?',/Checked panel 1.*1h.*quick supply review/);
 await p.say('no, I meant silver, actually fifteen minutes',/Requested panel 1.*15m.*Change the market and timeframe/);
 await p.say('what changed in the scan request?',/Market xau → xag.*Interval 1h → 15m/);
 await p.say('I meant panel number two',/panel 2.*15m/);
 assert.equal(p.reads,1);
 assert.equal(p.state.activeChart,1);
 assert.equal(p.state.market,'xau');
 assert.equal(p.state.frame,'1h');
 assert.deepEqual(p.layers,[]);
});
test('questions do not change the target and corrections preserve checklist scope',async()=>{
 const p=await fixture();
 await p.say('what if I meant silver',/Would use.*No scan or request changed/);
 await p.say('which chart did you check?',/Checked panel 1/);
 await p.say('I meant silver fifteen minutes on panel two',/Requested panel 2.*15m/);
 await p.say('use the active market',/Market xag → xau/);
 await p.say('use the active panel？',/Would use panel 1/);
 await p.say('read back the scan target',/Requested panel 2.*15m/);
 await p.say('restore the original scan target',/active chart matches/);
 assert.equal(p.reads,1);
 const answer=await p.say('resume the scan',/Supply 12 to 15/);
 assert.doesNotMatch(answer.text,/Demand 5 to 8/);
 assert.equal(p.reads,2);
});
test('undo and redo retain original timeout, invalidate queued turns and drop redo on branching',async()=>{
 const p=await fixture();
 await p.say('I meant panel two',/Requested panel 2/);
 const old=tasks.setupReviewTurn('resume the scan',p.env);
 await p.say('I meant fifteen minutes',/15m/);
 await p.say('undo scan correction',/Requested panel 2.*1h/);
 assert.equal((await tasks.run(old,p.env)).ok,false);
 await p.say('redo scan correction',/Requested panel 2.*15m/);
 await p.say('undo scan correction',/Requested panel 2.*1h/);
 await p.say('remove the panel restriction',/Panel 2 → any/);
 await p.say('redo scan correction',/no scan correction/);
 p.setNow(121000);
 await p.say('resume the scan',/expired/);
 assert.equal(p.reads,1);
});
test('reject mismatched fields, mixed actions, changed contexts and delayed redirection',async()=>{
 const p=await fixture();
 await p.say('I meant the interval gold',/named field/);
 for(const q of ['I meant gold then buy','I meant silver and draw a line','I meant both panels and place an order'])
  assert.notEqual(tasks.setupReviewTurn(q,p.env)?.[0]?.kind,'opportunityReply',q);
 const queued=tasks.setupReviewTurn('I meant silver',p.env);
 await p.ask('what if the high was 13?');
 assert.equal((await tasks.run(queued,p.env)).ok,false);
 await p.ask('back to the real candle');
 p.setNow(31000);
 await p.say('I meant panel two',/expired/);
 assert.deepEqual(p.layers,[]);
});
