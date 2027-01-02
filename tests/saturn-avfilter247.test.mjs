import test from 'node:test';
import assert from 'node:assert/strict';
import api from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const intact='show only intact levels',broken='show only broken levels';
const nearest='show only the closest level',all='show them all again';
const original=[['A',140],['V',150],['A',160],['V',170]];

async function marked(){
 const p=historyPage();
 for(const bar of p.bars)Object.assign(bar,{open:100,close:100,high:101,low:99});
 p.bars[140].high=116;
 p.bars[150].low=84;
 p.bars[160].high=110;
 p.bars[170].low=90;
 const receipt=await api.run(api.directDrawing('mark A and V levels',p.env),p.env);
 assert.ok(receipt.ok,receipt.text);
 const ask=q=>api.swingReadback(q,receipt,p.env);
 const close=price=>{
  const current=p.bars.at(-1);
  Object.assign(current,{high:Math.max(101,price),low:Math.min(99,price),close:price});
  p.bars.push({time:current.time+3600,open:100,close:100,high:101,low:99});
 };
 const labels=()=>{
  p.ops.length=0;
  p.paint();
  return p.ops.filter(([op])=>op==='fillText').map(([,side,x])=>[side,x]).sort((a,b)=>a[1]-b[1]);
 };
 return {p,receipt,ask,close,labels};
}

test('switching between intact, broken and all filters changes only which original pivots are painted',async()=>{
 const {p,ask,close,labels}=await marked(),layer=p.layers[0];
 assert.deepEqual(labels(),original);
 close(111);
 close(89);
 assert.ok(ask(intact));
 assert.deepEqual(labels(),[['A',140],['V',150]]);
 assert.ok(ask(broken));
 assert.deepEqual(labels(),[['A',160],['V',170]]);
 assert.ok(ask(all));
 assert.deepEqual(labels(),original);
 assert.equal(p.layers.length,1);
 assert.equal(p.layers[0],layer);
});

test('closest keeps equal distances and ignores the live price',async()=>{
 const {p,ask,close,labels}=await marked();
 assert.ok(ask(nearest));
 assert.deepEqual(labels(),[['A',160],['V',170]]);
 close(108);
 Object.assign(p.bars.at(-1),{low:85,close:86});
 assert.ok(ask(nearest));
 assert.deepEqual(labels(),[['A',160]]);
 assert.ok(ask(all));
 assert.deepEqual(labels(),original);
});

test('an empty filter leaves the previous selection visible',async()=>{
 const {ask,close,labels}=await marked();
 close(108);
 assert.ok(ask(nearest));
 assert.deepEqual(labels(),[['A',160]]);
 assert.ok(ask(broken));
 assert.deepEqual(labels(),[['A',160]]);
});

test('filtering keeps the original one-use undo and cannot restore a removed layer',async()=>{
 const {p,receipt,ask,close,labels}=await marked();
 const undo=api.drawingUndo(receipt,p.env);
 close(111);
 assert.ok(ask(broken));
 assert.deepEqual(labels(),[['A',160]]);
 assert.ok(undo().ok);
 assert.equal(p.layers.length,0);
 assert.equal(ask(all),null);
 assert.equal(undo().ok,false);
 assert.equal(p.layers.length,0);
});

test('visible prices follow the filter while the original marked levels remain available',async()=>{
 const {p,receipt,ask,labels}=await marked();
 assert.ok(ask('show only A levels'));
 assert.equal(api.swingFiltered(receipt,p.env),true);
 assert.deepEqual(labels(),[['A',140],['A',160]]);
 assert.equal(ask('Which levels are visible?'),'Visible levels · A 110, A 116.');
 assert.match(ask('Which levels did you mark?'),/V lows at 90, 84/);
 assert.ok(ask('show only V levels'));
 assert.deepEqual(labels(),[['V',150],['V',170]]);
 assert.ok(ask(all));
 assert.equal(api.swingFiltered(receipt,p.env),false);
 assert.deepEqual(labels(),original);
});

test('invalid filters, questions or a failed repaint never change the previous selection',async()=>{
 const {p,ask,labels}=await marked();
 for(const q of ['show only intact levels?', 'show only broken levels and sell', 'show only A lows','show only V highs','show only a']){
  assert.equal(ask(q),null);
  assert.deepEqual(labels(),original);
 }
 p.layers[0].attached({requestUpdate:()=>{throw Error('no refresh')}});
 assert.match(ask(nearest),/refresh/);
 assert.deepEqual(labels(),original);
});
