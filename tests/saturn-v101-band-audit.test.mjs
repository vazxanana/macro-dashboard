import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {historyPage} from './helpers/setupHistory55.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const band='draw fib band 0 to 50';
async function page(small=false){
  const p=historyPage(),factor=small?1e-6:1;
  p.ok=async q=>{
    const r=await p.ask(q);assert.ok(r.ok,r.text);return r.text;
  };
  for(const b of p.bars)Object.assign(b,{low:0.09*factor,high:0.21*factor,open:0.1*factor,close:0.2*factor});
  p.cx.series.priceToCoordinate=v=>v;
  for(const q of ['draw a trend line from open 12 candles ago to close 3 candles ago','approve drawing',
    'draw fib on my last trend line','approve drawing'])await p.ok(q);
  for(let i=0;i<3;i++)p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600});
  return p;
}
test('reverse uses the same decimal levels as reversing the original swing',async()=>{
  const p=await page();await p.ok(band);
  const queued=tasks.planContext('approve drawing',p.env);
  const text=await p.ok('reverse fib band');
  assert.match(text,/50% at 0\.15\. Width 0\.05\./);
  assert.equal((await tasks.run(queued,p.env)).ok,false);
  await p.ok('confirm fib band reversed 0% to 50% from 0.1 to 0.15 on panel 1');
  p.paint();
  assert.deepEqual(p.ops.filter(([op])=>op==='moveTo'),[0.1,0.1236,0.1382,0.15].map(v=>['moveTo',188,v]));
});
test('tiny price chart label uses the same prices as the approval phrase',async()=>{
  const p=await page(true);
  assert.match(await p.ok(band),/from 0\.00000015 to 0\.0000002/);
  await p.ok('approve drawing');p.paint();
  assert.match(p.ops.find(([op])=>op==='fillText')[1],/0\.00000015 to 0\.0000002/);
});
for(const [name,change] of Object.entries({
  'duplicate timestamp':p=>p.bars[202].time=p.bars[201].time,
  'missing candle':p=>p.bars.splice(201,1),
  'replacement timestamp':p=>p.bars[201].time++
}))test('post-source '+name+' blocks band approval',async()=>{
  const p=await page();await p.ok(band);
  change(p);
  const result=await p.ask('approve drawing');
  assert.equal(result.ok,false,result.text);
  assert.equal(p.layers.length,2);
});
test('forming price ticks and older history leave the approved coordinates intact',async()=>{
  const p=await page();await p.ok(band);
  p.bars.at(-1).high++;
  p.bars.unshift({...p.bars[0],time:p.bars[0].time-3600});
  await p.ok('approve drawing');p.paint();
  assert.deepEqual(p.ops.filter(([op])=>op==='moveTo'),[0.2,0.1764,0.1618,0.15].map(v=>['moveTo',188,v]));
});
