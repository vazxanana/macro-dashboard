import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const src=readFileSync(new URL('../assets/pet-desk.js',import.meta.url),'utf8');
const ask={intent:'price',market:'xau'};
async function fixture(two=true){
 let now=Date.UTC(2026,11,28,12),user='alex',reads=0,writes=0;
 const listeners={};
 const window={localStorage:{getItem:k=>k==='ms-acct'&&user?JSON.stringify({u:user}):null,
  setItem:()=>writes++,removeItem:()=>writes++},addEventListener:(k,fn)=>listeners[k]=fn};
 const state={window,Date:class extends Date{static now(){return now;}},AbortSignal:{timeout:()=>null},
  fetch:async()=>{
   const price=1000+(reads++)*4;
   const bars=Array.from({length:30},(_,i)=>({
    time:Math.floor(now/86400000)*86400-(29-i)*86400,low:price+i-1,high:price+i+1,open:price+i,close:price+i
   }));
   return {ok:true,json:async()=>({bars})};
  }};
 runInNewContext(src,state);
 const r=window.AureumPetDesk.readingReview();
 await r.answer(ask);
 if(two){now+=16000;await r.answer(ask);}
 const initial=r.follow('what changed?');
 return {r,initial,advance:n=>now+=n,account:u=>user=u,reads:()=>reads,writes:()=>writes,
  resetAccount:()=>listeners.storage({key:'ms-acct'})};
}
test('a price comparison survives a conversational interruption only after an explicit pause',async()=>{
 const {r,initial,reads,writes,advance}=await fixture();
 assert.equal(r.pausedReview(),null);
 assert.match(r.follow('pause price review'),/884 seconds/);
 const first=r.pausedReview();
 assert.deepEqual(Object.keys(first).sort(),['remainingMs','token']);
 assert.deepEqual(Object.keys(first.token),[]);
 assert.equal(Object.isFrozen(first.token),true);
 assert.equal(r.follow('how do you know?'),null);
 assert.equal(r.follow(''),null);
 advance(12000);
 assert.match(r.follow('is my price review paused?'),/872 seconds/);
 assert.equal(r.pausedReview().token,first.token);
 assert.equal(r.pausedReview().remainingMs,872000);
 assert.equal(r.follow('resume price review'),initial);
 assert.equal(r.pausedReview(),null);
 r.follow('pause price review');
 assert.notEqual(r.pausedReview().token,first.token);
 assert.equal(reads(),2);
 assert.equal(writes(),0);
});
test('resume preserves earlier evidence and recomputes its request age without a fresh quote',async()=>{
 const {r,advance,reads}=await fixture();
 r.follow('show the earlier one');
 const originalMath=r.follow('show me the math');
 assert.match(originalMath,/Daily change from the previous close/);
 r.follow('how old is that quote?');
 r.follow('pause the price comparison');
 advance(14000);
 const text=r.follow('resume price review');
 assert.match(text,/12:00:00 UTC \(30 seconds ago\)/);
 assert.doesNotMatch(text,/12:00:16/);
 assert.equal(r.follow('show me the math'),originalMath);
 assert.equal(reads(),2);
});
test('a single cached observation cannot be parked',async()=>{
 const {r,reads}=await fixture(false);
 assert.match(r.follow('pause price review'),/two recent price readings/);
 assert.equal(r.pausedReview(),null);
 assert.equal(reads(),1);
});
test('discard leaves the recorded pair available for a new explicit comparison',async()=>{
 const {r,initial,reads}=await fixture();
 r.follow('pause price review');
 const first=r.pausedReview();
 r.follow('discard price review?');
 assert.equal(r.pausedReview().token,first.token);
 r.follow('discard price review');
 assert.equal(r.pausedReview(),null);
 assert.equal(r.follow('compare the last two gold prices'),initial);
 assert.equal(reads(),2);
});
test('checking or pausing again cannot extend the older reading deadline',async()=>{
 const {r,advance}=await fixture();
 r.follow('pause price review');
 const first=r.pausedReview();
 advance(883999);
 r.follow('pause price review');
 assert.equal(r.pausedReview().token,first.token);
 assert.equal(r.pausedReview().remainingMs,1);
 advance(1);
 assert.equal(r.pausedReview(),null);
 assert.doesNotMatch(r.follow('resume price review'),/Gold|12:00|1029/);
});
for(const cause of ['clock','account','storage','clear','replacement','logout'])test('retire paused evidence after '+cause,async()=>{
 const {r,advance,account,resetAccount,reads,writes}=await fixture();
 r.follow('pause price review');
 if(cause==='clock')advance(-1000);
 if(cause==='account')account('bea');
 if(cause==='logout')account(null);
 if(cause==='storage')resetAccount();
 if(cause==='clear')r.clear();
 if(cause==='replacement'){advance(16000);await r.answer(ask);}
 const n=reads();
 assert.equal(r.pausedReview(),null);
 assert.doesNotMatch(r.follow('resume price review'),/Gold|12:00|1029/);
 assert.equal(reads(),n);
 assert.equal(writes(),0);
});
