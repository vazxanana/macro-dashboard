import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

function fixture(){
  let reads=0;
  const s={n:1,act:0,bars:60,vol:true,syn:{},replay:null};
  const fail=()=>assert.fail('Preview must never operate the screen');
  const env={page:{hands:{state:()=>{reads++;return s;},layout:fail,fill:fail},pet:{do:fail}},go:fail,get doc(){return fail();}};
  const ask=text=>{
    const request=C.turn(text,env);
    assert.deepEqual(request.actions,[]);
    return request.run();
  };
  return {s,env,ask,reads:()=>reads};
}

test('a single snapshot answers impact, redundancy and blocker questions',async()=>{
  const {ask,reads,s}=fixture();
  const result=await ask('Preview controls: show volume then hide volume then show volume, explain the impact and blockers and redundant steps.');
  assert.equal(result.ok,true);
  assert.equal(reads(),1);
  assert.equal(s.vol,true);
  assert.match(result.text,/volume visible, as it is now/);
  assert.match(result.text,/Already in effect at step 1\./);
  assert.match(result.text,/No blocker/);
  assert.doesNotMatch((await ask('repeat that preview')).text,/Already in effect/);
});

test('a suggested reorder keeps the blocked preview in place for follow-ups',async()=>{
  const {ask,reads}=fixture();
  const result=await ask('Preview controls: select panel two then show two charts then zoom in; which steps would fail and suggest a fix?');
  assert.equal(result.ok,false);
  assert.equal(reads(),1);
  assert.match(result.text,/skip steps 2, 3/);
  assert.match(result.text,/Move step 2 before step 1/);
  assert.match((await ask('explain step 3')).text,/skipped because of step 1/);
  assert.match((await ask('preview that fix')).text,/1\. Arrange 2 panels/);
});

test('a hypothetical panel change does not reuse the initial visibility',async()=>{
  const {ask}=fixture();
  const result=await ask('What would happen if I show two charts then select panel two then hide volume? Where would I end up and what would change?');
  assert.match(result.text,/3 of 3 steps would run\. You would be on panel 2/);
  assert.doesNotMatch(result.text,/finish with volume/);
});

test('a blocker excludes later effects from the projected outcome',async()=>{
  const {ask}=fixture();
  const result=await ask('Preview controls: play replay then hide volume and explain the impact and what could fail');
  assert.equal(result.ok,false);
  assert.match(result.text,/0 of 2 steps would run/);
  assert.doesNotMatch(result.text,/volume/);
});

test('unrelated questions and approvals cannot become preview topics',async()=>{
  const {env,ask,reads}=fixture();
  assert.equal(C.turn('What happens if I draw a demand zone and explain the impact?',env),null);
  assert.equal(C.turn('approve that plan',env),null);
  assert.equal((await ask('Preview controls: zoom in and explain the impact then approve it')).ok,false);
  assert.equal(reads(),0);
});

test('an interrupted preview cannot append an answer from a newer one',async()=>{
  const {env,ask}=fixture();
  const first=C.turn('Preview controls: hide volume and explain the impact',env);
  await ask('Preview controls: zoom out and explain the impact');
  assert.match((await first.run()).text,/interrupted/);
});
