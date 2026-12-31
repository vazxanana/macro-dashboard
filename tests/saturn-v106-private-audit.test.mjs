import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

const scope=' for step 1 of goal 1',approve='confirm blocker change'+scope,history='review blockers'+scope;
function session(){
 const data=new Map();
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 const brain=T.brain('member',store,store,()=>new Date(2026,11,1,12).getTime());
 const ask=q=>{const r=brain.respond(q);assert.equal(r?.private,true,q);return r.text;};
 for(const q of ['learn my habits','enable goal coaching','my goal is Read'])brain.respond(q);
 ask('add step for goal 1 Private chapter');ask('confirm step change for goal 1');
 const save=q=>{assert.match(ask(q),/confirm blocker change/);assert.match(ask(approve),/saved/);};
 return {ask,save,snapshot:()=>JSON.stringify([...data])};
}
for(const q of ['cancel blocker change'+scope,'no, cancel blocker change','cancel recovery',
 'actually I meant Busy','change blocker'+scope+' Busy','correct recovery'+scope+' Go outside',
 'no, confirm blocker change'+scope,'clear blockers for step 1','enable blocker reflections for step 1']){
 test('abandon the stale recovery preview after '+q,()=>{
  const f=session();
  f.save('log blocker'+scope+' Too noisy');
  const before=f.snapshot();
  f.ask('save recovery'+scope+' Go upstairs');
  f.ask(q);
  assert.match(f.ask(approve),/No matching blocker/);
  assert.equal(f.snapshot(),before);
  assert.doesNotMatch(f.ask(history),/Go upstairs/);
 });
}
for(const text of ['Noisy then delete goal 1','Noisy, I meant Busy','Noisy and confirm blocker change',
 'Noisy; clear blockers for step 1 of goal 1']){
 test('do not store mixed text as one blocker: '+text,()=>{
  const f=session(),before=f.snapshot();
  f.ask('log blocker'+scope+' Busy');
  assert.match(f.ask('correct blocker'+scope+' '+text),/one final description/);
  assert.match(f.ask(approve),/No matching blocker/);
  assert.equal(f.snapshot(),before);
 });
}
test('reflections that have never been enabled disclose no private step even before the first log',()=>{
 const f=session(),before=f.snapshot();
 const answer=f.ask('reflect on blockers'+scope);
 assert.match(answer,/Reflections are off/);
 assert.doesNotMatch(answer,/Private chapter|Read|No reported/);
 assert.equal(f.snapshot(),before);
});
test('a cancelled permission change keeps the earlier recovery undo available',()=>{
 const f=session();
 f.save('log blocker'+scope+' Noise');
 f.save('enable blocker reflections'+scope);
 f.save('save recovery'+scope+' Go upstairs');
 f.ask('disable blocker reflections'+scope);
 f.ask('cancel blocker change');
 assert.match(f.ask('undo step change for goal 1'),/undone/);
 const answer=f.ask(history);
 assert.doesNotMatch(answer,/Go upstairs/);
 assert.match(answer,/Noise.*[\s\S]*reflect on blockers/);
});
