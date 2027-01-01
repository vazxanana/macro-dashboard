import test from 'node:test';
import assert from 'node:assert/strict';
import I from '../assets/saturn-indicators.js';

async function fixture(){
 let now=10000,market='NAS100';
 const writes=[];
 const env={now:()=>now,chartState:()=>({market}),deskCan:()=>true,desk:async a=>{writes.push(a);return 'study';}};
 const queue=q=>I.turn(q,env);
 const ask=q=>queue(q).run();
 await ask('make an indicator of EMA 20 and SMA 50');
 await ask('make plot 1 34');
 const prompt=await ask('make plot 1 20');
 assert.match(prompt.text,/setting changed twice/);
 return {ask,queue,env,writes,tick:ms=>now+=ms,switchChart:()=>market='DAX'};
}
test('the hint opens its evidence and resolves spoken references to the proposed versions',async()=>{
 const {ask,env,writes}=await fixture();
 assert.equal(I.ownsComparison('show me',env),true);
 assert.match((await ask('show me')).text,/compare versions 2 and 3/);
 assert.match((await ask('why that setting?')).text,/EMA length changed 2 times.*Version 2 used 34 and version 3 uses 20.*other numeric inputs match/);
 assert.equal(I.ownsComparison('compare those two',env),true);
 assert.match((await ask('compare those two')).text,/Version 2 .*Version 3 \(current\).*Plot 1 .*34.*20/s);
 assert.match((await ask('show me the earlier one')).text,/Version 2 .*EMA 34.*pending version has not changed/s);
 assert.match((await ask('read the newer version')).text,/Version 3 \(current\).*EMA 20/s);
 assert.match((await ask('list indicator versions')).text,/Version 3 \(current\)/);
 assert.deepEqual(writes,[]);
});
test('the first short reply never guesses a version pair before showing the recommendation',async()=>{
 const {ask}=await fixture();
 assert.match((await ask('compare them')).text,/Say “compare versions 2 and 3”/);
 assert.match((await ask('compare them')).text,/pending version has not changed/);
});
test('reading evidence does not renew the reference lifetime',async()=>{
 const {ask,tick}=await fixture();
 tick(119999);
 await ask('show me');
 tick(1);
 assert.match((await ask('compare those two')).text,/out of date/);
 assert.match((await ask('compare versions 2 and 3')).text,/Version 3 \(current\)/);
});
test('changing topic, editing a different plot or releasing the preview retires comparison ownership',async()=>{
 for(const cause of ['topic','edit','release']){
  const {ask,env}=await fixture();
  await ask('show me');
  if(cause==='topic')await ask('list plots');
  if(cause==='edit')await ask('make plot 2 55');
  if(cause==='release')I.release(env);
  assert.equal(I.ownsComparison('compare those two',env),false);
 }
});
test('a queued short comparison is discarded on chart change or a newer request',async()=>{
 for(const cause of ['market','turn']){
  const {ask,queue,switchChart,writes}=await fixture();
  await ask('show me');
  const pending=queue('compare those two');
  if(cause==='market')switchChart();
  else queue('list plots');
  assert.equal((await pending.run()).ok,false);
  assert.deepEqual(writes,[]);
 }
});
test('reading an older indicator version does not authorize applying the current one',async()=>{
 const {ask,writes}=await fixture();
 await ask('show me');
 await ask('show the earlier one');
 for(const q of ['apply that','yes'])assert.match((await ask(q)).text,/Nothing applied/);
 assert.deepEqual(writes,[]);
});
