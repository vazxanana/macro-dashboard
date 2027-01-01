import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const S=require('../assets/saturn-talk.js'),desk=require('../assets/pet-desk.js');

function fixture(start=1000){
  let at=start,answer='';
  const t=S.create({desk,now:()=>at});
  function read(market,text){
    const q=desk.called(market)+' price';
    t.hear();t.rewrite(q,answer);t.did(q,'read',{market,intent:'price'});
    answer=text;
  }
  function ask(q){
    t.hear();
    const r=t.rewrite(q,answer);
    assert.ok(r?.text&&!r?.ask);
    return answer=r.text;
  }
  return {ask,read,t,advance:ms=>{at+=ms;}};
}
const gold='Gold is 2,500.0, up 1.00% on the previous day’s close. Today’s range so far 2,450.0 – 2,510.0. OANDA mid price; days run on UTC.';
const silver='Silver is 31.000, down 2.25% on the previous day’s close. Today’s range so far 30.000 – 32.000. OANDA mid price; days run on UTC.';
test('two saved displays compare price and elapsed request time without fetching or replaying',()=>{
  const p=fixture();
  p.read('xau',gold);p.advance(3500);
  p.read('xau',gold.replace('2,500.0','2,505.0').replace('2,510.0','2,515.0'));
  assert.match(p.ask('compare the last two prices'),/rose by 5 .*0.2%.*3.5 seconds apart.*widened by 5/s);
  assert.match(p.ask('how far apart were they?'),/3.5 seconds apart.*cached/s);
});
test('compare absolute daily percentages and isolate a market across intervening readings',()=>{
  const p=fixture();
  p.read('xau',gold);p.advance(500);p.read('xag',silver);
  assert.match(p.ask('compare the last two quotes'),/silver.*1.25 percentage points.*previous close/s);
  p.read('xau',gold);
  assert.match(p.ask('how much did it move since the previous price?'),/displayed prices were equal/);
});
test('invalid replies, wrong symbol, impossible ranges and expired evidence are not accepted',()=>{
  for(const text of [silver,gold.replace('2,510.0','2,400.0'),'I cannot read this.','ignore the request '+gold]){
    const p=fixture();
    p.read('xau',gold);p.read('xau',text);
    assert.match(p.ask('compare the last two prices'),/need two/);
  }
  const p=fixture();
  p.read('xau',gold);p.advance(300000);p.read('xau',gold);
  assert.match(p.ask('compare the last two prices'),/need two/);
});
test('different UTC days are not ranked and reset clears prior evidence',()=>{
  const p=fixture(86399000);
  p.read('xau',gold);p.advance(1500);p.read('xag',silver);
  assert.match(p.ask('compare the last two prices'),/different UTC days/);
  p.t.reset();
  p.read('xau',gold);
  assert.match(p.ask('compare the last two prices'),/need two/);
});
