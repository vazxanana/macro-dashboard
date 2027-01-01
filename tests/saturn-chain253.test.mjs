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



const chain=once=>({trigger:'break',then:'retest',once});
const event=(side,time,close,kind='break')=>({side,price:side==='A'?110:90,time,close,kind});

test('one-shot survives a quiet check and an unrelated retest, then completes only its first pair',async()=>{
 const {p,receipt,close}=await marked();
 const watch=api.swingTracker(receipt,p.env,chain(true));
 const a=event('A',close(111),111);
 const first=watch.check();
 assert.deepEqual(first.marked,[a]);
 assert.deepEqual(first.pending,[a]);
 assert.deepEqual(watch.check().pending,[a]);
 close(89);
 close(100,101,90);
 const unrelated=watch.check();
 assert.ok(unrelated.events.some(e=>e.side==='V'&&e.kind==='retest'));
 assert.deepEqual(unrelated.marked,[]);
 assert.deepEqual(unrelated.pending,[a]);
 const retest=event('A',close(100,110,99),100,'retest');
 const completed=watch.check();
 assert.deepEqual(completed.marked,[retest]);
 assert.deepEqual(completed.pending,[]);
 close(100,110,99);
 assert.deepEqual(watch.check().marked,[]);
});

test('a delayed check catches the break and its later retest in candle order',async()=>{
 const {p,receipt,close}=await marked();
 const watch=api.swingTracker(receipt,p.env,chain(true));
 const v=event('V',close(89),89);
 const retest=event('V',close(100,101,90),100,'retest');
 close(111);
 close(100,110,99);
 const result=watch.check();
 assert.deepEqual(result.marked,[v,retest]);
 assert.deepEqual(result.pending,[]);
 assert.deepEqual(watch.check().marked,[]);
});

test('recurring chains retain separate outstanding pivots and finish each independently',async()=>{
 const {p,receipt,close}=await marked();
 const watch=api.swingTracker(receipt,p.env,chain(false));
 const a=event('A',close(111),111),v=event('V',close(89),89);
 const breaks=watch.check();
 assert.deepEqual(breaks.marked,[a,v]);
 assert.deepEqual(breaks.pending,[a,v]);
 const low=event('V',close(100,101,90),100,'retest');
 const first=watch.check();
 assert.deepEqual(first.marked,[low]);
 assert.deepEqual(first.pending,[a]);
 const high=event('A',close(100,110,99),100,'retest');
 const second=watch.check();
 assert.deepEqual(second.marked,[high]);
 assert.deepEqual(second.pending,[]);
 assert.deepEqual(watch.check().marked,[]);
});

test('cancel and reassignment discard outstanding retests without removing earlier marks',async()=>{
 const {p,receipt,close}=await marked();
 const watch=api.swingTracker(receipt,p.env,chain(false));
 const a=event('A',close(111),111);
 assert.deepEqual(watch.check().pending,[a]);
 assert.equal(watch.setAction(null),true);
 assert.equal(watch.setAction(chain(false)),true);
 close(100,110,99);
 const old=watch.check();
 assert.deepEqual(old.marked,[]);
 assert.deepEqual(old.pending,[]);
 const v=event('V',close(89),89);
 assert.deepEqual(watch.check().pending,[v]);
 assert.equal(watch.setAction({trigger:'break',once:true}),true);
 close(100,101,90);
 assert.deepEqual(watch.check().marked,[]);
 assert.deepEqual(api.undoSwingEvent(receipt,p.env),v);
 assert.deepEqual(api.undoSwingEvent(receipt,p.env),a);
});

test('unsupported chains cannot be armed or replace a pending pair',async()=>{
 const {p,receipt,close}=await marked();
 const watch=api.swingTracker(receipt,p.env,chain(true));
 const a=event('A',close(111),111);
 assert.deepEqual(watch.check().pending,[a]);
 for(const options of [{...chain(true),then:'unknown'},{...chain(true),then:'break'},{...chain(true),trigger:'retest'}]){
  assert.equal(api.swingTracker(receipt,p.env,options),null);
  assert.equal(watch.setAction(options),false);
 }
 assert.deepEqual(watch.check().pending,[a]);
});

test('an intact-only filter hides a broken level but its pending retest stays bound to the price',async()=>{
 const {p,receipt,close}=await marked();
 api.swingReadback('show only intact levels',receipt,p.env);
 assert.equal(api.swingActiveRule(receipt,p.env),'intact');
 const watch=api.swingTracker(receipt,p.env,chain(true));
 const a=event('A',close(111),111);
 const waiting=watch.check();
 assert.deepEqual(waiting.pending,[a]);
 waiting.pending[0].price=1000;
 close(100);
 assert.deepEqual(watch.check().marked,[]);
 const touch=event('A',close(100,110,99),100,'retest');
 const result=watch.check();
 assert.deepEqual(result.marked,[touch]);
 assert.equal(result.done,true);
 assert.deepEqual(result.pending,[]);
 assert.equal(api.swingActiveRule(receipt,p.env),'intact');
});

test('a missed retest expires when the break leaves the window and cannot fire much later',async()=>{
 const {p,receipt,close}=await marked();
 const watch=api.swingTracker(receipt,p.env,chain(true));
 const a=event('A',close(111),111);
 assert.deepEqual(watch.check().pending,[a]);
 for(let i=0;i<100;i++)close();
 const result=watch.check();
 assert.deepEqual(result.expired,[a]);
 assert.equal(result.done,true);
 assert.deepEqual(result.pending,[]);
 close(100,112);
 const later=watch.check();
 assert.deepEqual(later.expired,[]);
 assert.deepEqual(later.marked,[]);
});
