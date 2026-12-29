import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

function page(){
  const p=historyPage();
  p.bars.splice(7);
  p.bars.forEach((b,i)=>Object.assign(b,{open:10,close:i%2?12:10,low:9,high:15}));
  p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,r.text);return r.text;};
  return p;
}
for(const [source,h] of [['hl2',18],['hlc3',23],['ohlc4',20]]){
  test('constant decimal '+source+' source never creates phantom RSI changes',async()=>{
    const p=page();
    // Both decimal candles have the same price sum in integer tenths.
    p.bars.forEach((b,i)=>Object.assign(b,{open:1.3,close:1.4,low:(1+i%2)/10,high:(h-i%2)/10}));
    assert.match(await p.ok('SMA 2 of RSI 2 on '+source),/RSI 50, average 50, difference 0/);
    assert.match(await p.ok('show RSI crossings'),/0 side changes/);
  });
}
for(const q of ['use SMA 2','use close','change RSI period to 2']){
  test(q+' retains selected evidence if the formula did not change',async()=>{
    const p=page();
    await p.ok('SMA 2 of RSI 2');
    await p.ok('show first RSI crossing');
    await p.ok(q);
    assert.match(await p.ok('explain that crossover'),/Crossover 1 of 2/);
    assert.equal((await p.ask('undo RSI edit')).ok,false);
  });
}
test('one actual tick on a composite source is not smoothed away as rounding noise',async()=>{
  const p=page();
  p.bars.forEach((b,i)=>Object.assign(b,{open:1.3,close:1.4,low:(1+i%2)/10,high:(18-i%2)/10}));
  p.bars[5].high=1.700000001;
  assert.match(await p.ok('SMA 2 of RSI 2 on hl2'),/RSI 100, average 75, difference 25/);
});
