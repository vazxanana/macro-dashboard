import test from 'node:test';
import assert from 'node:assert/strict';
import api from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function marked(q='mark A and V levels'){
 const p=historyPage();
 for(const bar of p.bars)Object.assign(bar,{open:100,close:100,high:101,low:99});
 p.bars[140].high=116;
 p.bars[150].low=84;
 p.bars[160].high=110;
 p.bars[170].low=90;
 const receipt=await api.run(api.directDrawing(q,p.env),p.env);
 assert.ok(receipt.ok,receipt.text);
 const close=(price,high=Math.max(101,price),low=Math.min(99,price))=>{
  const current=p.bars.at(-1);
  Object.assign(current,{high,low,close:price});
  p.bars.push({time:current.time+3600,open:100,close:100,high:101,low:99});
  return current.time;
 };
 return {p,receipt,close,start:()=>api.swingWatch(receipt,p.env)};
}

test('a forming candle, a wick through a level and a close exactly at either level never trigger alerts',async()=>{
 const {p,close,start}=await marked();
 const watch=start();
 assert.equal(watch.count,4);
 const quiet={events:[],remaining:4};
 assert.deepEqual(watch.check(),quiet);
 Object.assign(p.bars.at(-1),{high:125,low:70,close:119});
 assert.deepEqual(watch.check(),quiet);
 close(100,125,70);
 close(110);
 close(90);
 assert.deepEqual(watch.check(),quiet);
 const time=close(111);
 assert.deepEqual(watch.check(),{events:[{side:'A',price:110,time,close:111}],remaining:3});
 assert.deepEqual(watch.check(),{events:[],remaining:3});
});

test('multiple bars between checks retain the first break of each level and do not repeat',async()=>{
 const {close,start}=await marked();
 const watch=start();
 const low=close(89),high=close(111);
 close(100);
 close(88);
 close(112);
 const update=watch.check();
 assert.equal(update.remaining,2);
 assert.deepEqual(update.events.slice().sort((a,b)=>a.time-b.time),[
  {side:'V',price:90,time:low,close:89},{side:'A',price:110,time:high,close:111}
 ]);
 assert.deepEqual(watch.check(),{events:[],remaining:2});
 const time=close(83);
 assert.deepEqual(watch.check(),{events:[{side:'V',price:84,time,close:83}],remaining:1});
});

test('levels already broken before starting are excluded even after price comes back',async()=>{
 const {close,start}=await marked();
 close(111);
 close(100);
 const watch=start();
 assert.equal(watch.count,3);
 close(112);
 assert.deepEqual(watch.check(),{events:[],remaining:3});
 const time=close(117);
 assert.deepEqual(watch.check(),{events:[{side:'A',price:116,time,close:117}],remaining:2});
});

test('invalid bars invalidate a watch before any event from the same batch is returned',async()=>{
 for(const issue of ['price','time']){
  const {p,close,start}=await marked();
  const watch=start();
  close(111);
  close(89);
  if(issue==='price')p.bars.at(-2).close=NaN;
  else p.bars.at(-2).time=p.bars.at(-3).time;
  assert.equal(watch.check(),null,issue);
  assert.equal(start(),null,issue);
 }
});

test('only current, original swing receipts are watchable and undo ends a running watch',async()=>{
 const {p,receipt,close,start}=await marked();
 assert.equal(api.swingWatch({...receipt},p.env),null);
 assert.equal(api.swingWatch(receipt,{...p.env}),null);
 const watch=start();
 assert.ok(api.drawingUndo(receipt,p.env)().ok);
 close(111);
 assert.equal(watch.check(),null);
 assert.equal(start(),null);
 const other=await marked('draw a box');
 assert.equal(other.start(),null);
});

test('only initially visible intact levels are watched even after filters are reset',async()=>{
 const {p,receipt,close,start}=await marked();
 api.swingReadback('show only A levels',receipt,p.env);
 const watch=start();
 assert.equal(watch.count,2);
 api.swingReadback('show them all again',receipt,p.env);
 close(82);
 assert.deepEqual(watch.check(),{events:[],remaining:2});
 const time=close(117);
 const result=watch.check();
 assert.equal(result.remaining,0);
 assert.deepEqual(result.events.map(e=>[e.side,e.price,e.time,e.close]),[['A',110,time,117],['A',116,time,117]]);
});
test('history gaps, account and market changes permanently invalidate an existing watch',async()=>{
 for(const issue of ['gap','market','owner']){
  const {p,start,close}=await marked();
  const watch=start();
  if(issue==='gap')p.bars.at(-1).time+=3600;
  if(issue==='market')p.state.market='btc';
  if(issue==='owner')p.env.alertUserReady=()=>false;
  assert.equal(watch.check(),null,issue);
  p.state.market='xau';p.env.alertUserReady=()=>true;
  close(117);assert.equal(watch.check(),null);
 }
});
