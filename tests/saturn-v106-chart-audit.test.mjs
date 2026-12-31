import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

const recipe='preview SMA 2 minus SMA 3 on close with SMA 2 signal';
const pattern=[10,10,10,12,14,12,10,12,14];
function chart(prices){
 const p=historyPage();
 p.bars.splice(prices.length+1);
 prices.forEach((close,i)=>Object.assign(p.bars[i],{open:10,close,low:Math.min(10,close),high:Math.max(10,close)}));
 return p;
}
test('decimal constant prices have exactly zero spread in all units',async()=>{
 const p=chart(pattern.map(()=>0.1));
 for(const q of [recipe,'use percent','use bps'])
  assert.match((await p.ask(q)).text,/spread 0, signal 0, histogram 0\./);
});
test('weighted leg drops all residual value after unusually high prices leave both windows',async()=>{
 const p=chart([...Array(5).fill(99999.18),...Array(35).fill(0.1)]);
 assert.match((await p.ask(recipe.replace('SMA 2','WMA 2'))).text,/spread 0, signal 0, histogram 0\./);
});
test('small representable moves on a large base retain their spread and both markers',async()=>{
 const base=1e12,p=chart(pattern.map(v=>base+v/1024));
 p.cx.series.priceToCoordinate=v=>100-(v-base)*1024;
 assert.match((await p.ask(recipe)).text,/spread 0.0009765625, signal 0.0003255208333/);
 assert.match((await p.ask('mark spread crossings')).text,/2 signal crossings/);
 assert.ok((await p.ask('approve drawing')).ok);
 p.paint();
 assert.deepEqual(p.ops.filter(a=>a[0]==='fillText'),[['fillText','▼',5,83],['fillText','▲',7,102]]);
});
test('filtered open-source marker remains pinned to the crossing close',async()=>{
 const p=chart(pattern.map(()=>9));
 pattern.forEach((open,i)=>Object.assign(p.bars[i],{open,high:open}));
 await p.ask(recipe.replace('close','open'));
 assert.match((await p.ask('mark up spread crossings over last 2 bars')).text,/1 up signal crossing/);
 assert.ok((await p.ask('approve drawing')).ok);
 p.paint();
 assert.deepEqual(p.ops.filter(a=>a[0]==='fillText'),[['fillText','▲',7,105]]);
});
