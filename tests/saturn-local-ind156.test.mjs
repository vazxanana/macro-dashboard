import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const I=require('../assets/saturn-indicators.js'),MS=require('../assets/ms-script.js');
function read(text){
  const result=I.parse('make an indicator '+text);
  assert.equal(result.ok,true,result.ask);
  return result.spec;
}
const squeeze='for a squeeze when Bollinger bands 20 with 2 deviations are inside Keltner 20 with 1.5 ATR 14';
function change(spec,words){
  const result=I.revise(words,spec);
  assert.ok(result?.spec,result?.ask||words);
  return result.spec;
}
test('explicit squeeze builds both comparisons and reports the actual averaging methods',()=>{
  const spec=read(squeeze),built=I.build(spec);
  assert.equal(built.overlay,true);
  for(const term of ['ta.ema(close, 20)','ta.sma(close, 20)','ta.stdev(close, 20)','ta.atr(14)',' and barstate.isconfirmed'])assert.ok(built.code.includes(term),term);
  assert.deepEqual(spec.cond.list.map(x=>x.op),['<','>']);
  assert.match(I.maths(spec).join(' '),/strictly inside.*simple average.*EMA 20.*ATR 14.*breakout direction/);
  assert.equal(I.parse('make a squeeze indicator').ok,false);
  assert.equal(I.parse('make an indicator '+squeeze+' then place an order').ok,false);
});
test('modify both edges together and reject invalid widths or lengths without touching the original',()=>{
  const original=read(squeeze);
  let next=change(original,'set Bollinger length to 15');
  next=change(next,'set Bollinger width to 1.75');
  next=change(next,'change Keltner length to 30');
  next=change(next,'set Keltner width to 2.25');
  next=change(next,'set ATR length to 10');
  for(const c of next.cond.list){
    assert.deepEqual([c.a.n,c.a.mult,c.b.a.n,c.b.b.a.v,c.b.b.b.n],[15,1.75,30,2.25,10]);
  }
  assert.match(I.revise('set Keltner width to 0',next).ask,/width/);
  assert.match(I.revise('set ATR length to 201',next).ask,/length/);
  assert.deepEqual(original,read(squeeze));
});
test('equal boundaries distinguish inclusive and strict states on flat candles',()=>{
  const rows=Array.from({length:80},(_,i)=>({time:1700000000+i*60,open:100,close:100,high:100,low:100,volume:10}));
  const spec=read(squeeze);
  function active(s){
    const out=MS.run('pine',I.build(s).code,rows);
    assert.ok(!out.error,out.error);
    const value=out.plots[0].v.at(-2);
    return value===true||Number.isFinite(value)&&value!==0;
  }
  assert.equal(active(spec),false);
  assert.equal(active(change(spec,'include touches')),true);
  const either=change(spec,'use either edge outside');
  assert.equal(either.cond.join,'or');
  assert.equal(active(either),false);
  const both=change(either,'use both edges outside');
  assert.equal(both.cond.join,'and');
  assert.deepEqual(both.cond.list.map(x=>x.op),['>','<']);
});
test('Keltner supports independently configured ATR length, individual boundary plots and crosses',()=>{
  const bands=read('of Keltner channel 22 with 1.75 ATR 11');
  assert.equal(bands.bands.n,11);
  const lines=read('of upper Keltner 22 with 1.75 ATR 11 and lower Keltner 22 with 1.75 ATR 11');
  assert.deepEqual(lines.plots.map(x=>x.op),['add','sub']);
  const cross=read('that marks when close crosses above upper Keltner 22 with 1.75 ATR 11');
  assert.match(I.build(cross).code,/ta\.atr\(11\).*ta\.crossover/s);
  assert.equal(I.parse('make an indicator of lower Keltner 10 with 2 ATR 999').ok,false);
});
