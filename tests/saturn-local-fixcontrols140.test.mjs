import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

function fixture(){
  const s={n:1,act:0,bars:60,vol:true,syn:{},replay:null};
  let reads=0;
  const fail=()=>assert.fail('A correction must never execute controls');
  const env={page:{hands:{state:()=>{reads++;return s;},layout:fail,fill:fail},pet:{do:fail}},go:fail,get doc(){return fail();}};
  const queue=q=>{
    const turn=C.turn(q,env);
    assert.deepEqual(turn.actions,[]);
    return turn;
  };
  return {ask:q=>queue(q).run(),queue,s,reads:()=>reads};
}

test('recalculate reached switches using revised step identities',async()=>{
  const {ask,reads}=fixture();
  await ask('Preview controls: zoom in then hide volume');
  const r=await ask('Actually, skip the first step and explain the impact and blockers.');
  assert.match(r.text,/1 of 1 steps would run/);
  assert.match(r.text,/finish with volume hidden/);
  assert.match(r.text,/No blocker/);
  assert.equal(reads(),2);
  const undo=await ask('undo preview edit and explain the impact');
  assert.match(undo.text,/2 of 2 steps would run/);
  assert.doesNotMatch((await ask('redo preview edit')).text,/steps would run/);
});

test('omit a consecutive range as one undoable edit',async()=>{
  const {ask}=fixture();
  await ask('Preview controls: zoom in then show volume then hide volume then zoom out');
  const r=await ask('preview it without steps two through four and tell me what would change');
  assert.match(r.text,/Omitted steps 2 through 4/);
  assert.doesNotMatch(r.text,/volume/);
  assert.match((await ask('undo preview edit and explain the impact')).text,/4 of 4 steps would run/);
});

test('relative omission requires focus and respects the current preview',async()=>{
  const {ask}=fixture();
  await ask('Preview controls: zoom in then hide volume then zoom out');
  assert.match((await ask('skip that step')).text,/Which step/);
  await ask('explain step 1');
  assert.match((await ask('drop the next step')).text,/Omitted step 2/);
  assert.match((await ask('skip the last step')).text,/Omitted step 2/);
});

test('bad ranges keep the previous preview and do not invent an impact',async()=>{
  const {ask}=fixture();
  await ask('Preview controls: zoom in then zoom out');
  for(const q of ['skip steps 2 to 1','omit steps one through nine']){
    const r=await ask(q+' and explain the impact');
    assert.equal(r.ok,false);
    assert.doesNotMatch(r.text,/would run/);
  }
  assert.match((await ask('repeat that preview')).text,/2\. /);
});

test('a blocked revision can request a repair and then inspect its outcome',async()=>{
  const {ask}=fixture();
  await ask('Preview controls: show two charts then select panel two');
  const r=await ask('omit step one and explain the impact and suggest a fix');
  assert.equal(r.ok,false);
  assert.match(r.text,/0 of 1 steps would run/);
  assert.match(r.text,/Restore omitted original step 1/);
  assert.match((await ask('preview that fix and explain the impact')).text,/2 of 2 steps would run/);
});

test('hold the impact question across a correction choice',async()=>{
  const {ask}=fixture();
  await ask('Preview controls: zoom in then zoom out');
  assert.match((await ask('I meant zoom out and explain the impact')).text,/Which preview step/);
  assert.match((await ask('the first one')).text,/2 of 2 steps would run/);
});

test('a stale correction never explains the replacement preview',async()=>{
  const {ask,queue}=fixture();
  await ask('Preview controls: zoom in then zoom out');
  const old=queue('drop the last step and explain the impact');
  await ask('Preview controls: hide volume');
  assert.doesNotMatch((await old.run()).text,/volume|steps would run/);
});
