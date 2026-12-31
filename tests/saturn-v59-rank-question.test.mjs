import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

const demand={side:'demand',index:179,move:5,count:9};
const supply={side:'supply',index:182,move:6,count:10};
for(const earlySupply of [false,true]){
 test('pending explanations follow chart order with '+(earlySupply?'supply':'demand')+' first',async()=>{
  const p=historyPage();
  // Candle 144 changes the maximum after the supply retest at 142 but
  // leaves the number of completed supply and demand observations intact.
  if(earlySupply)p.bars[144].low=1;
  const rows=earlySupply?[{...supply,index:142,move:10},demand]:[demand,supply];
  const before=structuredClone(p.bars);
  const ask=async q=>{
   const result=await p.ask(q);
   assert.ok(result.ok,q+' — '+result.text);
   return result.text;
  };
  const comparison=await ask('which side had stronger retests');
  assert.match(comparison,/Supply: 10 complete.*Demand: 9 complete/i);
  const preview=await ask('mark the strongest retest on each side');
  assert.match(preview,/preview.*approve drawing/i);
  assert.deepEqual(Array.from(preview.matchAll(/Historical (supply|demand)/gi),m=>m[1].toLowerCase()),rows.map(x=>x.side));
  p.setNow(6000);
  const why=await ask('why those markers');
  assert.match(why,/strongest|largest|highest|biggest/i);
  assert.match(why,/5 (?:completed )?candles/i);
  assert.match(why,/supply/i);
  assert.match(why,/demand/i);
  for(const [i,row] of rows.entries()){
   p.setNow(11000+i*5000);
   const answer=await ask(i?'why marker two':'why marker one');
   assert.match(answer,new RegExp('marker '+(i+1),'i'));
   assert.ok(answer.toLowerCase().includes(row.side),answer);
   assert.match(answer,new RegExp('\\b'+row.move+' (?:price )?units?\\b','i'));
   assert.match(answer,new RegExp('\\b'+row.count+' (?:completed? |eligible |matching )?(?:retests?|examples?|matches|results|cases|observations)|\\b'+row.count+' completed?\\b','i'));
   assert.equal(p.layers.length,0);
  }
  p.setNow(28000);
  assert.match(await ask('how long do i have'),/\b3 seconds\b/i);
  assert.equal(p.layers.length,0);
  await ask('approve drawing');
  assert.equal(p.layers.length,1);
  p.paint();
  const labels=p.ops.filter(x=>x[0]==='fillText'&&/^Retest /.test(x[1]));
  for(const [i,row] of rows.entries()){
   assert.equal(labels.find(x=>x[1]==='Retest '+(i+1))?.[2],row.index+8);
  }
  await ask('undo Saturn drawing');
  assert.equal(p.layers.length,0);
  assert.deepEqual(p.bars,before);
 });
}
