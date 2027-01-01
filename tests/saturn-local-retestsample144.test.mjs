import test from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function sample(){
  const p=historyPage();
  await p.ask('show a trade oppurtunity');
  const append=values=>{
    const b=p.bars.at(-1);
    Object.assign(b,values);
    p.bars.push({time:b.time+3600,open:10,high:11,low:9,close:10});
  };
  append({open:9,low:7});
  append({open:9});
  append({open:9,low:8});
  append({open:4,low:4,close:4});
  append({open:9,low:7});
  return {p,append};
}
test('count checks only while the original zone survived',async()=>{
  const {p}=await sample();
  const result=await p.ask('how many candles passed all four checks for demand since the scan?');
  assert.match(result.text,/Demand\. 2 of 3 passed all four checks\. 1 missed exactly one\. touch failed most often .*Invalidated on candle 4/s);
  assert.doesNotMatch(result.text,/Supply/);
  assert.match((await p.ask('what about the other side')).text,/Supply\. 0 of 5.*touch and body failed most often \(5 each\)/s);
  assert.deepEqual(p.layers,[]);
});
test('jump between matches without moving on a miss',async()=>{
  const {p}=await sample();
  await p.ask('summarise the retest checks since the opportunity scan');
  assert.match((await p.ask('show the first demand full retest')).text,/Candle 1 of 5.*demand · full retest.*4 of 4/s);
  assert.match((await p.ask('next candle')).text,/Candle 2 of 5/);
  assert.match((await p.ask('find the next full retest')).text,/Candle 3 of 5/);
  assert.match((await p.ask('find the next full retest')).text,/No full retest after candle 3/);
  assert.match((await p.ask('find the previous near miss')).text,/Candle 2 of 5.*touch · stopped passing/s);
  assert.match((await p.ask('next match')).text,/No near miss after candle 2/);
  assert.match((await p.ask('show the first missed touch')).text,/Candle 2 of 5/);
  assert.match((await p.ask('show the last full retest')).text,/Candle 3 of 5/);
});
test('a saved sample only expands on refresh and expires on its original clock',async()=>{
  const {p,append}=await sample();
  await p.ask('what changed since the scan');
  append({high:13,open:11});
  assert.match((await p.ask('which check failed most often for supply')).text,/0 of 5.*Later candles/s);
  assert.match((await p.ask('refresh the retest comparison')).text,/1 of 6/);
  p.setNow(120999);
  assert.match((await p.ask('show the last full retest')).text,/Candle 6 of 6/);
  p.setNow(121000);
  assert.match((await p.ask('which check failed most often')).text,/comparison expired/);
});
