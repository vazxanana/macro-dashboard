import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

for(const faster of [false,true])test('recover the earlier supply pair, then trace '+(faster?'the faster return':'both reversals'),async()=>{
 const p=historyPage();
 const original=structuredClone(p.bars),existing={};
 p.layers.push(existing);
 async function ask(q,ok=true){
  const result=await p.ask(q);
  assert.equal(result.ok,ok,q+' — '+result.text);
  assert.deepEqual(p.layers,[existing]);
  assert.deepEqual(p.bars,original);
  return result.text;
 }
 const failure=await ask('compare the last two supply retests over ten candles and trace both reversals',false);
 assert.match(failure,/earlier pair/i);
 const reason=await ask('why that pair');
 assert.match(reason,/newest|latest|most recent/i);
 assert.match(reason,/skip|pending|short|only 5|need|incomplete|not enough|missing/i);
 const preview=await ask('use that pair');
 assert.match(preview,/within 10 completed candles/i);
 assert.match(preview,/04:13:20.*12:13:20/);
 assert.match(preview,/trace both reversals.*approve drawing/i);
 if(faster){
  const changed=await ask('trace the faster return');
  assert.match(changed,/trace marker 2.*approve drawing/i);
 }
 const receipt=await p.ask('approve drawing');
 assert.equal(receipt.ok,true,receipt.text);
 assert.equal(p.layers.length,2);
 assert.equal(p.layers[0],existing);
 p.paint();
 const paths=[];
 for(const [op,x,y] of p.ops){
  if(op==='moveTo')paths.push([x,y]);
  if(op==='lineTo')paths.at(-1).push(x,y);
 }
 const expected=[[169,78,174,84,179,78],[169,90,179,90],[177,76,182,82,187,76],[177,89,187,89],[182,89,185,95,187,89]];
 if(!faster)expected.push([174,90,182,85,183,90]);
 assert.deepEqual(paths.sort(),expected.sort());
 const labels=p.ops.filter(x=>x[0]==='fillText').map(x=>x[1]);
 assert.equal(labels.includes('#1 high 15'),!faster);
 assert.ok(labels.includes('#2 low 5')&&labels.includes('#2 return 11'));
 assert.equal((await p.ask('undo Saturn drawing')).ok,true);
 assert.deepEqual(p.layers,[existing]);
 assert.deepEqual(p.bars,original);
});
