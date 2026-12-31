import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function page(prices){
  const p=historyPage();
  p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,r.text);return r.text;};
  for(const field of ['low','high']){
    await p.ok('draw a trend line from '+field+' 5 candles ago to '+field+' 2 candles ago');
    await p.ok('approve drawing');
  }
  p.add=close=>{
    const b=p.bars.at(-1);
    Object.assign(b,{open:close,close,high:close,low:close});
    p.bars.push({...b,time:b.time+3600});
  };
  for(const c of [10,...prices])p.add(c);
  await p.ok('review channel streaks between trendlines 1 and 2');
  return p;
}

for(const q of ['refresh channel streaks','refresh line comparison']){
  test('missing midpoint cannot silently merge previously distinct runs on '+q,async()=>{
    const p=await page([9,9.5,10,9,9.5]);
    assert.match(await p.ok('inspect run 1'),/2 consecutive closes.*midpoint close/);
    p.bars.splice(203,1);
    const r=await p.ask(q);
    assert.equal(r.ok,false,r.text);
  });
}
test('refresh permits corrected prices, prepended candles, and appended closes across gaps',async()=>{
  const p=await page([9,9.5,10,9,9.5]);
  Object.assign(p.bars[203],{open:9,close:9,high:9,low:9});
  p.bars.unshift({...p.bars[0],time:p.bars[0].time-3600});
  p.add(9);p.bars.at(-1).time+=86400;
  assert.match(await p.ok('refresh channel streaks'),/1 observed run.*6 consecutive closes/);
});
test('relative comparison preserves the selected run and its actual interruption',async()=>{
  const p=await page([9,10,11,11,12,9]);
  await p.ok('inspect run 2');
  await p.ok('compare with the previous run');
  assert.match(await p.ok('what interrupted it'),/Run 2.*outside close.*close 12/);
});
test('longest half identifies a sole eligible side even across midpoint interruptions',async()=>{
  const p=await page([9,9.5,10,9]);
  assert.match(await p.ok('which half had the longest streak'),/lower half, 2 consecutive closes/);
});
