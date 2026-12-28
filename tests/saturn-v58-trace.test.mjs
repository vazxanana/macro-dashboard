import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

function segments(ops){
 const rendered=[];
 let point;
 for(const [op,x,y] of ops){
  if(op==='beginPath')point=null;
  if(op==='lineTo'&&point)rendered.push([...point,x,y]);
  if(op==='lineTo'||op==='moveTo')point=[x,y];
 }
 return rendered.sort((a,b)=>a[0]-b[0]);
}

const first=[[182,89,185,95],[185,95,187,89]];
const second=[[194,90,195,91],[195,91,196,90]];
for(const [command,expected] of [
 ['trace the reversal',first],
 ['trace both reversals',[...first,...second]]
])test(command+' previews, renders exact close-to-extreme-to-return paths and undoes as one overlay',async()=>{
 const p=historyPage();
 p.bars[195].close=9;
 const original=structuredClone(p.bars);
 const existing={};p.layers.push(existing);
 await p.ask('highlight the previous two supply retests');
 assert.equal((await p.ask('approve drawing')).ok,true);
 assert.equal(p.layers.length,2);
 const group=p.layers[1];
 assert.equal((await p.ask('compare markers one and two after five candles')).ok,true);
 assert.match((await p.ask('which retest moved farther before reversing')).text,/marker 1 moved 6 price units/i);
 const preview=await p.ask(command);
 assert.equal(preview.ok,true,preview.text);
 assert.match(preview.text,/approve drawing/i);
 assert.deepEqual(p.layers,[existing,group]);
 const receipt=await p.ask('approve drawing');
 assert.equal(receipt.ok,true,receipt.text);
 assert.equal(p.layers.length,3);
 assert.equal(p.layers[1],group);
 p.paint();
 assert.deepEqual(segments(p.ops),expected);
 assert.equal((await p.ask('undo Saturn drawing')).ok,true);
 assert.deepEqual(p.layers,[existing,group]);
 assert.equal(p.layers[1],group);
 assert.deepEqual(p.bars,original);
});

test('tracing marker two labels its path and preserves the ranked selection for peak zoom',async()=>{
 const p=historyPage();
 p.bars[195].close=9;
 const scale=p.cx.chart.timeScale(),writes=[];
 let view={from:21,to:190};
 scale.getVisibleLogicalRange=()=>({...view});
 scale.setVisibleLogicalRange=r=>{view={...r};writes.push({...r});};
 await p.ask('highlight the previous two supply retests');
 assert.equal((await p.ask('approve drawing')).ok,true);
 await p.ask('compare markers one and two after five candles');
 assert.match((await p.ask('which retest moved farther before reversing')).text,/marker 1 moved 6 price units/i);
 const preview=await p.ask('trace marker two’s reversal');
 assert.match(preview.text,/marker 2 reversal.*low 9.*return 10.*approve drawing/i);
 assert.equal(p.layers.length,1);
 assert.equal((await p.ask('approve drawing')).ok,true);
 assert.equal(p.layers.length,2);
 p.paint();
 assert.deepEqual(segments(p.ops),second);
 assert.deepEqual(p.ops.filter(x=>x[0]==='fillText').map(x=>x[1]),['#2 low 9','#2 return 10']);
 assert.deepEqual(writes,[]);
 const zoom=await p.ask('zoom to the peak');
 assert.equal(zoom.ok,true,zoom.text);
 assert.match(zoom.text,/peak for marker 1.*candle 3 at 5/i);
 assert.deepEqual(writes,[{from:178,to:192}]);
});

test('upward path labels the high and excludes the return wick',async()=>{
 const p=historyPage();
 Object.assign(p.bars[196],{close:11,high:17});
 Object.assign(p.bars[197],{close:9,high:19});
 await p.ask('highlight the previous two supply retests');
 await p.ask('approve drawing');
 await p.ask('compare markers one and two after five candles');
 await p.ask('which retest moved farther before reversing');
 assert.match((await p.ask('trace the reversal')).text,/marker 2 reversal.*high 17/i);
 assert.equal((await p.ask('approve drawing')).ok,true);
 p.paint();
 assert.deepEqual(segments(p.ops),[[194,90,196,83],[196,83,197,91]]);
 assert.deepEqual(p.ops.filter(x=>x[0]==='fillText').map(x=>x[1]),['#2 high 17','#2 return 9']);
});
