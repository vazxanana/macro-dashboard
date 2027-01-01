import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

async function review(){
  const screen={k:'xau',tf:'1h',n:2,act:0,bars:220,fromTime:100,toTime:200,syn:{cross:false},vol:true,replay:null,type:'candles',log:false,pct:false};
  const fail=()=>assert.fail('A preview must not run chart commands');
  const env={previewScope:{},page:{hands:{state:()=>screen,layout:fail,zoom:fail,scroll:fail},pet:{do:fail}},go:fail};
  const queue=q=>{const t=C.turn(q,env);assert.deepEqual(t.actions,[]);return t;};
  const ask=q=>queue(q).run();
  await ask('preview controls: show one chart then select panel two then zoom in');
  await ask('find the longest unblocked preview');
  return {ask,queue,screen};
}

test('compare rescue options by destination and where shared steps actually start',async()=>{
  const {ask}=await review();
  assert.match((await ask('compare both options')).text,/Common steps — 3 .*Option 1 — also keeps 1 .*panel 1 of 1.*Option 2 — also keeps 2 .*panel 2 of 2.*Step 3 starts on a different view/s);
  assert.match((await ask('compare options two and one')).text,/Option 2 — .*Option 1 — /s);
  assert.equal((await ask('compare options 1 and 1')).ok,false);
  assert.match((await ask('current rescue option')).text,/option 1 of 2/);
});

test('filter existing options without changing constraints or guessing between ties',async()=>{
  const {ask}=await review();
  assert.match((await ask('which one skips step 1?')).text,/Option 2 — keeps 2/);
  assert.match((await ask('pick the one that keeps step three')).text,/More than one matches/);
  assert.equal((await ask('which options keep steps 1 and 2?')).ok,false);
  assert.match((await ask('current rescue option')).text,/option 1 of 2/);
  assert.match((await ask('choose the one that keeps steps two and three')).text,/option 2 of 2.*Required — none.*Kept — 2, 3/s);
  assert.match((await ask('repeat the preview')).text,/Blocked/);
});

test('questions and obsolete queued choices cannot replace a selected recovery',async()=>{
  const {ask,queue,screen}=await review();
  await ask('pick option two?');
  await ask('choose the one that drops step one?');
  assert.match((await ask('current rescue option')).text,/option 1 of 2/);
  const old=queue('choose option 1');
  await ask('switch to option number two');
  assert.equal((await old.run()).ok,false);
  assert.equal((await ask('pick option 9')).ok,false);
  assert.match((await ask('current rescue option')).text,/option 2 of 2/);
  screen.vol=false;
  assert.equal((await ask('compare the options')).ok,false);
});
