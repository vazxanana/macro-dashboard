import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const I=require('../assets/saturn-indicators.js'),MS=require('../assets/ms-script.js');
function page(t,replay=false){
  const old=globalThis.MS_SCRIPT,calls=[],start=1700000000;
  t.after(()=>{globalThis.MS_SCRIPT=old;});
  const run=(...args)=>{calls.push(args[1]);return MS.run(...args);};
  globalThis.MS_SCRIPT={run};
  const rows=Array.from({length:101},(_,i)=>({time:start+i*3600,open:99.5+i,high:101+i,low:99+i,close:100+i,volume:100}));
  const st={market:'xau',frame:'1h',activeChart:1};
  const env={now:()=>(start+360000)*1000,chartState:()=>({...st}),
    drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,raw:()=>rows,sec:()=>3600,replay:()=>replay}),
    deskCan:()=>true,desk:async()=>assert.fail('no page action expected')};
  return {rows,calls,st,run,ask:q=>I.turn(q,env).run()};
}
const make='make an indicator that marks price above 150 and price above the 20 ema';
const compare='what if I changed 150 to 180?';
test('original preview shares only exact closed data and keeps the latest alternative',async t=>{
  const p=page(t);
  await p.ask(make);
  assert.equal(p.calls.length,1);
  assert.match((await p.ask(compare)).text,/19 in common, 0 added, 30 lost/);
  assert.equal(p.calls.length,2);
  p.rows[100].volume++;
  await p.ask(compare);
  assert.equal(p.calls.length,2);
  await p.ask('what if I changed 150 to 160?');
  assert.equal(p.calls.length,3);
  await p.ask(compare);
  assert.equal(p.calls.length,4);
  assert.equal((await p.ask('approve')).ok,false);
});
test('shared rules run once and later explanations reuse only confirmed flags',async t=>{
  const p=page(t,true);
  await p.ask(make);await p.ask(compare);
  assert.equal(p.calls.length,2);
  assert.match((await p.ask('explain lost signal 1')).text,/Alternative — no mark/);
  assert.equal(p.calls.length,5);
  assert.match((await p.ask('explain shared signal 2')).text,/Alternative — marked/);
  assert.equal(p.calls.length,5);
  p.rows[4].high++;
  assert.equal((await p.ask('explain lost signal 1')).ok,false);
  await p.ask(compare);
  assert.equal(p.calls.length,7);
});
test('switching panels or replacing the engine invalidates previous calculations',async t=>{
  const p=page(t,true);
  await p.ask(make);await p.ask(compare);
  p.st.activeChart=2;await p.ask(compare);
  assert.equal(p.calls.length,4);
  globalThis.MS_SCRIPT={run:p.run};
  assert.equal((await p.ask('explain shared signal 1')).ok,false);
  await p.ask(compare);
  assert.equal(p.calls.length,6);
});
test('failed local previews preserve the error and never supply cached plots',async t=>{
  const p=page(t);
  let fail=true;
  globalThis.MS_SCRIPT.run=(...args)=>fail?{error:'engine unavailable'}:p.run(...args);
  assert.match((await p.ask(make)).text,/engine unavailable/);
  fail=false;
  assert.match((await p.ask(compare)).text,/30 lost/);
  assert.equal(p.calls.length,2);
});
