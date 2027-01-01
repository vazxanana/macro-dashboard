import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const I=createRequire(import.meta.url)('../assets/saturn-indicators.js');

async function fixture(){
  let now=1000;
  const actions=[];
  const env={now:()=>now,deskCan:()=>true,desk:async a=>{actions.push(a);return 'study';}};
  const ask=q=>I.turn(q,env).run();
  await ask('make an indicator of EMA 20 and SMA 20');
  await ask('replace the second plot with HMA 55');
  return {ask,env,actions,expire:()=>{now+=16*60000;}};
}
test('several explicit changes form a single reversible preview',async()=>{
 const {ask,actions}=await fixture();
 const result=await ask('change plot 1 to EMA 34 and make plot 2 blue then change plot 2 to 89');
 assert.match(result.text,/One preview/);
 assert.match((await ask('list plots')).text,/EMA.*34[\s\S]*HMA.*89.*blue/i);
 assert.match((await ask('list versions')).text,/Version 3 \(current\)/);
 await ask('undo');
 assert.match((await ask('list plots')).text,/EMA.*20[\s\S]*HMA.*55/i);
 assert.deepEqual(actions,[]);
 await ask('redo');
 await ask('approve');
 assert.deepEqual(actions.map(a=>a.do),['script']);
 assert.match(actions[0].code,/color.blue/);
});
test('invalid second change leaves redo and all plots intact',async()=>{
 const {ask,actions}=await fixture();
 await ask('undo');
 for(const raw of ['make plot 1 red and change plot 2 to 1001','make plot 1 red and apply',
   'remove plot 1 then make plot 2 red','make plot 1 red, change plot 2 to 50?']){
  assert.equal((await ask(raw)).ok,false,raw);
  assert.doesNotMatch((await ask('list plots')).text,/red/i);
 }
 assert.equal((await ask('redo')).ok,true);
 assert.deepEqual(actions,[]);
});
test('restoring one old formula preserves new colours and other changes',async()=>{
 const {ask,actions}=await fixture();
 await ask('change plot 1 to 13, make plot 2 red');
 assert.match((await ask('show plot 2 from version one')).text,/SMA.*20/i);
 assert.match((await ask('list plots')).text,/HMA.*55.*red/i);
 await ask('restore the formula for plot 2 from version 1');
 assert.match((await ask('list plots')).text,/EMA.*13[\s\S]*SMA.*20.*red/i);
 await ask('undo');
 assert.match((await ask('list plots')).text,/HMA.*55.*red/i);
 assert.deepEqual(actions,[]);
});
test('missing plots and ambiguous last indices never reassign a different plot',async()=>{
 const {ask,actions}=await fixture();
 await ask('drop plot 1');
 for(const q of ['restore plot 2 from version 1','restore last plot from version 1','restore plot 1 from version 8'])
  assert.equal((await ask(q)).ok,false);
 assert.match((await ask('list plots')).text,/HMA.*55/i);
 assert.deepEqual(actions,[]);
});
test('returning to the same formula in a single turn does not erase redo',async()=>{
 const {ask}=await fixture();
 await ask('undo');
 assert.match((await ask('change plot 1 to 55 and change plot 1 to 20')).text,/history is unchanged/);
 assert.equal((await ask('redo')).ok,true);
});
test('queued multi-edits cannot transfer onto a different chart or expired preview',async()=>{
 for(const change of ['chart','expire']){
  const {env,actions,expire}=await fixture();
  const turn=I.turn('change plot 1 to 55 and change plot 2 to 80',env);
  if(change==='chart')env.chartState=()=>({market:'xau',frame:'1h',activeChart:1});
  else expire();
  assert.equal((await turn.run()).ok,false);
  assert.deepEqual(actions,[]);
 }
});
