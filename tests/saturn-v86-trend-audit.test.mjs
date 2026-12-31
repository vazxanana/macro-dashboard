import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {historyPage} from './helpers/setupHistory55.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const line='draw a trend line from low 10 candles ago to high 5 candles ago to close 1 candle ago';
const revision='move point 1 to low 4 bars ago and point 2 to high 3 bars ago';
const confirm='confirm line on panel 1 low 4 at 9, high 3 at 11, close 1 at 10';
async function preview(){
  const p=historyPage();
  p.plan=q=>tasks.planContext(q,p.env)||tasks.plan(q);
  p.ok=async q=>{
    const r=await p.ask(q);
    assert.ok(r.ok,q+' • '+r.text);
    return r.text;
  };
  await p.ok(line);
  return p;
}
function coordinates(p){
  p.ops.length=0;
  p.paint();
  return p.ops.filter(([op])=>op==='moveTo'||op==='lineTo');
}
const expected=[['moveTo',196,91],['lineTo',197,89],['lineTo',199,90]];

test('a queued approval cannot authorize new timestamps even if all prices are identical',async()=>{
  const p=await preview();
  const queued=p.plan('approve drawing');
  await p.ok(revision);
  const stale=await tasks.run(queued,p.env);
  assert.equal(stale.ok,false,stale.text);
  assert.equal(p.layers.length,0);
  await p.ok(confirm);
  assert.deepEqual(coordinates(p),expected);
});

test('a delayed trend approval cannot approve a replacement box',async()=>{
  const p=await preview();
  const queued=p.plan('approve drawing');
  await p.ok('cancel preview');
  await p.ok('draw a box around the last 12 candles');
  const stale=await tasks.run(queued,p.env);
  assert.equal(stale.ok,false,stale.text);
  assert.equal(p.layers.length,0);
  await p.ok('approve drawing');
  assert.equal(p.layers.length,1);
});

test('a queued approval during clarification cannot apply when the answer arrives',async()=>{
  const p=await preview();
  await p.ok('move point two');
  const queued=p.plan('approve drawing');
  await p.ok('high 3 candles ago');
  const stale=await tasks.run(queued,p.env);
  assert.equal(stale.ok,false,stale.text);
  assert.equal(p.layers.length,0);
  await p.ok('approve drawing');
  assert.deepEqual(coordinates(p),[['moveTo',190,91],['lineTo',197,89],['lineTo',199,90]]);
});

test('wrong age, wrong price or same-price wrong field cannot confirm a revised line',async()=>{
  const p=await preview();
  await p.ok(revision);
  for(const q of [confirm.replace('low 4','low 10'),confirm.replace('high 3','high 5'),
    confirm.replace('at 11','at 11.000000000000001'),confirm.replace('close 1','open 1')]){
    const r=await p.ask(q);
    assert.equal(r.ok,false,r.text);
    assert.equal(p.layers.length,0);
  }
  await p.ok(confirm);
  assert.deepEqual(coordinates(p),expected);
  p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600});
  assert.deepEqual(coordinates(p),expected);
});

test('an additional completed candle invalidates exact confirmation despite matching older prices',async()=>{
  const p=await preview();
  await p.ok(revision);
  p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600});
  const r=await p.ask(confirm);
  assert.equal(r.ok,false,r.text);
  assert.equal(p.layers.length,0);
});
