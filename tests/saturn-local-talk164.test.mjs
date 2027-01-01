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
test('answer displayed-range questions immediately, show the maths and retain the intended edge',()=>{
 const p=fixture();
 p.read('xau',gold);
 assert.match(p.ask("how far from today's high?"),/10 below the high.*No refresh/);
 assert.match(p.ask('and the other end?'),/50 above the low/);
 assert.match(p.ask('how wide is that range?'),/60 wide/);
 assert.match(p.ask('where is it in the range?'),/83.33%/);
 assert.match(p.ask('how did you calculate that?'),/2500 − 2450.*2510 − 2450.*83.33%/);
 assert.match(p.ask('what about the midpoint?'),/2480.*20 above/);
});
test('hypotheticals work on a private copy, including out of range and exact ties',()=>{
 const p=fixture();
 p.read('xau',gold);
 assert.match(p.ask('is it closer to the high or low?'),/Closer to the high/);
 assert.match(p.ask('what if it was 2,480.0?'),/Hypothetical.*50%/);
 assert.match(p.ask('is it nearer to the high or low?'),/Exactly halfway/);
 assert.match(p.ask('what if it were 2,525.0?'),/15 above the reported range/);
 assert.match(p.ask('what about the original price?'),/^83.33%/);
 assert.match(p.ask('list saved quotes'),/gold .*2500 /);
});
test('ask which of two compared quotes, then reuse the requested question and compare positions',()=>{
 const p=fixture();
 p.read('xau',gold);p.read('xag',silver);
 p.ask('compare the last two quotes');
 assert.match(p.ask('how far off the low?'),/first or second/);
 assert.match(p.ask('second quote'),/1 above the low.*silver/);
 assert.match(p.ask('compare their range positions'),/first quote was higher.*33.33 percentage points.*83.33%.*50%/s);
 assert.match(p.ask('what about the first quote?'),/83.33%.*gold/);
});
test('reject expired or previous UTC day quotes and avoid undefined percentages on a flat range',()=>{
 const p=fixture(86399000);
 p.read('xau',gold);
 p.ask('where was it in the range?');
 p.advance(1000);
 assert.match(p.ask('the midpoint'),/recent displayed price/);
 const f=fixture();
 f.read('xau',gold.replace('2,450.0','2,500.0').replace('2,510.0','2,500.0'));
 assert.match(f.ask('range position'),/no range percentage/);
 f.advance(300000);
 assert.match(f.ask('how wide is the range?'),/recent displayed price/);
});
