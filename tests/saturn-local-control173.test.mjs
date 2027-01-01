import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

async function review(controls='show one chart then select panel two then zoom in'){
  const screen={k:'xau',tf:'1h',n:2,act:0,bars:220,fromTime:100,toTime:200,syn:{cross:false},vol:true,replay:null,type:'candles',log:false,pct:false};
  const fail=()=>assert.fail('A preview must not run chart commands');
  const env={previewScope:{},page:{hands:{state:()=>screen,layout:fail,zoom:fail,scroll:fail},pet:{do:fail}},go:fail};
  const queue=q=>{const t=C.turn(q,env);assert.deepEqual(t.actions,[]);return t;};
  const ask=q=>queue(q).run();
  await ask('preview controls: '+controls);
  await ask('find the longest unblocked preview');
  return {ask,queue,screen};
}
test('explain the destination and shared step before adopting the revised option',async()=>{
 const {ask}=await review();
 const picked=await ask('choose option two');
 assert.match(picked.text,/Restored steps — 2.*Newly omitted — 1.*Earlier destination.*Step 3 would start on panel 1 → 2/s);
 assert.match((await ask('what changed in my rescue choice?')).text,/Newly omitted — 1/);
 assert.match((await ask('what if I undo my rescue change')).text,/Kept — 1, 3.*kept your current selection/s);
 assert.match((await ask('current rescue option')).text,/Kept — 2, 3/);
 assert.match((await ask('undo rescue choice')).text,/Kept — 1, 3/);
 assert.match((await ask('redo rescue choice')).text,/Kept — 2, 3/);
 assert.match((await ask('repeat the preview')).text,/Blocked/);
});
test('restore constraints independently of the original preview edit history',async()=>{
 const {ask}=await review();
 await ask('finish rescue on panel two');
 await ask('keep step three on panel two in the rescue');
 assert.match((await ask('undo the last rescue edit')).text,/Required — none.*Finish on panel 2.*panel restriction — 2 → any/s);
 assert.match((await ask('redo rescue edit')).text,/Step 3 must start on panel 2/);
 assert.match((await ask('reset rescue search')).text,/option 1 of 2.*Required finish — 2 → any/s);
 assert.match((await ask('undo rescue change')).text,/Step 3 must start on panel 2/);
});
test('preserve redo through inspection and questions, discard it after a real branch',async()=>{
 const {ask}=await review();
 await ask('pick option two');await ask('undo rescue change');
 await ask('next rescue option?');await ask('current rescue option');
 assert.match((await ask('redo rescue choice')).text,/Kept — 2, 3/);
 await ask('undo rescue change');await ask('exclude step two from the rescue search');
 assert.equal((await ask('redo rescue change')).ok,false);
});
test('retire older requests when the rescue choice or chart changes',async()=>{
 const {ask,queue,screen}=await review();
 await ask('pick option two');
 const old=queue('undo rescue choice');
 await ask('finish rescue on panel two');
 assert.equal((await old.run()).ok,false);
 screen.vol=false;
 assert.equal((await ask('undo rescue choice')).ok,false);
});
