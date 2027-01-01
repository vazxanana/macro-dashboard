import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

function fixture(extra={}){
  const s={n:1,act:0,bars:50,vol:true,replay:null,syn:{},...extra};
  const blocked=()=>assert.fail('previews must not use execution controls');
  const env={page:{hands:{state:()=>s,layout:blocked,fill:blocked},pet:{do:blocked}},go:blocked,get doc(){return blocked();}};
  const ask=q=>{const request=C.turn(q,env);assert.deepEqual(request.actions,[]);return request.run();};
  return {s,env,ask};
}
test('hypothetical sequences project layout and sync without changing the screen',async()=>{
  const {s,ask}=fixture();
  const r=await ask('What would happen if I show two charts then select panel two then sync chart type then switch to Heikin Ashi?');
  assert.ok(r.ok);
  assert.match(r.text,/Arrange 2 panels[\s\S]*Select panel 2[\s\S]*across synced panels/);
  assert.equal(s.n,1);assert.deepEqual(s.syn,{});
});
test('explicit previews flag blocked panel and page sequences before any step',async()=>{
  const {ask}=fixture();
  assert.match((await ask('preview these controls: select panel 2 then zoom in')).text,/Blocked.*Later steps/);
  assert.match((await ask('preview these controls — open studio then zoom in')).text,/page would interrupt/);
  assert.match((await ask('preview these controls: zoom in and open the trade panel')).text,/broker/);
  assert.equal((await ask('preview these controls: zoom in then execute a buy order')).ok,false);
});
test('previews use a fresh replay snapshot and respect cursor limits',async()=>{
  const {env,s,ask}=fixture();
  const q='what happens if I step forward 5 candles?';
  assert.match((await ask(q)).text,/Start replay first/);
  const queued=C.turn(q,env);
  s.replay={at:51,end:53};
  assert.match((await queued.run()).text,/up to 2/);
  assert.equal(s.replay.at,51);
  assert.match((await ask('preview controls: exit replay then play replay')).text,/Start replay first/);
  assert.match((await ask('preview controls: start replay then pause')).text,/Replace the current replay[\s\S]*Pause replay/);
});
test('missing data, no-op switches and interrupted previews never need a chart click',async()=>{
  const {ask,env}=fixture({bars:0});
  assert.match((await ask('what would happen if I show volume?')).text,/No change needed/);
  assert.match((await ask('preview chart controls: zoom in')).text,/loaded candles/);
  env.cancelled=()=>true;
  assert.match((await ask('preview chart controls: hide drawings')).text,/interrupted/);
  assert.equal(C.turn('What would happen if I changed my goals?',env),null);
});
