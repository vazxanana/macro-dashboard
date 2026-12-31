import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

function session(){
 const data=new Map();
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 const tab=()=>T.brain('member',store,store,()=>new Date(2026,11,1,12).getTime());
 const brain=tab();
 const ask=q=>{const r=brain.respond(q);assert.equal(r?.private,true,q);return r.text;};
 brain.respond('learn my habits');brain.respond('enable mistake practice');
 return {ask,tab,snapshot:()=>JSON.stringify([...data]),report(){
  ask('I keep Rushing when late');assert.match(ask('confirm mistake'),/One report/);
 }};
}
for(const [off,on] of [['pause learning','learn my habits'],['hide personal greeting','show personal greeting'],
 ['hide practice for mistake 1','restore practice for mistake 1'],['skip practice today','resume practice today']]){
 test('restoring access in another tab cannot revive an old edit after '+off,()=>{
  const f=session();f.report();
  assert.match(f.ask('clear mistake context 1'),/confirm context change/);
  const other=f.tab();other.respond(off);other.respond(on);
  const before=f.snapshot(),text=f.ask('confirm context change');
  assert.match(text,/No current context edit/);
  assert.doesNotMatch(text,/Rushing|late|2026-/);
  assert.equal(f.snapshot(),before);
  assert.match(f.ask('show mistake context 1'),/late/);
 });
}
for(const replacement of ['tired, I meant early','tired then delete everything','tired and confirm context change',
 'tired, actually it was rushed','tired and clear mistake context 1']){
 test('conflicting replacement closes the previous edit: '+replacement,()=>{
  const f=session();f.report();
  f.ask('change mistake context 1 to Early');
  const before=f.snapshot();
  assert.match(f.ask('change mistake context 1 to '+replacement),/one situation/i);
  assert.match(f.ask('confirm context change'),/No current context edit/);
  assert.equal(f.snapshot(),before);
  assert.match(f.ask('show mistake context 1'),/late/);
 });
}
test('sensitive legacy labels are unavailable for numbered inspection or edits',()=>{
 const f=session();
 f.tab().respond('log mistake PIN 1234');
 const before=f.snapshot();
 for(const q of ['show mistake context 1','clear mistake context 1','change mistake context 1 to late']){
  const text=f.ask(q);
  assert.match(text,/Entry unavailable/);assert.doesNotMatch(text,/1234|2026-/);
 }
 assert.equal(f.snapshot(),before);
});
for(const specific of [false,true]){
 test('sensitive '+(specific?'specific':'general')+' reminder stays out of context review',()=>{
  const f=session(),other=f.tab();
  if(specific)other.respond('when I Rushing, remind me to Pause');
  other.respond('when I Rushing'+(specific?' when late':'')+', remind me to Use PIN 1234');
  f.report();
  const before=f.snapshot(),text=f.ask('show mistake context 1');
  assert.match(text,/No active response/);assert.doesNotMatch(text,/1234|Pause/);
  assert.equal(f.snapshot(),before);
 });
}
