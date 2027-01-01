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
test('requested marker opens and closes are fixed at the prior comparison',async t=>{
 const s=await session(t,signal);
 s.tick(3);
 await s.ask();
 s.raw.length=0;
 for(const [word,i] of [['first',100],['second',101],['last',102]]){
  const q='when was the '+word+' new signal?';
  assert.equal(I.ownsComparison(q,s.env),true);
  const r=await s.ask(q);
  assert.ok(r.text.includes(time(i))&&r.text.includes(time(i+1)));
 }
 assert.equal((await s.ask('show the 4th match')).ok,false);
 assert.deepEqual(s.writes,[]);
});
test('gaps break consecutive runs even when the marker is always present',async t=>{
 const s=await session(t,signal);
 s.raw.splice(102,1);
 s.tick(4);
 await s.ask();
 const result=await s.ask('show signal runs');
 assert.match(result.text,/2 match runs.*longest in this sample had 2 candles/);
 assert.match(result.text,/Gaps/);
 assert.match((await s.ask('is it still matching?')).text,/1 consecutive matching candle/);
});
test('saved numeric ranges exclude the preview anchor and any later candles',async t=>{
 const s=await session(t);
 s.tick(3);
 await s.ask();
 s.tick();
 const r=await s.ask('how did plot one change?');
 assert.match(r.text,/189\.5 → 192\.5 .*change 3/);
 assert.match(r.text,/low 190\.5/);
 assert.match((await s.ask('which plot moved most?')).text,/Largest absolute change/);
 assert.match((await s.ask('what about line two?')).text,/Plot 2/);
 assert.equal((await s.ask('what about plot 5?')).ok,false);
 assert.deepEqual(s.writes,[]);
});
test('a reminder never extends the two-minute limit',async t=>{
 const s=await session(t);
 s.tick(2);await s.ask();
 s.tick();
 assert.match((await s.ask('which candles did you compare?')).text,/2 evaluated closed candles/);
 s.tick();
 assert.equal((await s.ask('what about plot one?')).ok,false);
 assert.equal(I.ownsComparison('what about plot one?',s.env),false);
});
test('panel changes, newer messages and release retire replies',async t=>{
 const s=await session(t);
 s.tick();await s.ask();
 const q='what about plot one?',queued=s.queue(q);
 s.st.activeChart=2;
 assert.equal((await queued.run()).ok,false);
 s.st.activeChart=1;
 await s.ask();
 const pending=s.queue(q);
 await s.ask('list plots');
 assert.equal((await pending.run()).ok,false);
 await s.ask();
 I.release(s.env);
 assert.equal(I.ownsComparison(q,s.env),false);
});
test('incompatible evidence is explained without losing the active question',async t=>{
 const s=await session(t,signal);
 s.tick(2);await s.ask();
 assert.equal((await s.ask('which plot moved most?')).ok,false);
 assert.match((await s.ask('what was the longest streak?')).text,/2 candles/);
 assert.equal(I.ownsComparison('show signal runs and apply',s.env),false);
});
