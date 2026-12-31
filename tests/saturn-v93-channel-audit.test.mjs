import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function sample(delta=0){
  const p=historyPage();
  p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,r.text);return r.text;};
  p.bars[195].low=p.bars[198].low=8;
  for(const field of ['low','high']){
    await p.ok('draw a trend line from '+field+' 5 candles ago to '+field+' 2 candles ago');
    await p.ok('approve drawing');
  }
  for(const [close,low=close,high=close] of [[10],[10],[11.2,11.2,11.3],[10],[7.8-delta,7.7-delta],[10]]){
    const b=p.bars.at(-1);
    Object.assign(b,{open:close,close,high,low});
    p.bars.push({...b,time:b.time+3600});
  }
  await p.ok('review the channel between trendlines 1 and 2');
  return p;
}

for(const mode of ['relative','use price units','include wicks']){
  test('opposite decimal excursions remain tied in '+mode,async()=>{
    const p=await sample();
    const result=await p.ok('compare channel breaks 1 and 2');
    assert.match(mode==='relative'?result:await p.ok(mode),/Equal excursions/);
  });
}
test('a real price difference still wins',async()=>{
  const p=await sample(0.000001);
  assert.match(await p.ok('compare channel breaks 1 and 2'),/Break 2 went further/);
  assert.match(await p.ok('use price units'),/Break 2 went further/);
});
test('a no-op replacement does not displace the prior measurement undo',async()=>{
  const p=await sample();
  await p.ok('compare channel breaks 1 and 2');
  await p.ok('use price units');
  await p.ask('replace second one with latest');
  assert.match(await p.ok('undo episode comparison edit'),/percentage/);
});
