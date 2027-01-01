import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const I=require('../assets/saturn-indicators.js');
const MS=require('../assets/ms-script.js');
const question='What changed since the indicator preview?';
const formula='make an indicator of SMA 20 and EMA 40';

async function session(t,request=formula,n=100){
  const old=globalThis.MS_SCRIPT;
  t.after(()=>{globalThis.MS_SCRIPT=old;});
  globalThis.MS_SCRIPT=MS;
  const start=1700000000,writes=[],st={market:'xau',frame:'1m',activeChart:1};
  let now=(start+n*60)*1000,replay=false;
  const raw=Array.from({length:n+5},(_,i)=>({time:start+i*60,open:100+i,high:101+i,low:99+i,close:100+i,volume:500}));
  const env={now:()=>now,chartState:()=>st,deskCan:()=>true,desk:async a=>writes.push(a),
    drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,sec:()=>60,replay:()=>replay,raw:()=>raw})};
  const queue=q=>I.turn(q,env),ask=(q=question)=>queue(q).run();
  await ask(request);
  return {env,raw,ask,queue,st,writes,tick:(n=1)=>{now+=60000*n;},replay:()=>{replay=true;}};
}
const signal='make an indicator that marks rsi above 30 and price above the 50 ema';
const time=i=>new Date((1700000000+i*60)*1000).toISOString().slice(0,19).replace('T',' ')+' UTC';
test('a signal selects its candle, and rule navigation stays on the saved sample',async t=>{
  const s=await session(t,signal);
  Object.assign(s.raw[101],{close:50,low:49});
  s.tick(3);
  await s.ask();
  s.raw.length=0;
  await s.ask('when was the first signal?');
  assert.match((await s.ask('which conditions passed?')).text,/Candle 1 of 3.*match\.[\s\S]*All conditions required[\s\S]*passed/);
  const missed=await s.ask('next candle');
  assert.ok(missed.text.includes(time(101)));
  assert.match(missed.text,/no match[\s\S]*not met/);
  assert.match((await s.ask('what changed from the previous candle?')).text,/passed → not met/);
  assert.match((await s.ask('next signal')).text,/Candle 3 of 3/);
  assert.match((await s.ask('previous signal')).text,/Candle 1 of 3/);
  assert.equal((await s.ask('previous candle')).ok,false);
  assert.equal((await s.ask('explain candle 4')).ok,false);
  assert.match((await s.ask('why did it match?')).text,/Candle 1 of 3/);
  assert.match((await s.ask('explain the second match')).text,/Candle 3 of 3/);
  assert.deepEqual(s.writes,[]);
});
test('no matches still allows an individual candle explanation',async t=>{
  const s=await session(t,signal);
  Object.assign(s.raw[100],{close:50,low:49});
  s.tick();await s.ask();
  assert.match((await s.ask('what triggered the last signal?')).text,/No new matches/);
  assert.match((await s.ask("why didn't candle one match?")).text,/no match[\s\S]*not met/);
  assert.equal((await s.ask('what changed from the previous candle?')).ok,false);
});
test('gaps block rule deltas and the comparison still expires',async t=>{
  const s=await session(t,signal);
  s.raw.splice(102,1);
  s.tick(4);await s.ask();
  assert.match((await s.ask('what changed from the previous candle?')).text,/No adjacent/);
  await s.ask('explain candle two');
  assert.match((await s.ask('which rules changed since the previous candle?')).text,/No condition changed/);
  s.tick(2);
  assert.equal((await s.ask('explain the last candle')).ok,false);
});
test('plot-only comparisons and changed calculators never manufacture reasons',async t=>{
  const s=await session(t);
  s.tick();await s.ask();
  assert.match((await s.ask('explain the last candle')).text,/no signal rule/);
  await s.ask(signal);
  s.tick();await s.ask();
  globalThis.MS_SCRIPT={...MS};
  assert.match((await s.ask('explain the last signal')).text,/could not verify/);
  assert.deepEqual(s.writes,[]);
});
test('one passing condition can explain an OR mark',async t=>{
  const s=await session(t,signal.replace('and price above','or price below'));
  s.tick();await s.ask();
  const reply=await s.ask('what triggered the first signal?');
  assert.match(reply.text,/Any one condition is enough[\s\S]*passed[\s\S]*not met/);
  assert.deepEqual(s.writes,[]);
});
