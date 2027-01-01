import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const I=createRequire(import.meta.url)('../assets/saturn-indicators.js');

async function fixture(request='EMA 20 and SMA 50'){
  let clock=10000,market='NAS100';
  const actions=[];
  const env={now:()=>clock,deskCan:()=>true,desk:async x=>{actions.push(x);return 'study';},chartState:()=>({market})};
  const ask=q=>I.turn(q,env).run();
  assert.ok((await ask('make an indicator of '+request)).ok);
  return {ask,actions,tick:ms=>clock+=ms,switchMarket:()=>market='DAX',env};
}

test('a pronoun after an explanation changes only that plot and can be undone',async()=>{
  const {ask,actions}=await fixture();
  await ask('explain plot 2');
  assert.match((await ask('make it green')).text,/only plot 2 in green/);
  assert.match((await ask('explain plot 1')).text,/EMA 20 in orange/);
  await ask('undo');
  assert.match((await ask('explain plot 2')).text,/SMA 50 in blue/);
  assert.deepEqual(actions,[]);
});
test('preserve compound spoken numbers and resolve the other plot',async()=>{
  const {ask}=await fixture();
  await ask('explain plot 2');
  assert.match((await ask('no, I meant thirty four for the other line')).text,/plot 1 is now EMA 34/);
  assert.match((await ask('list plots')).text,/EMA 34.*SMA 50/s);
});
test('target an effective colour or exact formula without changing neighbours',async()=>{
  const {ask}=await fixture();
  assert.ok((await ask('make the blue one red')).ok);
  assert.equal((await ask('change the blue line to 14')).ok,false);
  assert.ok((await ask('switch the EMA 20 line to HMA forty five')).ok);
  assert.match((await ask('list plots')).text,/HMA 45.*SMA 50 in red/s);
});
test('an ambiguous correction cannot be approved or sent to a nonmatching plot',async()=>{
  const {ask,actions}=await fixture('EMA 20 and SMA 50 and EMA 89');
  assert.match((await ask('change the EMA plot to 34')).text,/Which plot/);
  assert.equal((await ask('approve')).ok,false);
  assert.equal((await ask('plot 2')).ok,false);
  assert.match((await ask('plot 3')).text,/plot 3 is now EMA 34/);
  assert.match((await ask('list plots')).text,/EMA 20.*SMA 50.*EMA 34/s);
  assert.deepEqual(actions,[]);
});
test('expired or off-chart corrections do not replace a preview',async()=>{
  const {ask,tick,switchMarket}=await fixture('EMA 20 and EMA 50');
  await ask('make the EMA line blue');
  tick(120000);
  assert.equal((await ask('plot 1')).ok,false);
  await ask('explain plot 2');
  switchMarket();
  assert.equal((await ask('make it green')).ok,false);
  assert.doesNotMatch((await ask('list plots')).text,/green|blue/);
});
test('refuse questions, partial commands, invalid numbers and out-of-bounds references',async()=>{
  const {ask,actions}=await fixture();
  for(const q of ['make that one red?','make that line green and approve','set this plot to 1001','set the next line to 21']){
    await ask('explain plot 2');
    assert.equal((await ask(q)).ok,false);
  }
  assert.deepEqual(actions,[]);
});
test('a queued correction cannot survive release',async()=>{
  const {ask,env}=await fixture();
  await ask('explain plot 1');
  const queued=I.turn('make that one blue',env);
  I.release(env);
  assert.equal((await queued.run()).ok,false);
});
