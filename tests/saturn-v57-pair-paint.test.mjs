import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

for (const [side,top,sign,examples] of [
 ['supply',85,-1,[[162,182,85,89],[182,194,87,90]]],
 ['demand',92,1,[[165,179,93,90],[165,185,95,91]]]
]) test('Two previous '+side+' retests draw at their own pivots and undo together',async()=>{
 const p=historyPage();
 const existing={};p.layers.push(existing);
 const original=structuredClone(p.bars);
 const preview=await p.ask('highlight the previous two '+side+' retests');
 assert.equal(preview.ok,true,preview.text);
 assert.match(preview.text,/approve drawing/i);
 assert.deepEqual(p.layers,[existing]);
 const result=await p.ask('approve drawing');
 assert.equal(result.ok,true,result.text);
 assert.equal(p.layers.length,2);
 p.paint();
 for(const op of ['rect','fillRect']){
  const boxes=p.ops.filter(x=>x[0]===op).sort((a,b)=>(a[1]+a[3])-(b[1]+b[3]));
  assert.deepEqual(boxes,examples.map(([pivot,index])=>[op,pivot,top,index-pivot,3]));
 }
 const lines=p.ops.filter(x=>['moveTo','lineTo'].includes(x[0]));
 assert.equal(lines.length,10);
 for(const [,index,wick,close] of examples){
  const at=lines.findIndex(x=>x[0]==='moveTo'&&x[1]===index-5&&x[2]===wick+sign*9);
  assert.ok(at>=0,'missing wick at '+index);
  assert.deepEqual(lines.slice(at,at+5),[
   ['moveTo',index-5,wick+sign*9],['lineTo',index,wick+sign*3],['lineTo',index+5,wick+sign*9],
   ['moveTo',index-5,close],['lineTo',index+5,close]
  ]);
 }
 assert.equal((await p.ask('undo Saturn drawing')).ok,true);
 assert.deepEqual(p.layers,[existing]);
 assert.deepEqual(p.bars,original);
});
