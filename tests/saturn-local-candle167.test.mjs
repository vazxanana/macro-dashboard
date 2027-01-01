import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function fixture(){
 const p=historyPage();
 assert.match((await p.ask('give me a quick chart read')).text,/Possible demand retest/);
 return p;
}
test('substitute a consistent last candle while keeping earlier zones, real bars and drawing layers intact',async()=>{
 const p=await fixture(),before=JSON.stringify(p.bars);
 let reads=0;p.cx.bars=()=>{reads++;return p.bars;};
 const req=tasks.chartRequest('What if the high was 13 and close was 8 for supply?',p.env);
 assert.equal(req.owns(),true);
 assert.equal(req.setup(),req.review());
 assert.equal(reads,0);
 const r=await tasks.run(req.setup(),p.env);
 assert.match(r.text,/Hypothetical only.*Supply would pass all four.*2\/4 → 4\/4.*touch now passes.*body now passes/s);
 assert.equal(reads,1);
 assert.match((await p.ask('why did it fail the body check?')).text,/actual fail.*trial pass/s);
 assert.equal((await p.ask('mark that setup')).ok,false);
 assert.match((await p.ask('what about the other side')).text,/Demand would miss/);
 assert.equal(JSON.stringify(p.bars),before);
 assert.deepEqual(p.layers,[]);
});
test('repair a single field without changing the original and return to actual evidence',async()=>{
 const p=await fixture();
 assert.match((await p.ask('what if the last candle had closed at 9?')).text,/close 10 → 9/);
 assert.match((await p.ask('sorry, I meant 8')).text,/close 10 → 8/);
 assert.match((await p.ask('undo candle change')).text,/close 10 → 9/);
 assert.match((await p.ask('redo candle change')).text,/close 10 → 8/);
 assert.match((await p.ask('back to the real candle')).text,/Actual candle.*Possible demand retest/s);
});
test('invalid ranges and duplicate fields preserve the comparison',async()=>{
 const p=await fixture();
 await p.ask('what if it closed at 9?');
 assert.equal((await p.ask('what if it closed at 12?')).ok,false);
 assert.equal((await p.ask('what if the high was 14 and high was 15?')).ok,false);
 assert.match((await p.ask('compare with the actual candle')).text,/close 10 → 9/);
 assert.match((await p.ask('what if the high was 14 and close was 12?')).text,/high 11 → 14.*close 10 → 12/s);
 assert.equal((await p.ask('redo candle change')).ok,false);
});
test('queued corrections cannot replace a newer trial or bypass the original review lifetime',async()=>{
 for(const change of [p=>p.setNow(31000),p=>p.bars.at(-2).low--,p=>p.state.activeChart=2]){
  const p=await fixture();
  await p.ask('what if it closed at 9?');
  const stale=tasks.chartRequest('actually 8',p.env).setup();
  await p.ask('actually 8.5');
  assert.equal((await tasks.run(stale,p.env)).ok,false);
  assert.match((await p.ask('what changed?')).text,/close 10 → 8.5/);
  change(p);
  assert.equal((await p.ask('what changed?')).ok,false);
 }
});
