import {test} from 'node:test';
import assert from 'node:assert/strict';
import {marked} from './helpers/markedZones.mjs';
const compare='compare channel between trendlines 2 and 3 with demand zone 1';
async function page(high=8.2){
  const p=await marked();
  p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,r.text);return r.text;};
  p.add();
  for(let i=0;i<3;i++)p.add(7,high,4.8,7);
  for(const field of ['low','high']){
    await p.ok('draw a trend line from '+field+' 3 candles ago to '+field+' 1 candle ago');
    await p.ok('approve drawing');
  }
  p.add();p.add(7,9,4,7);p.add(7,9,5,7);
  return p;
}

test('equal decimal distances on opposite zone sides do not imply a nearer boundary',async()=>{
  const p=await page();
  assert.match(await p.ok(compare),/Both boundaries equally near.*0.2 below zone.*0.2 above zone/);
  assert.match(await p.ok('which boundary was closest'),/Both boundaries equally near/);
});
test('a genuine small gap difference still identifies the nearest boundary',async()=>{
  const p=await page(8.200001);
  assert.match(await p.ok(compare),/Nearest lower boundary/);
});
test('refresh reports an earlier corrected invalidation even if the saved sample no longer fits',async()=>{
  const p=await page();
  await p.ok(compare);
  await p.ok('compare last 2 shared bars');
  Object.assign(p.bars.at(-2),{low:4,close:4});
  assert.match(await p.ok('refresh channel zone comparison'),/Invalidated by close 4.*1 shared completed/);
});
test('an explicit window cannot be satisfied by an empty sample',async()=>{
  const p=await page();
  p.bars[64].close=4;
  assert.match(await p.ok(compare),/No shared completed/);
  const r=await p.ask('compare last 2 shared bars');
  assert.equal(r.ok,false,r.text);
});
