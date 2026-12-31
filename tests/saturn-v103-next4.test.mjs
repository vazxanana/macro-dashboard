import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

function page(){
 const data=new Map(),f={time:new Date(2026,11,1,12).getTime()};
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>{if(f.fail)throw Error('full');data.set(k,v)},removeItem:k=>data.delete(k)});
 let brain;
 f.tab=()=>T.brain('member',store,store,()=>f.time);
 f.reload=()=>{brain=T.brain('member',store,store,()=>f.time)};f.reload();
 f.at=(day,hour=12)=>{f.time=new Date(2026,11,day,hour).getTime()};
 f.ask=q=>brain.respond(q)?.text;
 f.private=q=>{const r=brain.respond(q);assert.equal(r?.private,true,q);return r.text};
 f.snapshot=()=>JSON.stringify([...data]);f.preview=()=>brain.recap(true,true);
 f.recap=()=>brain.recap(true);
 f.ask('learn my habits');return f;
}
function ready(enable=true){
 const f=page();
 f.private('enable mistake practice');
 if(enable)assert.match(f.private('enable prevention prompts'),/prompts on/);
 f.ask('when I Rush, remind me to Check notes');
 f.ask('log mistake Rush');f.at(2);
 f.report=(name='Rush')=>{
  const before=f.snapshot();
  assert.doesNotMatch(f.private('I keep doing '+name),/Check notes|Before next time/);
  assert.equal(f.snapshot(),before);
  return f.private('confirm mistake');
 };
 return f;
}
test('prompts need deliberate consent and active practice',()=>{
 const f=page();assert.match(f.private('enable prevention prompts'),/enable mistake practice/);
 const g=ready(false);g.private('enable prevention prompts?');
 assert.doesNotMatch(g.report(),/Check notes|Before next time/);
});
test('only a confirmed recurrence triggers the exact response once',()=>{
 const f=ready();f.private('I did it again');f.private('choose mistake 1');
 const msg=f.private('confirm mistake');assert.match(msg,/Before next time — Check notes/);
 assert.equal(msg.split('Check notes').length,2);
});
test('unrelated, first-day and expired evidence never prompt',()=>{
 const f=ready();f.ask('when I Rush ahead, remind me to Stop');
 assert.doesNotMatch(f.report('Rush ahead'),/Before next time/);
 f.at(31);assert.doesNotMatch(f.report(),/Before next time/);
 f.at(32);assert.match(f.report('rush'),/Check notes/);
});
test('explanation and rehearsal use saved evidence without recording practice',()=>{
 const f=ready();f.report();const before=f.snapshot();
 assert.match(f.private('why this prevention step?'),/2 logged days.*2026-12-01, 2026-12-02.*unknown/);
 assert.match(f.private('rehearse this step'),/Rush.*Check notes.*No practice result/);
 assert.equal(f.snapshot(),before);
});
test('daily limit survives reload, applies across labels and resets tomorrow',()=>{
 const f=ready();f.at(1);f.ask('log mistake Skip');f.ask('when I Skip, remind me to Read');f.at(2);
 f.report();f.reload();assert.match(f.private('show prevention prompts'),/tomorrow/);
 assert.doesNotMatch(f.report('Skip'),/Before next time|Read/);
 f.at(3);assert.match(f.report('Skip'),/Before next time — Read/);
});
test('dismiss closes the context and undo does not rearm the daily prompt',()=>{
 const f=ready();f.report();f.private('dismiss prevention step');
 assert.match(f.private('rehearse this step'),/No current/);
 f.at(3);f.report();f.private('undo that mistake log');assert.doesNotMatch(f.report(),/Before next time/);
});
test('two unhelpful ratings and paused responses are withheld',()=>{
 const f=ready();f.at(1);f.ask('response 1 did not help');f.at(2);f.ask('response 1 did not help');
 assert.doesNotMatch(f.report(),/Check notes|Before next time/);
 f.at(3);f.ask('when I Rush, remind me to Read again');f.ask('pause response 1');
 assert.doesNotMatch(f.report(),/Read again|Before next time/);
 f.at(4);f.ask('resume response 1');assert.match(f.report(),/Read again/);
});
test('forgetting one response needs review and confirmation, preserves logs and other rules',()=>{
 const f=ready();f.ask('when I Skip, remind me to Read');f.report();
 const before=f.snapshot();assert.match(f.private('forget this prevention response'),/Check notes/);assert.equal(f.snapshot(),before);
 assert.match(f.private('confirm forget prevention response'),/removed/);
 assert.equal(f.ask('show responses'),'1. Skip → Read');assert.match(f.ask('mistake history'),/12-02 • Rush/);
});
test('cancellation and direct confirmation never remove a response',()=>{
 for(const q of ['cancel prevention removal','confirm forget prevention response?','direct']){
  const f=ready();f.report();const before=f.snapshot();
  if(q!=='direct'){f.private('forget this prevention response');f.private(q)}
  f.private('confirm forget prevention response');assert.equal(f.snapshot(),before);
 }
});
test('stale, disabled and private follow-ups never disclose or erase saved wording',()=>{
 for(const action of ['disable prevention prompts','disable mistake practice','pause learning','hide personal greeting','when I Rush, remind me to New','remove mistake 1','expire']){
  const f=ready();f.report();f.private('forget this prevention response');
  if(action==='expire')f.time+=120000;else f.tab().respond(action);
  const before=f.snapshot();assert.match(f.private('confirm forget prevention response'),/^No current/);assert.equal(f.snapshot(),before);
 }
});
test('disable preserves cooldown, forgetting clears prompt settings independently',()=>{
 const f=ready();f.report();f.private('disable prevention prompts');f.private('enable prevention prompts');
 assert.match(f.private('show prevention prompts'),/tomorrow/);
 f.private('forget prevention prompts');assert.match(f.private('show prevention prompts'),/off/);
 f.at(3);assert.doesNotMatch(f.report(),/Before next time/);assert.match(f.ask('show responses'),/Check notes/);
});
test('failed confirmation cannot reveal or consume the prompt',()=>{
 const f=ready();f.fail=true;assert.match(f.report(),/couldn’t save/);f.fail=false;
 assert.match(f.report(),/Before next time/);
});
test('forgetting practice also clears prevention consent',()=>{
 const f=ready();f.private('forget mistake practice');f.private('enable mistake practice');
 assert.match(f.private('show prevention prompts'),/off/);assert.doesNotMatch(f.report(),/Before next time/);
});
