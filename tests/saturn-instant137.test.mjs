import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import map from '../assets/saturn-market.js';
import {historyPage} from './helpers/setupHistory55.mjs';
function setup(t){
 const p=historyPage(),old=globalThis.AureumSaturnMap;
 p.state.market='btc';p.prefs={instant:true};p.requests=[];
 globalThis.AureumSaturnMap={...map,preferences:cx=>cx===p.cx?p.prefs:null,
   turn:q=>{p.requests.push(q);return 'Gate history fixture';}};
 t.after(()=>{globalThis.AureumSaturnMap=old;});
 return p;
}
for(const q of ['do TA on BTC','mark the liquidity','draw key levels']){
 test(q+' draws one reversible map with consent and no automatic network read',async t=>{
   const p=setup(t),r=await p.ask(q);
   assert.equal(r.ok,true);assert.equal(p.layers.length,1);assert.deepEqual(p.requests,[]);
   assert.match(r.text,/last candle closed/);assert.doesNotMatch(r.text,/approve drawing/);
   assert.equal((await p.ask('undo Saturn drawing')).ok,true);assert.equal(p.layers.length,0);
 });
}
test('serialized and reused plans, questions and other drawings stay preview-only',async t=>{
 const p=setup(t);
 const step=tasks.planContext('mark liquidity',p.env);
 assert.ok((await tasks.run(structuredClone(step),p.env)).ok);
 assert.equal(p.layers.length,0);
 for(const q of ['mark key levels?','mark supply and demand','show key levels']){
   await p.ask(q);assert.equal(p.layers.length,0);
 }
});
test('replayed, hidden, changed, expired and retargeted plans never fast draw',async t=>{
 const p=setup(t);
 for(const change of [()=>p.state.activeChart++,()=>p.prefs={instant:true},()=>p.setNow(1000000000),
   ()=>p.cx.visible=()=>false,()=>p.cx.replay=()=>true]){
   const plan=tasks.planContext('do TA on BTC',p.env);
   change();if(plan)await tasks.run(plan,p.env);
   assert.equal(p.layers.length,0);p.cx.visible=()=>true;p.cx.replay=()=>false;
 }
});
test('a pending preview is preserved and mismatched markets are rejected',async t=>{
 const p=setup(t);
 assert.equal((await p.ask('do TA on ETH')).ok,false);
 await p.ask('show key levels');
 assert.match((await p.ask('mark liquidity')).text,/still open/);
 assert.equal(p.layers.length,0);assert.ok((await p.ask('approve drawing')).ok);
 assert.equal(p.layers.length,1);
});
test('history requires its own checkbox, a successful map and network permission',async t=>{
 const p=setup(t);p.prefs.history=true;
 p.env.allowMarketHistory=()=>false;
 await p.ask('mark liquidity');assert.deepEqual(p.requests,[]);
 await p.ask('undo Saturn drawing');p.env.allowMarketHistory=()=>true;
 const r=await p.ask('mark liquidity');
 assert.match(r.text,/Gate history fixture/);assert.deepEqual(p.requests,['show liquidation history']);
});
