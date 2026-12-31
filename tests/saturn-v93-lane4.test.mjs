import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

function page(){
 const data=new Map(),f={time:new Date(2026,11,1,12).getTime()};
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>{if(f.fail)throw Error('full');data.set(k,v)},removeItem:k=>data.delete(k)});
 let brain;
 f.reload=()=>{brain=T.brain('member',store,store,()=>f.time)};f.reload();
 f.at=(day,hour=12)=>{f.time=new Date(2026,11,day,hour).getTime()};
 f.ask=q=>brain.respond(q)?.text;
 f.private=q=>{const r=brain.respond(q);assert.equal(r?.private,true,q);return r.text};
 f.snapshot=()=>JSON.stringify([...data]);
 f.ask('learn my habits');f.private('enable mistake practice');
 f.log=(day,label)=>{f.at(day);assert.match(f.ask('log mistake '+label),/Logged/)};
 return f;
}
const review='review practice check-ins for response 1',general='review practice check-ins';
const inspect=n=>'explain practice check-in for response 1 on 2026-12-'+String(n).padStart(2,'0');
function plan(custom=''){
 const f=page();f.log(1,'Rush');f.log(2,'Rush');
 f.ask('when I Rush, remind me to Read checklist');f.ask('when I Late, remind me to Read checklist');
 f.at(3);f.private('preview practice for mistake 1'+(custom?' with '+custom:''));
 assert.match(f.private('start practice plan'),/Practice started/);
 f.mark=(day,value)=>{f.at(day);assert.match(f.private('practice check-in '+value),/saved/)};
 return f;
}
function sample(){
 const f=plan();f.mark(3,'helped');f.ask('response 1 did not help');
 f.mark(4,'skipped');f.log(6,'Rush');f.mark(6,'stuck');f.at(7);return f;
}
const compare='compare practice responses',dates='show stuck practice evidence',pick='preview practice alternative 1',keep='keep current practice response',accept='start practice plan';
test('only a latest stuck attempt opens alternatives, with an invitation at check-in',()=>{
 const f=plan();assert.doesNotMatch(f.private(compare),/Read checklist/);
 assert.match(f.private('practice check-in stuck'),/compare practice responses/);
 assert.match(f.private(compare),/One report alone/);
 f.mark(4,'helped');assert.doesNotMatch(f.private(compare),/Read checklist/);
});
test('dated evidence separates journal, practice, gaps and ratings, without writes',()=>{
 const f=sample(),s=f.snapshot(),why=f.private(dates);
 assert.match(why,/Mistake log dates • 2026-12-01, 2026-12-02, 2026-12-06/);
 assert.match(why,/Helped • 2026-12-03\sStuck • 2026-12-06\sSkipped • 2026-12-04\sUnreported past dates • 2026-12-05/);
 assert.match(why,/Separate ratings.*2026-12-03 did not help/);
 assert.match(f.private(why.match(/“(explain practice check-in on [^”]+)”/)[1]),/stuck/);
 assert.equal(f.snapshot(),s);
});
test('two stuck attempts separated by a skip justify a smaller step',()=>{
 const f=plan();f.mark(3,'stuck');f.mark(4,'skipped');f.mark(5,'stuck');
 assert.match(f.private(compare),/two latest attempts.*smaller step[\s\S]*0 helped • 2 stuck • 1 skipped/);
});
test('saved response for the matching label stays distinct from the current exercise',()=>{
 const f=plan('Wait briefly');f.mark(3,'stuck');f.ask('response 1 helped');f.ask('response 2 did not help');
 const s=f.private(compare);assert.match(s,/Wait briefly[\s\S]*0 helped • 1 stuck[\s\S]*2026-12-03 helped[\s\S]*1. Saved response • Read checklist/);
 assert.doesNotMatch(s,/did not help/);assert.match(f.private(pick),/Saved response • Read checklist/);
});
test('custom comparison keeps user case, deduplicates options and cancels without mutation',()=>{
 const f=sample(),before=f.snapshot();
 const s=f.private(compare+' with Take ONE Breath');
 assert.match(s,/1. Your wording • Take ONE Breath/);assert.doesNotMatch(s,/Saved response • Read checklist/);
 assert.match(f.private(pick),/Take ONE Breath.*\sNew practice week/);f.private(keep);
 assert.match(f.private(accept),/Preview the plan again/);assert.equal(f.snapshot(),before);
});
test('explicit acceptance replaces reports and undo restores the exact earlier week',()=>{
 const f=sample(),before=f.private(general);f.private(compare+' with Wait briefly');f.private(pick);
 assert.equal(f.private(general),before);assert.match(f.private(accept),/Practice started/);
 assert.match(f.private(general),/Wait briefly[\s\S]*0 practice days/);
 f.private('undo practice change');assert.equal(f.private(general),before);
});
test('corrections or rating changes invalidate candidate numbers and stale approvals',()=>{
 for(const q of ['correct practice 2026-12-06 to helped','response 1 helped','remove practice check-in 2026-12-06','correct mistake 1 Late']){
  const f=sample();f.private(compare);f.private(pick);f.ask(q);assert.doesNotMatch(f.private(accept),/Practice started/,q);
 }
});
test('late selection cannot extend two-minute confirmation deadline',()=>{
 const f=sample();f.private(compare);f.time+=119000;assert.match(f.private(pick),/Preview/);f.time+=1000;
 assert.doesNotMatch(f.private(accept),/Practice started/);
});
test('paused response, skip, privacy, reload and disabled learning protect private actions',()=>{
 for(const q of ['pause response 1','skip practice today','use planning only recaps','pause learning','disable mistake practice','forget practice plan']){
  const f=sample();f.private(compare);f.private(pick);f.ask(q);
  for(const cmd of [compare,dates,pick,accept])assert.doesNotMatch(f.private(cmd),/Rush|Read checklist|Practice started/,q);
 }
 const f=sample();f.private(compare);f.reload();assert.doesNotMatch(f.private(pick),/Read checklist/);
});
test('invalid selection discards a pending alternative and cannot silently accept it',()=>{
 const f=sample();f.private(compare);f.private(pick);
 assert.match(f.private('preview practice alternative 99'),/No replacement/);
 assert.doesNotMatch(f.private(accept),/Practice started/);
});
test('two unhelpful ratings suppress automatic reuse while retaining the dated explanation',()=>{
 const f=plan('Wait briefly');f.mark(3,'stuck');f.ask('response 1 did not help');f.at(4);f.ask('response 1 did not help');
 const s=f.private(compare);assert.match(s,/Both latest ratings were unhelpful/);assert.doesNotMatch(s,/Saved response • Read checklist/);
 assert.match(f.private(pick),/Suggested rehearsal/);
});
test('failed save preserves the retained week and allows retry before expiry',()=>{
 const f=sample(),before=f.snapshot();f.private(compare);f.private(pick);f.fail=true;
 assert.match(f.private(accept),/couldn’t save/);assert.equal(f.snapshot(),before);
 f.fail=false;assert.match(f.private(accept),/Practice started/);
});
