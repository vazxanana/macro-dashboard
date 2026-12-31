import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function chart(approve=true){
 const p=historyPage();
 p.bars.splice(12);
 [10,10,10,12,14,12,10,12,14,18].forEach((close,i)=>{
  const b=p.bars[i+2];
  Object.assign(b,{time:b.time+3600,open:10,high:20,low:5,close});
 });
 const ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,r.text)};
 await ok('preview SMA 2 minus SMA 3 on close with SMA 2 signal');
 await ok('plot spread last 4 bars');
 await ok('approve drawing');
 await ok('annotate first spread crossing');
 if(approve)await ok('approve drawing');
 function ops(note,height=400){
  const layer=p.layers.find(l=>(l.paneViews()[0].zOrder?.()==='top')===note);
  const calls=[];
  const context=new Proxy({measureText:()=>({width:80})},{get:(o,k)=>o[k]??((...args)=>calls.push([k,...args]))});
  layer.paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:540,height}})});
  return calls;
 }
 const rings=height=>ops(true,height).filter(a=>a[0]==='arc').map(a=>a.slice(1,3));
 return {...p,ok,rings,ops};
}
test('annotation retains the same post-gap history as the inset',async()=>{
 const p=await chart(),before=p.rings();
 assert.equal(before.length,3);
 p.bars.splice(0,2);
 assert.deepEqual(p.rings(),before);
 p.bars[0].high++;
 assert.deepEqual(p.rings(),[]);
});
test('price ring and label cannot masquerade as oscillator values underneath the inset',async()=>{
 const p=await chart();
 p.cx.series.priceToCoordinate=()=>322;
 assert.equal(p.rings().length,2);
 assert.ok(!p.ops(true).some(o=>o[0]==='fillText'));
 assert.equal(p.rings(600).length,3);
});
test('resize and undo keep both rings centered on actual oscillator path coordinates',async()=>{
 const p=await chart();
 for(const op of ['initial','resize','undo']){
  if(op==='resize'){await p.ok('make spread panel larger');await p.ok('approve drawing')}
  if(op==='undo')await p.ok('undo Saturn drawing');
  const points=p.ops(false,450).filter(o=>o[0]==='moveTo'&&o[1]===8).map(o=>o.slice(1,3));
  assert.equal(points.length,2);
  assert.deepEqual(p.rings(450),[[8,88],...points]);
 }
});
test('revised completed candle blocks annotation approval and preserves approved plot',async()=>{
 const p=await chart(false),plot=p.layers[0];
 p.bars[4].high++;
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.deepEqual(p.layers,[plot]);
});
