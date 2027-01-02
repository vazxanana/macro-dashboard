import test from 'node:test';
import assert from 'node:assert/strict';
import api from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function marked(){
 const p=historyPage();
 for(const bar of p.bars)Object.assign(bar,{open:100,close:100,high:101,low:99});
 p.bars[160].high=110;
 p.bars[170].low=90;
 const receipt=await api.run(api.directDrawing('mark A and V levels',p.env),p.env);
 assert.ok(receipt.ok,receipt.text);
 const close=(price=100,high=Math.max(101,price),low=Math.min(99,price))=>{
  const current=p.bars.at(-1);
  Object.assign(current,{high,low,close:price});
  p.bars.push({time:current.time+3600,open:100,close:100,high:101,low:99});
  return current.time;
 };
 return {p,receipt,close};
}

for(const [side,price,direction] of [['A',110,1],['V',90,-1]]){
 test(side+' wick contact or a close exactly on the level is not a sweep',async()=>{
  const {p,receipt,close}=await marked();
  const watch=api.swingTracker(receipt,p.env);
  const wick=(value,extreme)=>direction===1?close(value,extreme,99):close(value,101,extreme);
  wick(100,price);
  wick(price,price+2*direction);
  assert.deepEqual(watch.check().events,[]);
  Object.assign(p.bars.at(-1),direction===1?{high:112}:{low:88});
  assert.deepEqual(watch.check().events,[]);
  const time=wick(100,price+2*direction);
  assert.deepEqual(watch.check().events,[{side,price,time,close:100,kind:'sweep'}]);
  wick(100,price+2*direction);
  assert.deepEqual(watch.check().events,[]);
 });

 test(side+' delayed checks report only the first sweep, strict break and later retest',async()=>{
  const {p,receipt,close}=await marked();
  const watch=api.swingTracker(receipt,p.env);
  const wick=value=>direction===1?close(value,112,99):close(value,101,88);
  const sweep=wick(100);
  wick(100);
  const broken=wick(price+direction);
  const retest=direction===1?close(100,110,99):close(100,101,90);
  wick(100);
  assert.deepEqual(watch.check().events,[
   {side,price,time:sweep,close:100,kind:'sweep'},
   {side,price,time:broken,close:price+direction},
   {side,price,time:retest,close:100,kind:'retest'}
  ]);
  assert.deepEqual(watch.check().events,[]);
  wick(100);
  assert.deepEqual(watch.check().events,[]);
 });
}

test('a tracker ignores historical sweeps and retests but still sees the next fresh break',async()=>{
 const {p,receipt,close}=await marked();
 close(100,112,88);
 close(111,112,88);
 close(100,112,88);
 const watch=api.swingTracker(receipt,p.env);
 assert.deepEqual(watch.check().events,[]);
 close(100,112,88);
 assert.deepEqual(watch.check().events,[]);
 const time=close(89,112,88);
 assert.deepEqual(watch.check().events,[{side:'V',price:90,time,close:89}]);
 const retest=close(100,112,90);
 assert.deepEqual(watch.check().events,[{side:'V',price:90,time:retest,close:100,kind:'retest'}]);
});
