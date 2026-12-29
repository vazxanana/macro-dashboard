import {test} from 'node:test';
import assert from 'node:assert/strict';
import {marked,tasks} from './helpers/markedZones.mjs';
const history='show supply zone history',restore='restore my chart view';
async function page(single=true,seed=true){
 const p=await marked(single);
 let view={from:3,to:25};
 const moves=[],scale={getVisibleLogicalRange:()=>({...view}),setVisibleLogicalRange:r=>{moves.push(r);view={...r};}};
 p.cx.chart={timeScale:()=>scale};
 if(seed){
  p.add(10,12);p.add(11,13);p.add();p.add(13,14);p.add(13,15);p.add();p.add(10,13);
  p.add(17,18,16,17);p.add(13,14,12,13);
 }
 const ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;};
 await ok(history);
 return {...p,moves,scale,ok};
}
test('first touch, retests, penetration, break and restore share one origin',async()=>{
 const p=await page();
 assert.match(await p.ok('focus on the first touch'),/supply first touch.*close 10/);
 assert.match(await p.ok('zoom to first retest'),/retest 1 reentry.*close 13/);
 await p.ok('take me to the next retest');
 await p.ok('go to previous retest');
 await p.ok('focus on deepest penetration');
 assert.match(await p.ok('zoom in on the invalidation'),/invalidation.*close 17/);
 assert.deepEqual(p.moves.map(r=>r.from),[52,55,58,55,56,59]);
 await p.ok(restore);assert.deepEqual(p.moves.at(-1),{from:3,to:25});
 assert.equal(p.layers.length,1);
});
test('a numbered answer resolves to reentry, not its later extreme',async()=>{
 const p=await page();
 await p.ok('show zone retest 1');
 await p.ok('zoom in on that');assert.equal(p.moves.at(-1).from,55);
 await p.ok('focus on the exit');assert.equal(p.moves.at(-1).from,54);
 await p.ok('explain latest zone retest');await p.ok('focus on that candle');
 assert.equal(p.moves.at(-1).from,58);
 assert.equal((await p.ask('focus on next retest')).ok,false);
});
test('distinguish invalidation from subsequent inside close',async()=>{
 const p=await page();
 await p.ok('was it invalidated');await p.ok('zoom on it');
 await p.ok('did it close back inside');await p.ok('focus on that');
 assert.deepEqual(p.moves.map(r=>r.from),[59,60]);
});
test('demand approval extremes are excluded and a later wick is not invalidation',async()=>{
 const p=await page(true,false);
 p.add();p.add(5,11,4);
 await p.ok('what about demand history');
 await p.ok('when was the first touch');await p.ok('focus on it');
 assert.equal(p.moves[0].from,53);
 assert.equal((await p.ask('focus on invalidation')).ok,false);
 assert.equal((await p.ask('focus on supply first touch')).ok,false);
});
test('ambiguous summary and absent events never move the chart',async()=>{
 const p=await page();
 for(const q of ['focus on that','focus on retest','zoom to retest 3'])assert.equal((await p.ask(q)).ok,false);
 const empty=await page(true,false);
 for(const q of ['focus on first touch','zoom to invalidation','focus on latest retest'])assert.equal((await empty.ask(q)).ok,false);
 assert.equal(p.moves.length+empty.moves.length,0);
});
test('linked panels stay still',async()=>{
 const p=await page(false);
 assert.match((await p.ask('focus on first touch')).text,/single chart/);assert.equal(p.moves.length,0);
});
test('new close requires a refreshed history',async()=>{
 const p=await page();p.add();
 assert.match((await p.ask('focus on invalidation')).text,/refresh the zone history/);
 await p.ok('refresh the zone history');await p.ok('focus on invalidation');assert.equal(p.moves.length,1);
});
for(const [name,change] of Object.entries({
 'revised candle':p=>p.bars[60].high++,
 'interior timeline change':p=>p.bars[5].time++,
 'forming timestamp':p=>p.bars.at(-1).time++,
 'replay':p=>p.cx.replay=()=>true,
 'expired review':p=>p.env.now=()=>121000,
 'hidden panel':p=>p.cx.visible=()=>false,
 'panel switch':p=>p.state.activeChart++
}))test('reject '+name,async()=>{
 const p=await page();change(p);assert.equal((await p.ask('focus on first touch')).ok,false);assert.equal(p.moves.length,0);
});
test('manual pan blocks queued focus, later jumps and restore',async()=>{
 const p=await page(),plan=p.plan('focus on first touch');
 p.scale.setVisibleLogicalRange({from:4,to:26});
 assert.equal((await tasks.run(plan,p.env)).ok,false);
 await p.ok(history);await p.ok('focus on first touch');
 p.scale.setVisibleLogicalRange({from:5,to:27});
 for(const q of ['focus on latest retest',restore])assert.equal((await p.ask(q)).ok,false);
 assert.deepEqual(p.scale.getVisibleLogicalRange(),{from:5,to:27});
});
test('restore rejects interior timeline replacement but accepts prepended bars',async()=>{
 const p=await page();await p.ok('focus on first touch');p.bars[3].time++;
 assert.equal((await p.ask(restore)).ok,false);p.bars[3].time--;
 p.bars.unshift({...p.bars[0],time:p.bars[0].time-60});
 p.scale.setVisibleLogicalRange({from:53,to:67});await p.ok(restore);
 assert.deepEqual(p.moves.at(-1),{from:4,to:26});
});
test('chart applies zoom then throws, rolls back only its own move',async()=>{
 for(const pan of [false,true]){
  const p=await page(),set=p.scale.setVisibleLogicalRange;
  p.scale.setVisibleLogicalRange=r=>{set(r);p.scale.setVisibleLogicalRange=set;if(pan)set({from:6,to:23});throw Error('chart failure');};
  assert.equal((await p.ask('focus on first touch')).ok,false);
  assert.deepEqual(p.moves.at(-1),pan?{from:6,to:23}:{from:3,to:25});
 }
});
test('new history selection supersedes queued event',async()=>{
 const p=await page(),plan=p.plan('focus on first touch');await p.ok('what about demand history');
 assert.equal((await tasks.run(plan,p.env)).ok,false);assert.equal(p.moves.length,0);
});
test('a revised close during zoom prevents confirmation and preserves guarded restore',async()=>{
 const p=await page(),set=p.scale.setVisibleLogicalRange;
 p.scale.setVisibleLogicalRange=r=>{set(r);p.scale.setVisibleLogicalRange=set;p.bars[59].close=11;};
 const r=await p.ask('focus on first touch');
 assert.equal(r.ok,false);assert.match(r.text,/changed during zoom/);
 await p.ok(restore);assert.deepEqual(p.moves.at(-1),{from:3,to:25});
});
test('an ambiguous exit requires selecting a visit first',async()=>{
 const p=await page();assert.equal((await p.ask('focus on exit')).ok,false);
 await p.ok('when was the first touch');await p.ok('focus on exit');
 assert.equal(p.moves.at(-1).from,54);
});
