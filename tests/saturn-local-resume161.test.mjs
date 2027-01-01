import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function waiting(){
 const p=historyPage();
 p.state.layout=2;
 p.reads=0;
 p.cx.bars=()=>{p.reads++;return p.bars;};
 p.say=async(q,re)=>{
   const req=tasks.chartRequest(q,p.env);
   assert.equal(req.owns(),true,q);
   const reply=await tasks.run(req.review(),p.env);
   assert.match(reply.text,re,q);
   return reply;
 };
 await p.say('show a trade opportunity on panel number two, gold one hour and explain why',/Select the requested chart.*resume the scan/);
 assert.equal(p.reads,0);
 return p;
}
test('a deliberate switch resumes the detailed review on the intended chart only',async()=>{
 const p=await waiting();
 await p.say('which chart did I ask for?',/panel 2.*1h.*Change the panel/);
 await p.say('resume the scan',/No chart was switched or scanned/);
 assert.equal(p.reads,0);
 p.state.activeChart=2;
 await p.say('is this the right chart now?',/active chart matches/);
 assert.equal(p.reads,0);
 await p.say('okay, I switched, scan it now',/Panel 2.*Passed approach.*Failed touch/s);
 assert.equal(tasks.setupReviewTurn('resume the scan',p.env),null);
 assert.deepEqual(p.layers,[]);
});
test('patch one field without dropping the requested panel, then choose the current chart explicitly',async()=>{
 const p=await waiting();
 await p.say('I meant fifteen minutes',/panel 2.*15m.*panel and timeframe/);
 await p.say('use gold one hour instead?',/Would use panel 2.*1h/);
 await p.say('repeat the scan request',/panel 2.*15m/);
 await p.say('I meant panel one',/panel 1.*15m.*Change the timeframe/);
 assert.equal(p.reads,0);
 await p.say('use this chart instead',/Panel 1.*Passed approach/s);
});
test('reject outdated replies, mixed commands and corrected targets that exceed the original deadline',async()=>{
 const p=await waiting(),old=tasks.setupReviewTurn('resume the scan',p.env);
 p.setNow(119000);
 await p.say('I meant panel one',/active chart matches/);
 assert.equal((await tasks.run(old,p.env)).ok,false);
 for(const q of ['resume the scan then buy','use this chart instead and mark demand','yes','use gold and place an order'])
   assert.notEqual(tasks.setupReviewTurn(q,p.env)?.[0]?.kind,'opportunityReply',q);
 p.setNow(121000);
 await p.say('resume the setup scan',/expired/);
 assert.equal(p.reads,0);
});
test('later panel drift and cancellation questions never consume the request',async()=>{
 const p=await waiting();
 const plan=tasks.setupReviewTurn('use this chart instead',p.env);
 p.state.activeChart=2;
 assert.match((await tasks.run(plan,p.env)).text,/active chart changed/);
 await p.say('cancel the opportunity scan?',/still pending/);
 await p.say('cancel the opportunity scan',/cancelled/);
 assert.equal(p.reads,0);
});
test('retain the earlier review while waiting, change the checklist filter explicitly',async()=>{
 const p=historyPage();
 await p.ask('show a trade opportunity');
 await p.ask('show a trade opportunity on panel two');
 assert.match((await p.ask('which checks passed on demand?')).text,/Demand 5 to 8/);
 p.state.activeChart=2;p.state.layout=2;
 assert.match((await p.ask('resume the scan and show failed checks')).text,/Panel 2.*Failed touch/s);
});
