import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {historyPage} from './helpers/setupHistory55.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const channel='add a 5-period closed channel';
function page(){
  const p=historyPage();
  p.bars.splice(12);
  for(const b of p.bars)Object.assign(b,{low:0.1,high:0.2,open:0.15,close:0.15});
  p.cx.series.priceToCoordinate=v=>v;
  p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,r.text);return r.text;};
  return p;
}
test('decimal midpoint is consistent from preview to approved path',async()=>{
  const p=page();
  for(const q of [channel,'review channel preview','approve drawing']){
    const text=await p.ok(q);
    assert.match(text,/midpoint 0\.15, low 0\.1, width 0\.1\. Close 0\.15 at midpoint/);
    assert.doesNotMatch(text,/excluded\.\./);
  }
  p.paint();
  assert.deepEqual(p.ops.filter(([op])=>op==='moveTo'),[['moveTo',4,0.15],['moveTo',4,0.2],['moveTo',4,0.1]]);
});
for(const [close,side] of [[0.15000001,'above'],[0.14999999,'below']]){
  test('small difference '+side+' the true midpoint is retained',async()=>{
    const p=page();p.bars.at(-2).close=close;
    assert.ok((await p.ok(channel)).includes('Close '+close+' '+side+' midpoint'));
  });
}
test('approval queued for another drawing cannot attach a rolling channel',async()=>{
  const p=page();
  await p.ok('draw a box around the last 10 candles');
  const queued=tasks.planContext('approve drawing',p.env)||tasks.plan('approve drawing');
  await p.ok(channel);
  const r=await tasks.run(queued,p.env);
  assert.equal(r.ok,false,r.text);
  assert.equal(p.layers.length,0);
  await p.ok('approve drawing');
  assert.equal(p.layers.length,1);
});
