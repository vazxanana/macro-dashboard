import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function sample(){
  const p=historyPage();
  p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,r.text);return r.text;};
  for(const i of [195,198])Object.assign(p.bars[i],{open:10.00001,close:10.00005});
  for(const field of ['open','close']){
    await p.ok('draw a trend line from '+field+' 5 candles ago to '+field+' 2 candles ago');
    await p.ok('approve drawing');
  }
  for(const price of [10,10.00002,10.00003,10.00004,10.00003]){
    const b=p.bars.at(-1);
    Object.assign(b,{open:price,close:price,high:price,low:price});
    p.bars.push({...b,time:b.time+3600});
  }
  await p.ok('show channel position between trendlines 1 and 2');
  return p;
}

for(const [kind,pct] of [['midpoint',50],['lower half',25],['upper half',75]]){
  test('decimal channel position '+kind+' is '+pct+'%',async()=>{
    const p=await sample();
    assert.match(await p.ok('show '+kind+' closes'),new RegExp(kind+' at '+pct+'%'));
  });
}
test('latest shift is a verified transition even when the last close is neutral',async()=>{
  const p=await sample();
  assert.match(await p.ok('which half was the latest close in'),/Latest completed.*midpoint/);
  assert.match(await p.ok('inspect latest midpoint shift'),/Shift 1 of 1.*lower to upper/);
  assert.match(await p.ok('show the evidence'),/1 intervening midpoint close/);
});
test('nearby distinct closes remain distinguishable',async()=>{
  const p=await sample();
  p.bars.at(-2).close=10.000030001;
  p.bars.at(-2).high=10.000030001;
  assert.equal((await p.ask('show upper half closes')).ok,false);
  assert.match(await p.ok('refresh channel position'),/upper 2, lower 1, midpoint 1.*1 verified midpoint shift/);
});
