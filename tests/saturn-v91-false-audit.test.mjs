import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function sample(){
  const p=historyPage();
  p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,r.text);return r.text;};
  await p.ok('draw a trend line from low 5 candles ago to low 2 candles ago');
  await p.ok('approve drawing');
  p.add=(close,low=close)=>{
    const b=p.bars.at(-1);
    Object.assign(b,{open:close,close,high:close,low});
    p.bars.push({...b,time:b.time+3600});
  };
  p.add(8,1);
  p.add(7,6);
  p.add(8,2);
  p.add(10);
  return p;
}

for(const q of ['inspect selected false breakout','inspect first line event']){
  test('closing peak stays selected after '+q,async()=>{
    const p=await sample();
    await p.ok('summarize trendline false breakouts');
    assert.match(await p.ok('show deepest closing overshoot'),/close 7.*2 below/);
    await p.ok(q);
    assert.match(await p.ok('show the overshoot candle'),/low 6, close 7 vs projected 9/);
    assert.match(await p.ok('show deepest overshoot'),/low 2.*7 below/);
    assert.match(await p.ok('show the overshoot candle'),/low 2, close 8 vs projected 9/);
  });
}

test('50-bar return includes equality on the intervening 49 closes',async()=>{
  const p=await sample();
  for(let i=0;i<49;i++)p.add(9);
  p.add(8);
  assert.match(await p.ok('summarize trendline false breakouts within 50 bars'),/2 returned.*Median recovery time 26.5/);
  assert.match(await p.ok('how many failed to return within 49 bars'),/1 of 2/);
});

test('refresh cannot silently bridge a missing previously observed forming candle',async()=>{
  const p=await sample();
  await p.ok('summarize trendline false breakouts');
  p.bars.at(-1).time+=3600;
  p.add(8);
  const r=await p.ask('refresh breakout history');
  assert.equal(r.ok,false,r.text);
});
