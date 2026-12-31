import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function clarify(){
 const p=historyPage();
 p.bars[195].close=p.bars[188].close=9;
 // Give the latest supply retest six closed bars without a newer demand touch.
 Object.assign(p.bars[199],{low:9,open:10});
 p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600});
 const first=await p.ask('compare the last two retests and trace both reversals');
 assert.match(first.text,/Within 5 completed candles.*Trace both reversals.*approve drawing/i);
 const question=await p.ask('try the other side over six candles and trace the faster return');
 assert.match(question.text,/supply or demand/i);
 assert.equal(p.layers.length,0);
 return p;
}
for(const [answer,sides,turn] of [
 ['demand please',['demand','demand'],3],
 ['supply',['supply','supply'],2],
 ['both sides',['demand','supply'],2]
]){
 test('clarification keeps the requested window and ranking for '+answer,async()=>{
  const p=await clarify();
  const result=await p.ask(answer);
  assert.equal(result.ok,true,result.text);
  assert.deepEqual(Array.from(result.text.matchAll(/Historical (supply|demand)/g),m=>m[1]),sides);
  assert.ok(result.text.includes('Marker 2 returned first, on candle '+turn+'. Within 6 completed candles.'));
  assert.match(result.text,/Trace marker 2.*approve drawing/i);
  assert.equal(p.layers.length,0);
  assert.equal((await p.ask('approve drawing')).ok,true);
  assert.equal(p.layers.length,1);
  p.paint();
  const labels=p.ops.filter(x=>x[0]==='fillText').map(x=>x[1]);
  assert.ok(labels.includes(sides[1]==='demand'?'#2 high 11':'#2 low 9'));
  assert.ok(!labels.some(label=>label.startsWith('#1 ')));
 });
}
test('never mind dismisses a clarification and revokes the first preview',async()=>{
 const p=await clarify();
 const cancel=await p.ask('never mind');
 assert.equal(cancel.ok,true,cancel.text);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});

for(const [answer,side] of [['the first one','supply'],['the second one','demand']]){
 test('spoken option order survives a reminder and edits — '+answer,async()=>{
  const p=await clarify();
  p.setNow(24000);
  assert.match((await p.ask('say that again')).text,/supply or demand.*6 candles.*faster return.*7 seconds/i);
  assert.match((await p.ask('actually make it five bars')).text,/supply or demand.*5 candles.*faster return/i);
  assert.match((await p.ask('trace both instead')).text,/supply or demand.*5 candles.*both reversals/i);
  const preview=await p.ask(answer);
  assert.match(preview.text,/Within 5 completed candles.*Trace both reversals.*within 7 seconds/i);
  assert.deepEqual(Array.from(preview.text.matchAll(/Historical (supply|demand)/g),m=>m[1]),[side,side]);
  assert.equal(p.layers.length,0);
 });
}
test('invalid length leaves prior valid choices available',async()=>{
 const p=await clarify();
 assert.match((await p.ask('make it 80 candles')).text,/1 to 50/);
 assert.match((await p.ask('how long do I have?')).text,/6 candles.*faster return.*30 seconds/i);
 assert.match((await p.ask('go with demand')).text,/6 completed candles.*Historical demand/i);
});
