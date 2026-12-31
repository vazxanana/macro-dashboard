import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

function paths(ops){
 const lines=[];
 for(const [op,x,y] of ops){
  if(op==='moveTo')lines.push([x,y]);
  if(op==='lineTo')lines.at(-1).push(x,y);
 }
 return lines;
}
const markers=[[177,76,182,82,187,76],[177,89,187,89],[189,78,194,84,199,78],[189,90,199,90]];
const first=[182,89,185,95,187,89],second=[194,90,195,91,196,90];
for(const [command,both] of [
 ['compare the last two supply retests and trace both reversals',true],
 ['compare the last two supply retests over five candles and trace the faster return',false]
])test(command+' attaches a single approved overlay with both retests and the requested paths',async()=>{
 const p=historyPage();
 p.bars[195].close=9;
 const original=structuredClone(p.bars),existing={};
 p.layers.push(existing);
 const scale=p.cx.chart.timeScale(),writes=[];
 let view={from:21,to:190};
 scale.getVisibleLogicalRange=()=>({...view});
 scale.setVisibleLogicalRange=r=>{view={...r};writes.push({...r});};
 const preview=await p.ask(command);
 assert.equal(preview.ok,true,preview.text);
 assert.match(preview.text,/approve drawing/i);
 assert.deepEqual(p.layers,[existing]);
 const receipt=await p.ask('approve drawing');
 assert.equal(receipt.ok,true,receipt.text);
 assert.equal(p.layers.length,2);
 assert.equal(p.layers[0],existing);
 p.paint();
 assert.deepEqual(p.ops.filter(x=>x[0]==='rect'),[['rect',162,85,20,3],['rect',182,85,12,3]]);
 assert.deepEqual(paths(p.ops).sort(),[...markers,...(both?[first,second]:[second])].sort());
 const labels=p.ops.filter(x=>x[0]==='fillText').map(x=>x[1]);
 assert.ok(labels.includes('Retest 1')&&labels.includes('Retest 2'));
 assert.ok(labels.includes('#2 low 9'));
 assert.ok(labels.includes('#2 return 10'));
 assert.ok(p.ops.some(([op,x,y,w,h])=>op==='fillRect'&&x===193.5&&y===87.5&&w===5&&h===5));
 assert.equal(labels.includes('#1 low 5'),both);
 assert.equal(labels.includes('#1 return 11'),both);
 assert.deepEqual(writes,[]);
 if(both){
  const focus=await p.ask('zoom to the peak');
  assert.equal(focus.ok,true,focus.text);
  assert.deepEqual(writes,[{from:178,to:192}]);
 }
 assert.equal((await p.ask('undo Saturn drawing')).ok,true);
 assert.deepEqual(p.layers,[existing]);
 assert.deepEqual(p.bars,original);
});
