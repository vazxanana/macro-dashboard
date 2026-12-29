import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

function session(){
 const data=new Map();
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 let day=1;
 const tab=()=>T.brain('member',store,store,()=>new Date(2026,11,day,12).getTime());
 const brain=tab();
 const ask=q=>{const reply=brain.respond(q);assert.equal(reply?.private,true,q);return reply.text;};
 for(const q of ['learn my habits','enable mistake practice','enable prevention prompts'])brain.respond(q);
 return {ask,tab,next:()=>day++,snapshot:()=>JSON.stringify([...data]),report(response='Read checklist'){
  brain.respond('when I Rush, remind me to '+response);
  brain.respond('log mistake Rush');
  day++;
  ask('I keep doing Rush');
  return ask('confirm mistake');
 }};
}
for(const label of ['my password example-123','forgetting my pin 4321','sending to person@example.test',
 'repeating my API key: example','chasing, actually it was waiting','chasing and log mistake Skip','chasing then delete my tasks']){
 test('do not recite or store a sensitive or conflicting statement '+label,()=>{
  const f=session(),before=f.snapshot();
  const text=f.ask('I keep '+label);
  assert.match(text,/Nothing recorded/);
  assert.ok(!text.includes(label));
  assert.match(f.ask('confirm mistake'),/No current/);
  assert.equal(f.snapshot(),before);
 });
}
test('private choices omit labels with apparent credentials',()=>{
 const f=session();
 f.tab().respond('log mistake PIN 1234');f.tab().respond('log mistake Rush');f.next();
 const choices=f.ask('I did it again');
 assert.doesNotMatch(choices,/1234/);
 assert.match(choices,/1\. Rush/);
});
test('saved prevention text containing a credential is never proactively spoken',()=>{
 const f=session();
 assert.doesNotMatch(f.report('Use PIN 1234'),/1234|Before next time/);
 assert.doesNotMatch(f.ask('rehearse this step'),/1234/);
});
for(const q of ['undo that mistake log?','correct that mistake to Wait?','actually it was Wait, actually it was Late','change that reminder to Use PIN 1234']){
 test('do not change an existing entry or response via '+q,()=>{
  const f=session();f.report();
  const before=f.snapshot();
  assert.doesNotMatch(f.ask(q),/1234|Removed|Corrected|Updated/);
  assert.equal(f.snapshot(),before);
 });
}
test('natural correction aliases require the correction confirmation',()=>{
 const f=session();f.report();
 const before=f.snapshot();
 assert.match(f.ask('correct that mistake to Wait'),/confirm mistake correction/);
 assert.match(f.ask('confirm mistake'),/confirm mistake correction/);
 assert.equal(f.snapshot(),before);
 assert.match(f.ask('confirm mistake correction'),/Corrected today — Wait/);
});
for(const [off,on] of [['pause learning','learn my habits'],['hide personal greeting','show personal greeting'],
 ['skip practice today','resume practice today'],['disable prevention prompts','enable prevention prompts']]){
 test('another tab cannot reinstate pending response removal after '+off,()=>{
  const f=session();f.report();
  f.ask('forget this prevention response');
  const other=f.tab();other.respond(off);other.respond(on);
  const before=f.snapshot();
  assert.match(f.ask('confirm forget prevention response'),/No current/);
  assert.equal(f.snapshot(),before);
 });
}
test('an intervening privacy change retires a pending journal entry',()=>{
 const f=session();f.ask('I keep chasing');
 const other=f.tab();other.respond('pause learning');other.respond('learn my habits');
 const before=f.snapshot();
 assert.match(f.ask('confirm mistake'),/No current/);
 assert.equal(f.snapshot(),before);
});
test('hidden greeting blocks disclosure and removal from an old follow-up',()=>{
 const f=session();f.report();f.tab().respond('hide personal greeting');
 const before=f.snapshot();
 assert.doesNotMatch(f.ask('undo that mistake log'),/Rush|Removed/);
 assert.equal(f.snapshot(),before);
});
