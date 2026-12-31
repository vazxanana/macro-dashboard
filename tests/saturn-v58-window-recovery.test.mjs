import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

for(const [window,choice,both] of [
 ['three','both reversals',true],
 ['ten','the faster return',false]
])test('recover from a '+window+'-candle window and preserve '+choice+' until approval',async()=>{
 const p=historyPage();
 p.bars[195].close=9;
 const original=structuredClone(p.bars),existing={};
 p.layers.push(existing);
 async function ask(q,ok=true){
  const result=await p.ask(q);
  assert.equal(result.ok,ok,q+' — '+result.text);
  assert.deepEqual(p.layers,[existing]);
  assert.deepEqual(p.bars,original);
  return result.text;
 }
 const failed=await ask('compare the last two supply retests over '+window+' candles and trace '+choice,false);
 assert.match(failed,/\b(?:5|five)(?:[- ](?:completed |closed )?candles?)\b/i);
 const reason=await ask('why five candles');
 assert.match(reason,/marker 1[^]*?candle 5\b/i);
 assert.match(reason,/marker 2[^]*?candle 2\b/i);
 const preview=await ask('use that window');
 assert.match(preview,/approve drawing/i);
 if(!both)assert.match(preview,/trace marker 2/i);
 const receipt=await p.ask('approve drawing');
 assert.equal(receipt.ok,true,receipt.text);
 assert.equal(p.layers.length,2);
 assert.equal(p.layers[0],existing);
 p.paint();
 const labels=p.ops.filter(x=>x[0]==='fillText').map(x=>x[1]);
 assert.ok(labels.includes('Retest 1')&&labels.includes('Retest 2'));
 assert.ok(labels.includes('#2 low 9')&&labels.includes('#2 return 10'));
 assert.equal(labels.includes('#1 low 5'),both);
 assert.equal(labels.includes('#1 return 11'),both);
 assert.deepEqual(p.bars,original);
});

for(const [limit,n] of [['shortest',4],['longest',14]])test('choose the '+limit+' valid demand window without resetting the deadline',async()=>{
 const p=historyPage();
 p.bars[188].close=9;
 const failed=await p.ask('compare the last two demand retests over one candle and trace both reversals');
 assert.match(failed.text,/Try 4 candles/);
 assert.match((await p.ask('which windows work')).text,/4 to 14 completed candles/);
 p.setNow(28000);
 const preview=await p.ask('use the '+limit+' window');
 assert.match(preview.text,new RegExp('Within '+n+' completed candles.*Historical demand.*within 3 seconds'));
 assert.equal(p.layers.length,0);
 p.setNow(31000);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('a tied ranking requires an explicit scope change',async()=>{
 const p=historyPage();
 Object.assign(p.bars[195],{close:9,low:4});
 const result=await p.ask('compare the last two supply retests over one candle and trace the larger reversal');
 assert.match(result.text,/ranking ties/i);
 assert.match((await p.ask('why that window')).text,/trace both/i);
 assert.equal((await p.ask('use that window and trace both')).ok,true);
 assert.equal(p.layers.length,0);
 assert.equal((await p.ask('approve drawing')).ok,true);
 assert.equal(p.layers.length,1);
});
test('no window offered when one path never returns',async()=>{
 const p=historyPage();
 const result=await p.ask('compare the last two supply retests over three candles and trace both reversals');
 assert.match(result.text,/No shared window/);
 assert.doesNotMatch(result.text,/use that window/i);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});

test('suggestions agree with exhaustive previews for windows from 1 to 50',async()=>{
 for(const side of ['supply','demand','']){
  const cases=[];
  for(let n=1;n<=50;n++){
   const p=historyPage();
   p.bars[188].close=9;p.bars[195].close=9;
   const reply=await p.ask('compare the last two '+side+' retests over '+n+' candles and trace both reversals');
   assert.equal(p.layers.length,0);
   cases.push({n,reply,p});
  }
  const feasible=cases.filter(x=>x.reply.ok).map(x=>x.n);
  assert.ok(feasible.length);
  for(const {n,reply,p} of cases){
   if(reply.ok)continue;
   const best=feasible.reduce((a,b)=>Math.abs(a-n)<=Math.abs(b-n)?a:b);
   assert.match(reply.text,new RegExp('Try '+best+' candles'));
   const retry=await p.ask('use that window');
   assert.equal(retry.ok,true);
   assert.match(retry.text,new RegExp('Within '+best+' completed candles'));
   assert.equal(p.layers.length,0);
  }
 }
});
