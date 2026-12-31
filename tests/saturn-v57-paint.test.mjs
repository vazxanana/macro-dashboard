import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

for (const [side,pivot,index,top,wick,close,sign] of [
 ['supply',182,194,85,87,90,-1],
 ['demand',165,185,92,95,91,1]
]) test('Historical '+side+' stops at its retest with exact wick and close coordinates',async()=>{
 const p=historyPage();
 const existing={};p.layers.push(existing);
 const original=structuredClone(p.bars);
 const selected=await p.ask('show the previous '+side+' retest');
 assert.match(selected.text,new RegExp((199-index)+' completed candles ago'));
 const preview=await p.ask('highlight the selected historical retest');
 assert.equal(preview.ok,true,preview.text);
 assert.match(preview.text,/approve drawing/i);
 assert.deepEqual(p.layers,[existing]);
 const result=await p.ask('approve drawing');
 assert.equal(result.ok,true,result.text);
 assert.equal(p.layers.length,2);
 p.paint();
 for(const op of ['rect','fillRect']){
  assert.deepEqual(p.ops.filter(x=>x[0]===op),[[op,pivot,top,index-pivot,3]]);
 }
 assert.deepEqual(p.ops.filter(x=>['moveTo','lineTo'].includes(x[0])),[
  ['moveTo',index-5,wick+sign*9],['lineTo',index,wick+sign*3],['lineTo',index+5,wick+sign*9],
  ['moveTo',index-5,close],['lineTo',index+5,close]
 ]);
 assert.ok(p.ops.some(x=>x[0]==='fillText'&&/retest/i.test(x[1])));
 assert.equal((await p.ask('undo Saturn drawing')).ok,true);
 assert.deepEqual(p.layers,[existing]);
 assert.deepEqual(p.bars,original);
});
