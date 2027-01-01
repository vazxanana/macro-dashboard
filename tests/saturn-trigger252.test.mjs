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


for(const trigger of ['sweep','break','retest']){
 for(const once of [true,false]){
  test(trigger+' marks '+(once?'only the first matching event':'each matching pivot')+' even during a delayed check',async()=>{
   const {p,receipt,close}=await marked();
   const manual={};
   p.layers.unshift(manual);
   const watch=api.swingTracker(receipt,p.env,{trigger,once});
   assert.deepEqual(watch.check().marked,[]);
   const aSweep=close(100,112,99);
   const vSweep=close(100,112,88);
   const aBreak=close(111,112,88);
   const aRetest=close(100,112,88);
   const vBreak=close(89,112,88);
   const vRetest=close(100,112,88);
   const times={sweep:[aSweep,vSweep],break:[aBreak,vBreak],retest:[aRetest,vRetest]}[trigger];
   const a={side:'A',price:110,time:times[0],close:trigger==='break'?111:100,kind:trigger};
   const v={side:'V',price:90,time:times[1],close:trigger==='break'?89:100,kind:trigger};
   assert.deepEqual(watch.check().marked,once?[a]:[a,v]);
   assert.deepEqual(watch.check().marked,[]);
   if(!once)assert.deepEqual(api.undoSwingEvent(receipt,p.env),v);
   assert.deepEqual(api.undoSwingEvent(receipt,p.env),a);
   assert.equal(api.undoSwingEvent(receipt,p.env),null);
   assert.deepEqual(watch.check().marked,[]);
   assert.ok(p.layers.includes(manual));
   assert.ok(api.drawingUndo(receipt,p.env)().ok);
   assert.deepEqual(p.layers,[manual]);
  });
 }
}

test('undoing a one-time mark does not arm it again for the next pivot',async()=>{
 const {p,receipt,close}=await marked();
 const watch=api.swingTracker(receipt,p.env,{trigger:'break',once:true});
 const time=close(111);
 const event={side:'A',price:110,time,close:111,kind:'break'};
 assert.deepEqual(watch.check().marked,[event]);
 assert.deepEqual(api.undoSwingEvent(receipt,p.env),event);
 close(89);
 const result=watch.check();
 assert.ok(result.events.some(e=>e.side==='V'&&e.price===90));
 assert.deepEqual(result.marked,[]);
 assert.equal(api.undoSwingEvent(receipt,p.env),null);
});

test('forged, signed-out and removed receipts cannot undo or add event marks',async()=>{
 const {p,receipt,close}=await marked();
 const watch=api.swingTracker(receipt,p.env,{trigger:'sweep',once:false});
 close(100,112,99);
 assert.equal(watch.check().marked.length,1);
 assert.equal(api.undoSwingEvent({...receipt},p.env),null);
 p.env.alertUserReady=()=>false;
 assert.equal(api.undoSwingEvent(receipt,p.env),null);
 assert.equal(watch.check(),null);
 p.env.alertUserReady=()=>true;
 assert.ok(api.drawingUndo(receipt,p.env)().ok);
 assert.equal(api.undoSwingEvent(receipt,p.env),null);
 assert.equal(watch.check(),null);
 assert.equal(p.layers.length,0);
});

test('changing the condition starts at the active candle and cancellation leaves the drawing intact',async()=>{
 const {p,receipt,close}=await marked();
 const watch=api.swingTracker(receipt,p.env);
 close(111,112);
 assert.equal(watch.setAction({trigger:'break',once:true}),true);
 assert.deepEqual(watch.check().marked,[]);
 const time=close(89,111,88);
 assert.deepEqual(watch.check().marked,[{side:'V',price:90,time,close:89,kind:'break'}]);
 assert.equal(watch.setAction({trigger:'retest',once:false}),true);
 assert.equal(watch.setAction(null),true);
 close();
 assert.equal(watch.check().marked,undefined);
 assert.equal(api.undoSwingEvent(receipt,p.env).kind,'break');
 assert.equal(api.undoSwingEvent(receipt,p.env),null);
 assert.equal(watch.setAction({trigger:'unknown',once:true}),false);
 assert.equal(watch.setAction({trigger:'sweep'}),false);
 assert.ok(api.drawingUndo(receipt,p.env)().ok);
 assert.equal(watch.setAction({trigger:'break',once:true}),false);
});
