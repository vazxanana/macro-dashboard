import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const src=readFileSync(new URL('../assets/pet-desk.js',import.meta.url),'utf8');
const quote={intent:'price',market:'xau'};
function fixture(){
 let now=Date.UTC(2026,11,28,12),user='alex';
 const calls=[],listeners={};
 const window={localStorage:{getItem:k=>k==='ms-acct'&&user?JSON.stringify({u:user}):null},
  addEventListener:(k,fn)=>listeners[k]=fn};
 const prices=(count=30,base=1000)=>({bars:Array.from({length:count},(_,i)=>({
  time:Math.floor(now/86400000)*86400-(count-i-1)*86400,low:base+i-1,high:base+i+1,open:base+i,close:base+i
 }))});
 const state={window,Date:class extends Date{static now(){return now;}},AbortSignal:{timeout:()=>null},
  fetch:async url=>{calls.push(url);const body=await f.load(url);return {ok:true,json:async()=>body};}};
 const f={prices,calls,listeners,advance:n=>now+=n,account:u=>user=u,
  load:url=>url.includes('/md/')?prices(url.endsWith('n=4')?4:30):[]};
 runInNewContext(src,state);
 f.desk=window.AureumPetDesk;
 return f;
}
async function pair(){
 const f=fixture(),r=f.desk.readingReview();
 await r.answer(quote);
 f.advance(16000);
 f.load=()=>{const d=f.prices();Object.assign(d.bars.at(-1),{high:1034,close:1033});return d;};
 await r.answer(quote);
 r.follow('what changed?');
 return {f,r};
}
test('source and age refer to both requests without a new price fetch',async()=>{
 const {r,f}=await pair();
 assert.match(r.follow('how do you know?'),/OANDA daily mid prices[\s\S]*12:00:00 UTC[\s\S]*12:00:16 UTC/);
 assert.match(r.follow('is that live?'),/request times[\s\S]*16 seconds ago/);
 assert.match(r.follow('which side of the range changed?'),/High moved up from 1030 to 1034.*Low stayed at/);
 assert.equal(f.calls.length,2);
});
test('daily change and observed movement use different denominators',async()=>{
 const {r,f}=await pair();
 assert.match(r.follow('how did you calculate that?'),/Between requests.*1033 − 1029.*÷ 1029/);
 assert.match(r.follow('why are those percentages different?'),/Daily change.*1033 − 1027[\s\S]*Between requests.*1033 − 1029/);
 assert.equal(f.calls.length,2);
});
test('selected snapshot is carried into source and calculation followups',async()=>{
 const {r,f}=await pair();
 assert.match(r.follow('show me the earlier one'),/12:00:00 UTC/);
 assert.doesNotMatch(r.follow('where did that price come from?'),/12:00:16/);
 assert.match(r.follow('show me the math'),/1029 − 1027/);
 f.advance(884000);
 assert.match(r.follow('how old is that quote?'),/selected reading expired/);
 assert.match(r.follow('show the latest recorded quote'),/12:00:16 UTC/);
 assert.equal(f.calls.length,2);
});
test('a current price request or unrelated text leaves the comparison alone',async()=>{
 for(const q of ['show the latest price','how do you know that and buy','show me the first one then sell','show me the math\nthen close']){
  const {r}=await pair();assert.equal(r.follow(q),null);
  assert.equal(r.follow('how do you know?'),null);
 }
});
test('the earlier snapshot cannot cross accounts',async()=>{
 const {r,f}=await pair();r.follow('show me the first one');f.account('bea');
 assert.doesNotMatch(r.follow('how do you know?'),/Gold|1,029|12:00/);
 assert.equal(r.follow('how old is that quote?'),null);
});
test('distinct trading days are not combined into one range',async()=>{
 const f=fixture(),r=f.desk.readingReview();
 f.advance(12*3600000-30000);await r.answer(quote);
 f.advance(31000);await r.answer(quote);
 assert.match(r.follow('did the high or low change?'),/different dates/);
 assert.equal(f.calls.length,2);
});
