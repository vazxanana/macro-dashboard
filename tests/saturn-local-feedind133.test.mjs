import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const I=require('../assets/saturn-indicators.js'),MS=require('../assets/ms-script.js');
const make='make an indicator that marks price above the 20 ema';
const change='what if the EMA period were 30?';
function page(t,n=30,replay=false){
  const old=globalThis.MS_SCRIPT,start=1700000000,calls=[];
  globalThis.MS_SCRIPT=MS;
  t.after(()=>{globalThis.MS_SCRIPT=old;});
  const rows=Array.from({length:n+1},(_,i)=>({time:start+3600*i,open:100+i,close:100+i,low:99+i,high:101+i,volume:1}));
  const chart={sec:()=>3600,market:()=>'xau',interval:()=>'1h',raw:()=>rows,replay:()=>replay};
  const env={now:()=>(start+3600*n)*1000,chartState:()=>({market:'xau',frame:'1h',activeChart:1}),
    drawingChart:()=>chart,deskCan:()=>true,desk:async a=>{calls.push(a);return [];}};
  return {env,calls,rows,ask:async q=>(await I.turn(q,env).run()).text};
}
test('valid short local history skips the network and excludes the forming candle',async t=>{
  const p=page(t,29);
  assert.match(await p.ask(make),/last 10 closed/);
  assert.match(await p.ask(change),/29 closed candles and need 30.*Load 1 more closed candle and/);
  assert.deepEqual(p.calls,[]);
});
test('a failed optional fetch retains the local history count',async t=>{
  const p=page(t,15);
  p.env.desk=async()=>{throw Error('offline');};
  assert.match(await p.ask(make),/No mark count yet.*15 closed candles.*Load 5 more closed candles.*load more history/);
});
test('a short fallback can complete a preview without 50 bars',async t=>{
  const p=page(t,25),remote=p.rows.splice(0,25);
  p.env.desk=async()=>remote;
  assert.match(await p.ask(make),/last 6 closed/);
});
test('shorter fallback never replaces longer valid local history',async t=>{
  const p=page(t,18);
  p.env.desk=async()=>p.rows.slice(0,9);
  assert.match(await p.ask(make),/18 closed candles and need 20/);
});
for(const [label,damage,reason] of [
  ['duplicate',r=>r[2].time=r[1].time,/Candle times/],
  ['missing timestamp',r=>r[2].time=null,/Candle times/],
  ['invalid high',r=>r[2].high=0,/Candle 3 has missing or inconsistent prices/]
])test(label+' blocks numeric comparisons without reading ahead in replay',async t=>{
  const p=page(t,35,true);
  damage(p.rows);
  await p.ask(make);
  const text=await p.ask(change);
  assert.match(text,reason);
  assert.doesNotMatch(text,/in common|show changed signals/);
  assert.deepEqual(p.calls,[]);
});
test('zero volume blocks only the study that requires it',async t=>{
  const p=page(t,35);
  p.rows.forEach(b=>b.volume=0);
  assert.match(await p.ask('make an indicator that marks volume above 100'),/needs usable volume/);
  assert.match(await p.ask(make),/last 16 closed/);
});
test('engine faults identify the affected formula and keep the original pending',async t=>{
  const p=page(t,35,true);
  await p.ask(make);
  let calls=0;
  globalThis.MS_SCRIPT={run:(...args)=>++calls===1?MS.run(...args):{error:'failed'}};
  assert.match(await p.ask(change),/alternative formula could not be calculated.*\nThe pending preview is unchanged/);
  assert.deepEqual(p.calls,[]);
});
