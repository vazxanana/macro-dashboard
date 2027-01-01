import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

function fixture(){
  const snapshot={k:'xau',tf:'1h',n:1,act:0,bars:300,syn:{},vol:true,replay:null};
  const fail=()=>assert.fail('a correction must never operate the screen');
  const scope={},page={hands:{state:()=>snapshot,layout:fail,fill:fail,zoom:fail,scroll:fail},pet:{do:fail}};
  const queue=(text,cancelled)=>C.turn(text,{previewScope:scope,page,cancelled,go:fail,get doc(){return fail();}});
  const ask=text=>{const request=queue(text);assert.deepEqual(request.actions,[]);return request.run();};
  return {snapshot,scope,queue,ask};
}

test('panel correction recalculates dependencies and can restore the untouched original',async()=>{
  const {ask,snapshot}=fixture();
  await ask('preview controls: show two charts then select panel two then zoom in');
  assert.match((await ask('No, I meant panel three')).text,/2\. Blocked.*2 panel/);
  const expanded=await ask('What if I changed step one to three panels?');
  assert.match(expanded.text,/Arrange 3 panels[\s\S]*Select panel 3/);
  assert.match((await ask('compare previews')).text,/Original step 2.*Select panel 2.*Select panel 3/);
  assert.match((await ask('restore original preview')).text,/Arrange 2 panels[\s\S]*Select panel 2/);
  assert.equal(snapshot.n,1);
});

test('focus resolves ambiguous corrections and renumbered steps use current positions',async()=>{
  const {ask}=fixture();
  await ask('preview controls: zoom in then zoom out then hide volume');
  assert.match((await ask('I meant zoom out')).text,/Choose 1 or 2/);
  await ask('explain step one');
  assert.match((await ask('sorry, I meant zoom out')).text,/1\. Zoom out/);
  await ask('swap steps 1 and 3');
  assert.match((await ask('step three should be zoom in')).text,/3\. Zoom in/);
  assert.match((await ask('compare original step one')).text,/Original step 1 → step 3.*Zoom in/);
});

test('replay corrections preserve direction for counts and bound the sequence at replay edges',async()=>{
  const {ask,snapshot}=fixture();
  snapshot.replay={at:40,end:45};
  await ask('preview controls: step forward 3 candles then step back 2 candles');
  assert.match((await ask('I meant five bars')).text,/Choose 1 or 2/);
  await ask('explain step 1');
  assert.match((await ask('I mean ten bars')).text,/Step forward by up to 5 replay/);
  assert.match((await ask('make step two step forward 3 candles')).text,/2\. Blocked/);
  assert.match((await ask('replace step one with step back 4 candles')).text,/Step back by up to 4[\s\S]*Step forward by up to 3/);
  assert.equal(snapshot.replay.at,40);
});

test('invalid replacements stay read-only and preserve the earlier projection',async()=>{
  const {ask}=fixture();
  await ask('preview controls: scroll left 20 bars then zoom out');
  for(const q of ['change step 1 to open trade','change step one to panel 3','make step two zoom in then open studio','change step one to 999 candles']){
    assert.equal((await ask(q)).ok,false);
  }
  assert.match((await ask('repeat that preview')).text,/Scroll back by up to 20[\s\S]*Zoom out/);
  assert.match((await ask('I meant scroll forward ten candles')).text,/Scroll forward by up to 10/);
});

test('corrections do not renew the original deadline or revive replaced requests',async t=>{
  const {ask,queue,snapshot}=fixture();
  let now=Date.UTC(2026,11,31,12);
  t.mock.method(Date,'now',()=>now);
  await ask('preview controls: zoom in then show two panels');
  const old=queue('I meant zoom out');
  now+=119000;
  await ask('change step two to three panels');
  assert.equal((await old.run()).ok,false);
  now+=2000;
  assert.match((await ask('I meant zoom out')).text,/out of date/);
  await ask('preview controls: zoom in then show two panels');
  snapshot.tf='4h';
  assert.equal((await ask('I meant zoom out')).ok,false);
  await ask('preview controls: zoom in then show two panels');
  assert.equal((await queue('I meant zoom out',()=>true).run()).ok,false);
});
