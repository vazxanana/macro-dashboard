import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function page(){
  const p=historyPage();
  p.ok=async q=>{
    const result=await p.ask(q);
    assert.ok(result.ok,result.text);
    return result.text;
  };
  for(const b of p.bars)Object.assign(b,{low:0.09,high:0.21,open:0.1,close:0.2});
  p.cx.series.priceToCoordinate=v=>v;
  await p.ok('draw a trend line from open 12 candles ago to close 3 candles ago');
  await p.ok('approve drawing');
  return p;
}
const request='draw fib on my last trend line';

test('last line does not silently fall back to an older qualifying drawing',async()=>{
  const p=await page();
  await p.ok('draw a trend line from low 9 candles ago to high 5 candles ago to open 2 candles ago');
  await p.ok('approve drawing');
  const result=await p.ask(request);
  assert.equal(result.ok,false,result.text);
  assert.match(await p.ok('preview fib on the last approved two-anchor trendline'),/A open 0.1 .*B close 0.2/);
});

test('reversed decimal retracement matches readback, level list and actual rendering',async()=>{
  const p=await page();
  const preview=await p.ok(request);
  assert.match(preview,/50% at 0\.15\. /);
  await p.ok('reverse fib');
  await p.ok('undo fib edit');await p.ok('redo fib edit');
  assert.match(await p.ok('show fib levels'),/50% at 0\.15 \//);
  await p.ok('confirm fib retracement from 0.2 to 0.1 on panel 1');
  p.paint();
  assert.deepEqual(p.ops.filter(([op])=>op==='moveTo'),[0.1,0.1236,0.1382,0.15,0.1618,0.1786,0.2].map(v=>['moveTo',188,v]));
});

test('switching to extensions preserves exact decimal coordinates and labels',async()=>{
  const p=await page();await p.ok(request);
  await p.ok('switch to extensions');await p.ok('approve drawing');
  p.paint();
  assert.deepEqual(p.ops.filter(([op])=>op==='moveTo'),[0.2272,0.2618,0.3,0.3618].map(v=>['moveTo',188,v]));
  assert.deepEqual(p.ops.filter(([op])=>op==='fillText').map(row=>row[1]),['127.2%','161.8%','200%','261.8%']);
});
