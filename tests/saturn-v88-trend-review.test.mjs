import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function line(){
  const p=historyPage();
  p.bars[195].low=6;
  p.bars[198].high=12;
  // An overnight gap still counts as a single chart interval.
  for(const bar of p.bars.slice(197)) bar.time+=86400;
  assert.ok((await p.ask('draw a trend line from low 5 candles ago to high 2 candles ago')).ok);
  assert.ok((await p.ask('approve drawing')).ok);
  return p;
}

for(const [name,change] of Object.entries({
  'revised low':bars=>bars[195].low++,
  'revised high':bars=>bars[198].high++,
  'missing candle between anchors':bars=>bars.splice(196,1),
  'backfill after final anchor':bars=>bars.splice(199,0,{...bars[198],time:bars[198].time+60}),
  'shifted timestamp':bars=>bars[197].time++,
  'unloaded source':bars=>bars.splice(0,196)
})){
  test('projection refuses stale evidence after '+name,async()=>{
    const p=await line();
    assert.ok((await p.ask('show trend line crosses')).ok);
    change(p.bars);
    const r=await p.ask('compare the forming candle');
    assert.equal(r.ok,false,r.text);
    assert.equal((await p.ask('review my trend line on drawing 1')).ok,false);
    assert.equal(p.layers.length,1);
  });
}

test('projection advances per bar across clock gaps, ignoring history before source and non-anchor prices',async()=>{
  const p=await line();
  p.bars[198].low--;
  p.bars.splice(0,195);
  p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+86400});
  const r=await p.ask('where is price relative to my trend line');
  assert.ok(r.ok,r.text);
  assert.match(r.text,/Approval price 10 vs 16.*completed close 10 vs 16.*Forming price 10 vs 18/);
});
