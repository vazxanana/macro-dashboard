import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const compare='what changed since the opportunity scan?';
function close(p,props={}){
  const b=p.bars.at(-1);
  Object.assign(b,props);
  p.bars.push({time:b.time+3600,open:10,high:11,low:9,close:10});
}
async function start(){
  const p=historyPage();
  await p.ask('show a trade oppurtunity');
  return p;
}
test('the forming candle never changes the comparison',async()=>{
  const p=await start();
  Object.assign(p.bars.at(-1),{open:11,high:13});
  assert.match((await p.ask(compare)).text,/No new completed/);
  close(p);
  assert.match((await p.ask(compare)).text,/Demand .*2 of 4.*touch · stopped passing.*Supply .*4 of 4.*body · started passing/s);
  assert.match((await p.ask('which checks started passing on supply')).text,/touch · started passing/);
  assert.match((await p.ask('what about the other side')).text,/Demand .*No checks in/s);
  assert.match((await p.ask('which checks still pass')).text,/approach · still passes/);
  assert.deepEqual(p.layers,[]);
});
test('a later return cannot silently restore a broken zone',async()=>{
  const p=await start();
  close(p,{low:3,close:4});
  close(p,{low:7,open:9});
  assert.match((await p.ask(compare)).text,/Demand was invalidated .*close at 4/);
  assert.match((await p.ask('first candle')).text,/Candle 1 of 2/);
  const queued=tasks.setupReviewTurn('next candle',p.env);
  await p.ask('only supply');
  assert.match((await tasks.run(queued,p.env)).text,/comparison moved on/);
  assert.match((await p.ask('previous candle')).text,/kept the previous selection/);
  assert.match((await p.ask('next candle')).text,/Candle 2 of 2.*Supply/s);
});
test('navigation freezes the sample until refresh and detects edits',async()=>{
  const p=await start();
  close(p);
  await p.ask(compare);
  close(p);
  assert.match((await p.ask('latest candle')).text,/Candle 1 of 1.*Later candles/s);
  assert.match((await p.ask('refresh the opportunity comparison')).text,/Candle 2 of 2/);
  p.bars.at(-3).high=14;
  assert.match((await p.ask('repeat the breakdown')).text,/recorded candles changed/);
});
test('the original forming candle and the two minute window matter',async()=>{
  const p=await start();
  p.bars.at(-1).time+=3600;
  assert.match((await p.ask(compare)).text,/first candle after the scan is unavailable/);
  const q=await start();
  close(q);
  await q.ask(compare);
  q.setNow(120999);
  await q.ask('only demand');
  q.setNow(121000);
  assert.match((await q.ask('only supply')).text,/comparison expired/);
});
