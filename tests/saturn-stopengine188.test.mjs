import test from 'node:test';
import assert from 'node:assert/strict';
import {panel} from './helpers/saturn-review-panel.mjs';

const yes=()=>true,key='K'.repeat(43);
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function gate(){
 let resolve;
 const wait=new Promise(r=>{resolve=r;});
 return {wait,resolve};
}
async function setup(mode='cancel'){
 const p=panel();
 p.state.data.checkedHalfRemainders=true;
 p.state.px=96;
 const second=structuredClone(p.trades[2]);
 second.ticket='E'.repeat(16);
 Object.assign(second.copies[0],{lots:0.35,price:103,stop:112});
 p.trades.push(second);
 const {review}=await p.run({action:'bulk',scope:'chart',mode});
 assert.ok(review?.valid());
 assert.equal(review.stop(),false);
 const messages=[];
 p.state.results=async body=>{
  const copy=p.trades.find(t=>t.ticket===body.trade).copies[0];
  await p.pause?.(body);
  if(body.act==='cancel')return [{key,state:'cancelled'}];
  if(body.act==='half'){
   copy.lots=body.trade===second.ticket?0.18:0.08;
   return [{key,state:'part',remainingLots:copy.lots}];
  }
  copy.stop=copy.price;
  return [{key,state:'moved',stop:copy.stop}];
 };
 return Object.assign(p,{review,messages,
  start:()=>review.execute(yes,text=>messages.push(text)),
  sent:()=>p.state.writes.map(w=>w.act+' '+w.trade[0])});
}
async function consumed(p,expected){
 assert.equal(p.review.stop(),false);
 assert.equal(p.review.valid(),false);
 await p.start();
 if(p.review.canRecover){
  assert.equal(p.review.canRecover(),false);
  assert.ok(!(await p.review.recover(yes))?.review?.valid());
 }
 assert.deepEqual(p.sent(),expected);
}

test('stop while checking the book never submits, even after the read settles',async()=>{
 const p=await setup(),hold=gate();
 p.state.pending=hold.wait;
 const before=p.calls.length,run=p.start();
 await tick();
 assert.ok(p.calls.slice(before).includes('chart-book'));
 assert.deepEqual(p.sent(),[]);
 assert.equal(p.review.stop(),true);
 assert.equal(p.review.stop(),false);
 hold.resolve();
 const message=await run;
 assert.match(message,/stopped|nothing sent/i);
 await tick();
 await consumed(p,[]);
});

test('stop waits for the current receipt and counts it, without submitting ticket two',async()=>{
 const p=await setup(),hold=gate();
 p.pause=()=>hold.wait;
 let finished=false;
 const run=p.start().finally(()=>{finished=true;});
 await tick();
 assert.deepEqual(p.sent(),['cancel A']);
 assert.ok(p.messages.some(m=>/1 of 2/i.test(m)),p.messages.join(' '));
 assert.equal(p.review.stop(),true);
 assert.equal(p.review.stop(),false);
 await tick();
 assert.equal(finished,false);
 hold.resolve();
 const message=await run;
 assert.match(message,/1 of 2/i);
 assert.doesNotMatch(message,/nothing sent|completed/i);
 await consumed(p,['cancel A']);
});

test('a lost response after stop never counts as a verified cancellation',async()=>{
 const p=await setup(),hold=gate();
 p.pause=async()=>{await hold.wait;throw Error('connection lost');};
 const run=p.start();
 await tick();
 assert.deepEqual(p.sent(),['cancel A']);
 assert.equal(p.review.stop(),true);
 hold.resolve();
 const message=await run;
 assert.match(message,/0 of 2|unverified|could not verify/i);
 assert.doesNotMatch(message,/nothing sent|completed/i);
 await consumed(p,['cancel A']);
});

test('normal execution reports both tickets and cannot be stopped after completion',async()=>{
 const p=await setup();
 assert.match(await p.start(),/confirmed 2|2 of 2/i);
 assert.ok(p.messages.every(m=>typeof m==='string'&&!m.includes(key)));
 const first=p.messages.findIndex(m=>/1 of 2/.test(m));
 assert.ok(first>=0&&p.messages.slice(first+1).some(m=>/2 of 2/.test(m)),p.messages.join(' '));
 await consumed(p,['cancel A','cancel B']);
});

for(const n of [1,2,3]){
 test('stop during paired write '+n+' prevents every later write and recovery',async()=>{
  const p=await setup('halfProtect'),hold=gate();
  const expected=['half C','half E','breakeven C'].slice(0,n);
  p.pause=()=>p.state.writes.length===n?hold.wait:undefined;
  const run=p.start();
  await tick();
  assert.deepEqual(p.sent(),expected);
  assert.equal(p.review.stop(),true);
  hold.resolve();
  const message=await run;
  assert.match(message,/stop|reduced/i);
  assert.doesNotMatch(message,/nothing sent|completed/i);
  if(n===3)assert.match(message,/1 of 2/);
  await consumed(p,expected);
 });
}

test('stop during the second book check leaves both reductions in place and never moves a stop',async()=>{
 const p=await setup('halfProtect'),hold=gate();
 p.pause=()=>{if(p.state.writes.length===2)p.state.pending=hold.wait;};
 const before=p.calls.length,run=p.start();
 await tick();
 assert.deepEqual(p.sent(),['half C','half E']);
 assert.equal(p.calls.slice(before).filter(a=>a==='chart-book').length,2);
 assert.equal(p.review.stop(),true);
 hold.resolve();
 const message=await run;
 assert.match(message,/reduced 2|2 of 2/i);
 assert.match(message,/stop/i);
 await consumed(p,['half C','half E']);
});

test('a timed out broker write releases the panel without retrying or advancing',async()=>{
 const p=panel(),pending=gate();
 const request={action:'bulk',scope:'chart',mode:'cancel'};
 const {review}=await p.run(request);
 let expire;
 p.state.schedule=(fn,ms)=>{if(ms===20000)expire=fn;};
 p.state.results=async()=>pending.wait;
 const result=review.execute(yes);
 await tick();
 assert.equal(p.state.writes.length,1);
 assert.equal(typeof expire,'function');
 expire();
 assert.match(await result,/timed out.*may still complete.*0 of 2/i);
 pending.resolve([{key,state:'cancelled'}]);
 await tick();
 assert.equal(p.state.writes.length,1);
 assert.equal(review.valid(),false);
 assert.ok((await p.run(request)).review.valid());
});
