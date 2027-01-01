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
test('new closes update each plot against the original preview without rebasing it',async t=>{
  const s=await session(t);
  assert.equal(I.ownsComparison(question,s.env),true);
  assert.match((await s.ask()).text,/No new closed candles/);
  s.tick();
  const first=await s.ask();
  assert.match(first.text,/189\.5 → 190\.5/);
  assert.match(first.text,/Plot 2/);
  s.tick();
  assert.match((await s.ask('what changed since I asked about my indicator')).text,/189\.5 → 191\.5/);
  assert.deepEqual(s.writes,[]);
});
test('marker totals count only new matches, with candle times',async t=>{
  const s=await session(t,'make an indicator that marks rsi above 30 and price above the 50 ema');
  s.tick(3);
  const a=await s.ask('any new signals since my indicator preview?');
  assert.match(a.text,/3 new rule matches.*UTC/);
  assert.match(a.text,/yes → yes/);
  assert.deepEqual(s.writes,[]);
});
test('invalid prices, feed revisions and a missing anchor are not new evidence',async t=>{
  const s=await session(t);
  s.tick();
  s.raw[100].high=0;
  assert.match((await s.ask()).text,/inconsistent prices/);
  s.raw[100].high=201;
  s.raw[99].close-=0.5;
  assert.match((await s.ask()).text,/revised/);
  s.raw.splice(99,1);
  assert.match((await s.ask()).text,/missing from/);
});
test('a rolling sample identifies a changed smoothing window',async t=>{
  const s=await session(t,formula,500);
  s.tick();
  assert.match((await s.ask()).text,/window rolled forward/);
});
test('stale queued questions, switched panels and replay changes are refused',async t=>{
  const s=await session(t);
  const queued=s.queue(question);
  await s.ask('list plots');
  assert.equal((await queued.run()).ok,false);
  s.st.activeChart=2;
  assert.equal((await s.ask()).ok,false);
  s.st.activeChart=1;
  s.replay();
  assert.equal((await s.ask()).ok,false);
  assert.deepEqual(s.writes,[]);
});
test('engine and draft changes cannot be mistaken for numeric movement',async t=>{
  const s=await session(t);
  s.tick();
  globalThis.MS_SCRIPT={run:MS.run};
  assert.match((await s.ask()).text,/calculator changed/);
  globalThis.MS_SCRIPT=MS;
  await s.ask(formula);
  assert.match((await s.ask()).text,/No new closed candles/);
  const queued=s.queue(question);
  s.tick(16);
  assert.equal((await queued.run()).ok,false);
});
