import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {historyPage} from './helpers/setupHistory55.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');

async function page(){
  const p=historyPage();
  p.bars.splice(0,180);
  for(const [i,b] of p.bars.entries())Object.assign(b,{open:100,close:100,low:99,high:101},
    ({3:{low:94},6:{high:106},9:{low:96},12:{high:104}})[i]);
  let view={from:1,to:15};
  p.moves=[];
  p.scale=p.cx.chart.timeScale();
  p.scale.getVisibleLogicalRange=()=>({...view});
  p.scale.setVisibleLogicalRange=r=>{p.moves.push({...r});view={...r};};
  p.ok=async q=>{
    const r=await p.ask(q);
    assert.ok(r.ok,q+' • '+r.text);
    return r.text;
  };
  await p.ok('draw 2 support levels and 2 resistance levels over 20 bars');
  await p.ok('approve drawing');
  p.finish=close=>{
    const t=p.bars.at(-1).time;
    Object.assign(p.bars.at(-1),{open:close,close,high:close+1,low:close-1});
    p.bars.push({time:t+3600,open:100,close:100,high:101,low:99});
  };
  for(const close of [95,96,98,100,95,99])p.finish(close);
  await p.ok('review support 1');
  await p.ok('inspect latest break');
  p.queue=()=>tasks.planContext('zoom to that event',p.env);
  return p;
}

test('a queued zoom preserves a later manual pan',async()=>{
  const p=await page(),plan=p.queue();
  p.scale.setVisibleLogicalRange({from:2,to:17});
  const r=await tasks.run(plan,p.env);
  assert.equal(r.ok,false,r.text);
  assert.deepEqual(p.moves,[{from:2,to:17}]);
});
test('removing all subsequent closes invalidates the cursor instead of claiming zoom succeeded',async()=>{
  const p=await page(),plan=p.queue();
  p.bars.splice(21);
  const r=await tasks.run(plan,p.env);
  assert.equal(r.ok,false,r.text);
  assert.equal(p.moves.length,0);
});
test('a missing candle in the selected history does not silently retarget the zoom',async()=>{
  const p=await page(),plan=p.queue();
  p.bars.splice(22,1);
  assert.equal((await tasks.run(plan,p.env)).ok,false);
  assert.equal(p.moves.length,0);
});
test('a zoom setter which applies then throws does not strand a changed chart view',async()=>{
  const p=await page(),set=p.scale.setVisibleLogicalRange;
  p.scale.setVisibleLogicalRange=r=>{set(r);p.scale.setVisibleLogicalRange=set;throw Error('chart refresh interrupted');};
  const r=await p.ask('zoom to that event');
  assert.equal(r.ok,false);
  assert.deepEqual(p.scale.getVisibleLogicalRange(),{from:1,to:15});
});
test('a manual pan while the zoom is applied survives the failed verification',async()=>{
  const p=await page(),set=p.scale.setVisibleLogicalRange;
  p.scale.setVisibleLogicalRange=r=>{set(r);set({from:3,to:18});};
  const r=await p.ask('zoom to that event');
  assert.equal(r.ok,false);
  assert.deepEqual(p.scale.getVisibleLogicalRange(),{from:3,to:18});
});
test('a new completed candle before zoom preserves the selected event and allows restore',async()=>{
  const p=await page(),plan=p.queue();
  p.finish(91);
  const r=await tasks.run(plan,p.env);
  assert.ok(r.ok,r.text);
  assert.match(r.text,/break 2 of 3/);
  await p.ok('restore my chart view');
  assert.deepEqual(p.scale.getVisibleLogicalRange(),{from:1,to:15});
});
