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
test('rank reachable subsequences by the requested destination and release it independently',async()=>{
 const {ask}=await review();
 assert.match((await ask('finish the rescue on panel two')).text,/option 1 of 1.*Finish on panel 2.*Kept — 2, 3/s);
 assert.match((await ask('end the rescue on the starting panel?')).text,/Finish on panel 1.*Kept — 1, 3.*kept your current selection/s);
 assert.match((await ask('show rescue requirements')).text,/Finish on panel 2/);
 assert.match((await ask('clear the rescue destination')).text,/option 1 of 2/);
});
test('hold a step on its requested panel and explain conflicts without losing the earlier choice',async()=>{
 const {ask}=await review();
 assert.match((await ask('keep step three on panel two in the rescue')).text,/Required — 3.*Step 3 must start on panel 2.*Kept — 2, 3/s);
 assert.match((await ask('finish the rescue on panel one')).text,/No reachable sequence.*previous options/s);
 assert.match((await ask('current rescue option')).text,/Kept — 2, 3/);
 assert.match((await ask('release step three from the rescue search')).text,/option 1 of 2/);
 assert.equal((await ask('finish the rescue on panel five')).ok,false);
});
test('explain a shorter result and a dropped panel switch, adopt as one reversible preview edit',async()=>{
 const {ask}=await review('zoom in then select panel two then zoom out');
 assert.match((await ask('end rescue on the current panel')).text,/Kept — 1, 3.*up to 3 steps/s);
 assert.match((await ask('why omit step two')).text,/would not finish on panel 1/);
 assert.match((await ask('use this rescue option')).text,/Kept current steps 1, 3/);
 assert.match((await ask('undo preview edit')).text,/Select panel 2/);
});
test('a delayed panel rule cannot change a newer option or an obsolete screen',async()=>{
 const {ask,queue,screen}=await review();
 const old=queue('finish the rescue on panel two');
 await ask('pick option two');
 assert.equal((await old.run()).ok,false);
 screen.act=1;
 assert.equal((await ask('show rescue requirements')).ok,false);
});
