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
test('recall independent fields without discarding newer corrections',async()=>{
 const p=await fixture();
 await p.say('I meant silver',/xau → xag/);
 await p.say('I meant panel two',/panel 2/);
 await p.say('I meant fifteen minutes',/15m/);
 await p.say('how did the market change?',/Market xau → xag/);
 await p.say('undo just the market change',/Requested panel 2.*15m.*Market xag → xau/);
 await p.say('restore my original panel and previous interval',/panel 1.*1h.*active chart matches/);
 await p.say('undo scan correction',/panel 2.*15m/);
 await p.say('restore my original timeframe but keep the current panel?',/Would use panel 2.*1h/);
 await p.say('read back the scan target',/panel 2.*15m/);
 assert.equal(p.reads,1);
});
test('find a matching earlier scan and review an old request without resampling',async()=>{
 const p=await fixture();
 await p.say('I meant silver',/xag/);
 await p.say('I meant panel two',/panel 2/);
 await p.say('show my scan history',/1 edit ago.*2 edits ago.*Market xau → xag/s);
 const result=await p.say('which earlier scan target matches this chart?',/2 edits ago/);
 assert.doesNotMatch(result.text,/1 edit ago/);
 await p.say('preview the scan target from two edits ago',/Would use panel 1.*active chart matches/);
 await p.say('compare this scan with the scan target from one edit ago',/Panel 2 → 1/);
 await p.say('restore the scan target from two edits ago',/Requested panel 1.*active chart matches/);
 assert.equal(p.reads,1);
 assert.deepEqual(p.layers,[]);
});
test('unavailable history, conflicts and stale requests leave edits intact',async()=>{
 const p=await fixture();
 await p.say('I meant silver',/xag/);
 await p.say('restore original market and previous panel',/No previous panel/);
 await p.say('use original market and active symbol',/one source/);
 await p.say('restore the scan target from three edits ago',/Only 1/);
 const old=tasks.setupReviewTurn('undo the market correction',p.env);
 await p.say('I meant panel two',/panel 2/);
 assert.equal((await tasks.run(old,p.env)).ok,false);
 p.setNow(120000);
 await p.say('restore original panel and active interval',/within 1 second\./);
 p.setNow(121000);
 await p.say('show scan history',/expired/);
});
