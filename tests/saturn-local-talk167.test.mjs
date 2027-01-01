import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-talk.js';
import desk from '../assets/pet-desk.js';

function readings(values){
 let time=1000,answer='';
 const t=S.create({desk,now:()=>time});
 for(const price of values){
  const silver=price===null,key=silver?'xag':'xau',q=desk.called(key)+' price';
  t.hear();t.rewrite(q,answer);t.did(q,'read',{market:key,intent:'price'});
  answer=silver?'Silver is 31.000, down 2.25% on the previous day’s close. Today’s range so far 30.000 – 32.000. OANDA mid price; days run on UTC.':
    'Gold is '+price.toFixed(1)+', up 1.00% on the previous day’s close. Today’s range so far 90.0 – 120.0. OANDA mid price; days run on UTC.';
  time+=1000;
 }
 return {advance:ms=>time+=ms,ask(q){
  t.hear();
  const r=t.rewrite(q,answer);
  assert.ok(r?.text&&!r.ask,q);
  return answer=r.text;
 }};
}
test('rank only displayed values for this market, preserving the request interval and correction history',()=>{
 const f=readings([100,102,null,106,105,103]);
 assert.match(f.ask('what was the biggest swing in my displayed prices?'),/Rise of 6 .*100 → 106.*5 displayed prices/s);
 assert.match(f.ask('how long did that move take?'),/3 seconds apart.*duration is unknown/);
 assert.match(f.ask('use consecutive pairs'),/Rise of 4 .*102 → 106/);
 assert.match(f.ask('i meant the opposite direction'),/Drop of 2 .*105 → 103/);
 assert.match(f.ask('undo that swing correction'),/Rise of 4/);
 assert.match(f.ask('how did you measure that?'),/ranked 4 pairs/);
});
test('distinguish the first displayed return from the final partial recovery',()=>{
 const f=readings([105,101,106,103]);
 assert.match(f.ask('find the biggest drop in the recent quotes'),/Drop of 4/);
 assert.match(f.ask('how much did it recover?'),/reading 3 at 106.*Reversed by 2 \(50%/s);
 assert.match(f.ask('just the last two'),/Drop of 3/);
 assert.match(f.ask('did it recover?'),/no later displayed/);
});
test('stable tied positions, failed navigation and expiry',()=>{
 const f=readings([100.1,100.3,100.1]);
 assert.match(f.ask('show the largest move across my saved prices'),/Rise of 0.2.*1 of 2/s);
 assert.match(f.ask('next tied move'),/Drop of 0.2.*2 of 2/s);
 assert.match(f.ask('next tied move'),/kept the selected pair/);
 assert.match(f.ask('show all tied moves'),/Readings 1 to 2.*Readings 2 to 3/s);
 f.advance(298000);
 assert.match(f.ask('previous tied move'),/expired/);
});
test('selected endpoints bound the comparison independently of later quotes',()=>{
 const f=readings([100,101,99,110]);
 f.ask('list saved prices');f.ask('compare quotes one and three');
 assert.match(f.ask('show the biggest swing between those two quotes'),/Drop of 2 .*101 → 99/);
 assert.match(f.ask('show the price path'),/100 → 101 → 99/);
});
