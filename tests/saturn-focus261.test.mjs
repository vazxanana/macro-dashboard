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



async function chart(){
 const {p,receipt,close}=await marked();
 const initial={from:15,to:145};
 let visible={...initial};
 const writes=[];
 const scale={
  getVisibleLogicalRange:()=>({...visible}),
  setVisibleLogicalRange:range=>{writes.push({...range});visible={...range};},
  timeToIndex:time=>{const index=p.bars.findIndex(bar=>bar.time===time);return index<0?null:index;}
 };
 p.cx.chart.timeScale=()=>scale;
 const watch=api.swingTracker(receipt,p.env);
 close(111);
 for(let i=0;i<50;i++)close();
 close(89);
 const {events}=watch.check();
 const high=events.find(e=>e.side==='A'&&e.price===110&&!e.kind);
 const low=events.find(e=>e.side==='V'&&e.price===90&&!e.kind);
 assert.ok(high&&low);
 return {p,receipt,scale,watch,initial,writes,high,low};
}

test('focus accepts only the exact event emitted by this tracker and places it inside a narrow range',async()=>{
 const {watch,high,writes,scale}=await chart();
 assert.equal(watch.focus({...high}),false);
 assert.equal(watch.focus(null),false);
 assert.equal(watch.restore(),false);
 assert.equal(writes.length,0);
 assert.equal(watch.focus(high),true);
 const {from,to}=scale.getVisibleLogicalRange(),index=scale.timeToIndex(high.time);
 assert.ok(from<=index&&index<=to);
 assert.ok(to>from&&to-from<=45);
});

test('two event jumps restore the initial chart range once',async()=>{
 const {watch,initial,high,low,scale}=await chart();
 assert.equal(watch.focus(high),true);
 assert.equal(watch.focus(low),true);
 const {from,to}=scale.getVisibleLogicalRange(),index=scale.timeToIndex(low.time);
 assert.ok(from<=index&&index<=to);
 assert.equal(watch.restore(),true);
 assert.deepEqual(scale.getVisibleLogicalRange(),initial);
 assert.equal(watch.restore(),false);
});

test('restoring a focus never overwrites a subsequent manual pan',async()=>{
 const {watch,high,scale,writes}=await chart();
 assert.equal(watch.focus(high),true);
 const manual={from:33,to:93};
 scale.setVisibleLogicalRange(manual);
 const count=writes.length;
 assert.equal(watch.restore(),false);
 assert.deepEqual(scale.getVisibleLogicalRange(),manual);
 assert.equal(writes.length,count);
});

test('changed account, undone layer or revised event candle cannot move the chart',async()=>{
 for(const mode of ['account','undo','candle']){
  const {watch,p,receipt,high,writes,scale}=await chart();
  if(mode==='account')p.env.alertUserReady=()=>false;
  if(mode==='undo')assert.ok(api.drawingUndo(receipt,p.env)().ok);
  if(mode==='candle')p.bars[scale.timeToIndex(high.time)].high+=1;
  assert.equal(watch.focus(high),false,mode);
  assert.equal(writes.length,0,mode);
 }
});
