import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tasks,marked} from './helpers/markedZones.mjs';
const both='compare supply and demand on drawing 1',pair='compare supply 1 with demand 2';
async function ok(p,q){
 const r=await p.ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;
}
async function second(p,side='demand'){
 await ok(p,'mark '+side+' over the last 20 candles');await ok(p,'approve drawing');
}
test('common sample excludes both initial ranges and the forming candle',async()=>{
 const p=await marked();p.add(10,14,6);p.add(10,14,7);
 await second(p);p.add(10,14,6);
 assert.match(await ok(p,pair),/0 shared.*Insufficient/);
 p.add(10,13,9);p.add(10,11,7);p.bars.at(-1).high=50;
 assert.match(await ok(p,'refresh zone comparison'),/2 shared.*supply #1.*1 touching.*demand #2.*1 touching/);
 assert.match(await ok(p,'which was touched first'),/First contact in sample.*supply #1/);
});
test('price and normalized comparisons give different answers',async()=>{
 const p=await marked();p.add();p.add(10,13.6,6.5);p.add(10,13,9);p.add();p.add(10,13);
 assert.match(await ok(p,both),/4 shared.*3 touching candles in 2 contact groups.*45.71%.*1 touching candle in 1 contact group.*50%/);
 assert.match(await ok(p,'which had more touches'),/supply #1 was higher/);
 assert.match(await ok(p,'which had deeper penetration'),/demand #1 was higher/);
 assert.match(await ok(p,'compare penetration in price units'),/supply #1 was higher/);
 assert.match(await ok(p,'which was touched first'),/same candle.*order unknown/);
 assert.match(await ok(p,'show shared candle evidence'),/1 candle touched both.*high 13.6, low 6.5/);
});
test('full-range wick and exact far-edge close are distinct from invalidation',async()=>{
 const p=await marked();p.add();p.add(15.5,17,7);p.add(16,18,4);p.add(13,15,7);p.add(4,11,3);
 assert.match(await ok(p,both),/1 shared.*100%.*wick beyond.*invalidated.*close 16.*did not restore.*invalidated.*close 4/);
 assert.match(await ok(p,'which broke first'),/approval.*supply #1 at/);
 assert.match(await ok(p,'explain the second zone'),/demand #1.*1 touching.*close 4/);
});
test('an earlier invalidation cannot be cleared by a later approval',async()=>{
 const p=await marked();p.add(16,17);p.add(10,11,8);await second(p);p.add();p.add(10,14,7);
 assert.match(await ok(p,pair),/0 shared.*Insufficient.*invalidated.*before the shared window/);
});
test('two drawings of the same side and identical prices tie',async()=>{
 const p=await marked();await second(p,'supply');p.add();p.add(10,13);
 await ok(p,'compare supply zone 1 against supply zone 2');
 assert.match(await ok(p,'which had deeper penetration'),/Tie/);
 assert.equal((await p.ask('compare supply 1 with supply 1')).ok,false);
 assert.equal((await p.ask('compare demand 1 with demand 2')).ok,false);
});
test('last shared candles and reset are scoped to the comparison',async()=>{
 const p=await marked();p.add();p.add(10,13);p.add();p.add(10,11,8);
 assert.match(await ok(p,both),/3 shared/);
 assert.match(await ok(p,'compare last 2 shared candles'),/2\/2 shared.*0 touching.*1 touching/);
 assert.match(await ok(p,'which had deeper penetration'),/Both zones need contact/);
 assert.match(await ok(p,'use all shared candles'),/3 shared.*1 touching.*1 touching/);
});
test('require refresh on append and keep unrelated drawing preview',async()=>{
 const p=await marked();p.add();p.add();
 await ok(p,both);p.add(10,13);await ok(p,'draw a box around the last 10 candles');
 assert.match((await p.ask('which had more touches')).text,/refresh zone comparison/);
 assert.match(await ok(p,'refresh zone comparison'),/2 shared.*1 touching/);
 await ok(p,'approve drawing');assert.equal(p.layers.length,2);
});
for(const [name,change] of Object.entries({panel:p=>p.state.activeChart=1,timeout:p=>p.env.now=()=>121000,
 truncated:p=>p.bars.splice(59,1),revised:p=>p.bars[59].high++,invalid:p=>p.bars[60].close=99,
 hidden:p=>p.cx.visible=()=>false,replay:p=>p.cx.replay=()=>true,removed:p=>p.ask('undo Saturn drawing'),
 reselected:p=>p.ask('compare demand 2 with supply 1')})){
 test('reject stale comparison after '+name,async()=>{
  const p=await marked();p.add();await second(p);p.add();p.add(10,13,7);await ok(p,pair);
  const step=p.plan('which had more touches');await change(p);
  assert.equal((await tasks.run(step,p.env)).ok,false);
 });
}
