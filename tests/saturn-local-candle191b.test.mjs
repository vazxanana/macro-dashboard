import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
async function sample(){
 const p=historyPage();
 p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;};
 await p.ok('show a trade oppurtunity');
 await p.ok('what if the high was 13 and close was 8 for supply?');
 return p;
}
test('inspect real evidence without losing the trial or applying a drawing',async()=>{
 const p=await sample(),before=JSON.stringify(p.bars);
 assert.match(await p.ok('which real zones are available?'),/Actual close 10.*Trial close 8.*Demand.*Supply/s);
 assert.match(await p.ok('preview actual demand zone?'),/Actual close 10/);
 assert.match(await p.ok('show the hypothetical candle'),/close 10 → 8/);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.deepEqual(p.layers,[]);
 assert.equal(JSON.stringify(p.bars),before);
});
test('the explicit bridge uses the actual retest and waits for separate drawing approval',async()=>{
 const p=await sample();
 assert.match(await p.ok('preview actual retest'),/Real close 10.*Demand.*close 10.*approve drawing/s);
 assert.deepEqual(p.layers,[]);
 await p.ok('approve drawing');
 assert.equal(p.layers.length,1);
});
test('a scenario cannot move a prepared real preview to a different panel or revision',async()=>{
 for(const change of [async p=>p.ok('change high to 14'),p=>p.state.activeChart=2,p=>p.setNow(31001)]){
  const p=await sample(),queued=tasks.chartRequest('preview actual supply zone',p.env).setup();
  await change(p);
  assert.equal((await tasks.run(queued,p.env)).ok,false);
  assert.deepEqual(p.layers,[]);
 }
});
test('history uses each example’s own earlier zone and reveals subsequent close separately',async()=>{
 const p=await sample();
 const result=await p.ok('find earlier examples of the actual candle for demand');
 assert.match(result,/[1-9]\d* historical matches in 150 earlier windows/);
 assert.doesNotMatch(result,/Next recorded close/);
 assert.match(await p.ok('inspect example 1'),/demand.*Passed approach.*Passed touch.*Passed return.*Passed body/s);
 assert.match(await p.ok('what happened after that example?'),/Next recorded close/);
 assert.match(await p.ok('next example'),/Example 2/);
 assert.match(await p.ok('previous example'),/Example 1/);
 assert.match(await p.ok('how were these examples selected?'),/approach pass.*body pass/);
 assert.match(await p.ok('show example gaps'),/Invalid windows • 0/);
 assert.deepEqual(p.layers,[]);
});
test('history changes outside the original 50 candles invalidate derived examples',async()=>{
 const p=await sample();
 await p.ok('pin this scenario');
 await p.ok('find past examples of the pinned scenario for supply');
 p.bars[1].high++;
 assert.match((await p.ask('inspect example 1')).text,/Earlier candles changed/);
 assert.match(await p.ok('show pinned scenario'),/Reference/);
});
