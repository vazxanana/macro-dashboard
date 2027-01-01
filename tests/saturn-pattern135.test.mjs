import test from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';
import map from '../assets/saturn-market.js';
import tasks from '../assets/pet-tasks.js';

const shoulders=[10,11,14,12,11,10,12,14,18,15,12,10,12,13,14,12,11];
const triangle=[10,11,18,12,9,2,8,13,16,12,9,4,7,10,11];
function page(t,values){
  const prior=globalThis.AureumSaturnMap;
  globalThis.AureumSaturnMap=map;
  t.after(()=>{if(prior)globalThis.AureumSaturnMap=prior;else delete globalThis.AureumSaturnMap;});
  const p=historyPage();
  // One additional, forming candle. Neither extreme may affect the pattern.
  p.bars.splice(0,p.bars.length,...values.map((v,i)=>({time:1700000000+i*3600,open:v+.1,high:v+.5,low:v-.5,close:v})),
    {time:1700000000+values.length*3600,open:10,high:999,low:1,close:10});
  return p;
}
for(const [q,values,expected] of [
  ['draw the triangle',triangle,/Potential symmetrical triangle between 4.5 and 14.5/],
  ['show me the chart patterns on screen',triangle,/Potential symmetrical triangle/],
  ['draw trend lines',triangle,/Falling resistance.*Rising support/],
  ['mark head and shoulders',shoulders,/Head and shoulders.*neckline 9.5/],
  ['mark the inverse head & shoulders',shoulders.map(v=>30-v),/Inverse head and shoulders.*neckline/],
  ['Saturn, can you mark the pattern here?',shoulders,/Head and shoulders/],
  ['mark FVG',[...Array(48).fill(10),15,16],/open three-candle gaps.*upward 2/],
  ['draw key levels and liquidity',triangle,/Resistance · BSL.*Support · SSL/],
  ['analyse this chart',triangle,/Resistance · BSL.*Support · SSL/]
])test(q+' waits for approval and undoes as one drawing',async t=>{
  const p=page(t,values),result=await p.ask(q);
  assert.equal(result.ok,true,result.text);
  assert.match(result.text,expected);
  assert.match(result.text,/approve drawing/);
  assert.doesNotMatch(result.text,/999/);
  assert.equal(p.layers.length,0);
  assert.ok((await p.ask('approve drawing')).ok);
  assert.equal(p.layers.length,1);
  assert.ok((await p.ask('undo last drawing')).ok);
  assert.equal(p.layers.length,0);
});
test('unmatched specific patterns do not silently draw unrelated levels',async t=>{
  const p=page(t,shoulders);
  for(const q of ['mark the triangle','show inverse head and shoulders','mark order blocks','draw a descending triangle']){
    const result=await p.ask(q);
    assert.equal(result.ok,false,q);
    assert.match(result.text,/No drawing queued/);
    assert.equal((await p.ask('approve drawing')).ok,false);
  }
  assert.deepEqual(p.layers,[]);
});
test('a requested symbol or timeframe must match the chart before any scan',async t=>{
  const p=page(t,triangle);
  for(const [q,expected] of [
    ['show the key levels on BTCUSDT H4',/Select btc 4h/],
    ['mark FVG on ethereum',/Select eth/],
    ['draw a triangle on gold 15m',/Select xau 15m/],
    ['draw key levels on XYZ',/supported chart/],
    ['do TA on bitcoin 99h',/supported chart/],
    ['mark key levels and approve drawing',/Nothing applied/]
  ]){
    const r=await p.ask(q);
    assert.equal(r.ok,false,q);
    assert.match(r.text,expected);
  }
  assert.equal(p.layers.length,0);
  assert.equal(tasks.plan('mark previous day levels')[0].what,'day');
});
