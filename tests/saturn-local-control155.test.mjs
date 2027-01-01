import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

function fixture(){
  let reads=0;
  const screen={k:'xau',tf:'1h',n:1,act:0,bars:220,fromTime:100,toTime:200,syn:{cross:false},vol:true,replay:null,type:'candles',log:false,pct:false};
  const fail=()=>assert.fail('Only a screen snapshot is permitted');
  const env={previewScope:{},page:{hands:{state:()=>{reads++;return screen;},layout:fail,zoom:fail,scroll:fail},pet:{do:fail}},go:fail};
  const queue=q=>{const task=C.turn(q,env);assert.deepEqual(task.actions,[]);return task;};
  return {screen,env,queue,ask:q=>queue(q).run(),reads:()=>reads};
}
const search='find the longest unblocked preview';
const split='preview controls: show one chart then select panel two then zoom in';
test('find multiple maximal order-preserving projections with one snapshot',async()=>{
  const {screen,ask,reads}=fixture();
  screen.n=2;
  await ask(split);
  const n=reads();
  assert.match((await ask(search)).text,/option 1 of 2.*Kept — 1, 3.*previously skipped.*panel 1 of 1/s);
  assert.equal(reads(),n+1);
  assert.match((await ask('why omit step two?')).text,/stop at current step 2.*option 2 keeps it/s);
  assert.match((await ask('next rescue option')).text,/Kept — 2, 3.*previously blocked.*panel 2 of 2/s);
  assert.equal((await ask('next rescue option')).ok,false);
  await ask('use this rescue option?');
  assert.match((await ask('repeat the preview')).text,/Blocked/);
  assert.match((await ask('use this rescue option')).text,/1\. Select panel 2.*2\. Zoom in/s);
  assert.match((await ask('undo preview edit')).text,/Blocked/);
});
test('constraints stay attached to the displayed numbering and infeasible edits do not replace them',async()=>{
  const {screen,ask}=fixture();
  screen.n=2;
  await ask(split);
  assert.match((await ask(search+' keeping step two')).text,/option 1 of 1.*Required — 2.*Kept — 2, 3/s);
  assert.equal((await ask('keep step one in the rescue search')).ok,false);
  assert.match((await ask('current rescue option')).text,/Required — 2/);
  assert.match((await ask('exclude step three from the rescue search')).text,/Kept — 2\./);
  assert.match((await ask('why was step three omitted?')).text,/You excluded step 3/);
  assert.match((await ask('release steps two and three from the rescue search')).text,/option 1 of 2/);
  await ask('cancel rescue search');
  assert.equal((await ask('use this rescue option')).ok,false);
});
test('rescue can omit two separate blockers without claiming the remaining work was executed',async()=>{
  const {ask}=fixture();
  await ask('preview controls: select panel four then zoom in then select panel three then hide volume');
  assert.match((await ask(search)).text,/Nothing ran.*Kept — 2, 4.*Omitted — 1 .*3 .*Step 4 → position 2/s);
  assert.equal((await ask('require step four in the rescue search')).ok,true);
  assert.equal((await ask('exclude steps two and four from the rescue search')).ok,false);
});
test('changed state and obsolete queued choices cannot apply previous options',async()=>{
  const {ask,queue,screen}=fixture();
  screen.n=2;
  await ask(split);
  await ask(search);
  const old=queue('use this rescue option');
  await ask('next rescue option');
  assert.equal((await old.run()).ok,false);
  screen.vol=false;
  assert.equal((await ask('use this rescue option')).ok,false);
});
