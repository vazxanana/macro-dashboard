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

test('in-flight gold history supports a shorter movers request without a duplicate fetch',async()=>{
 const f=fixture();
 const a=f.desk.answer(quote),b=f.desk.answer({intent:'movers'});
 await Promise.all([a,b]);
 assert.equal(f.calls.filter(x=>x.includes('sym=xau&')).length,1);
 f.advance(14999);await f.desk.answer({intent:'movers'});
 f.advance(1);await f.desk.answer({intent:'movers'});
 assert.equal(f.calls.filter(x=>x.includes('sym=xau&')).length,2);
});

test('a larger request is never satisfied by a four-bar result',async()=>{
 const f=fixture();await f.desk.answer({intent:'movers'});
 assert.match(await f.desk.answer(quote),/Gold/i);
 assert.equal(f.calls.filter(x=>x.includes('sym=xau&')).length,2);
});

test('cache entry and delayed answer cannot follow the active account',async()=>{
 const f=fixture(),normal=f.load;
 let release;
 f.load=()=>new Promise(resolve=>release=resolve);
 const old=f.desk.answer(quote);
 f.account('sam');f.load=normal;
 await f.desk.answer(quote);release(f.prices(30,9000));
 assert.match(await old,/session changed/);
 await f.desk.answer(quote);
 assert.equal(f.calls.length,2);
});

test('an older rejection cannot evict a fresh replacement',async()=>{
 const f=fixture(),normal=f.load;
 let reject;
 f.load=()=>new Promise((_,fail)=>reject=fail);
 const old=f.desk.answer(quote);f.advance(15000);f.load=normal;
 await f.desk.answer(quote);reject(Error('retired'));
 await old;await f.desk.answer(quote);
 assert.equal(f.calls.length,2);
});

test('an unreadable feed does not poison an immediate retry',async()=>{
 const f=fixture(),normal=f.load;
 f.load=()=>({bars:[{time:1,close:123},{time:1,close:234}]});
 assert.match(await f.desk.answer(quote),/can’t read/);
 f.load=normal;await f.desk.answer(quote);
 assert.equal(f.calls.length,2);
});

test('anonymous sessions, restored pages, clock reversal and UTC rollover cannot reuse a quote',async()=>{
 const f=fixture();f.account(null);
 await f.desk.answer(quote);await f.desk.answer(quote);
 f.account('alex');f.advance(43200000-5);
 await f.desk.answer(quote);f.advance(5);await f.desk.answer(quote);
 f.advance(-1);await f.desk.answer(quote);
 f.listeners.pagehide();await f.desk.answer(quote);
 f.listeners.storage({key:'ms-acct'});await f.desk.answer(quote);
 assert.equal(f.calls.length,7);
});

test('upcoming events retain input order for ties while the earliest matching release wins',async()=>{
 const f=fixture(),at=Date.UTC(2026,11,28,12);
 const events=[20,5,5].map((min,i)=>({key:'USD|Test '+i,id:String(i),at:new Date(at+min*60000).toISOString()}));
 f.load=()=>events;
 assert.equal((await f.desk.soon()).id,'1');
 assert.deepEqual(events.map(e=>e.id),['0','1','2']);
});

test('compare distinct price snapshots, not two views of a cached daily feed',async()=>{
 const f=fixture(),r=f.desk.readingReview();
 await r.answer(quote);
 await r.answer({...quote,intent:'levels'});
 assert.match(r.follow('What changed since last time?'),/One snapshot/);
 f.advance(16000);
 f.load=()=>{const d=f.prices();Object.assign(d.bars.at(-1),{high:1034,close:1033});return d;};
 await r.answer(quote);
 assert.match(r.follow('How much did it move?'),/Up 4\.0.*between these readings/);
 assert.match(r.follow('Did its range expand?'),/range expanded/);
 await r.answer(quote);
 assert.match(r.follow('Compare my last two gold readings'),/Up 4\.0/);
 assert.equal(f.calls.length,2);
});
test('sources remain separate across instruments and unrelated turns remove implicit focus',async()=>{
 const f=fixture(),r=f.desk.readingReview();
 await r.answer(quote);f.advance(16000);
 await r.answer({...quote,market:'xag'});
 assert.match(r.follow('what changed?'),/Silver.*recorded[\s\S]*One snapshot/);
 assert.equal(r.follow('what changed in my chart?'),null);
 assert.equal(r.follow('what changed?'),null);
 assert.equal(r.follow('compare my last two gold and silver prices'),null);
 assert.match(r.follow('what changed for gold since last time?'),/Gold.*recorded/);
 assert.equal(f.calls.length,2);
});
test('same-candle revisions and prior-close corrections are explicit',async()=>{
 const f=fixture(),r=f.desk.readingReview();
 await r.answer(quote);f.advance(16000);
 f.load=()=>{const d=f.prices();d.bars.at(-1).high-=0.5;d.bars.at(-3).close-=0.1 /* Sunday is excluded from daily readings */;return d;};
 await r.answer(quote);
 assert.match(r.follow('Compare my last two price readings'),/unchanged[\s\S]*range was revised[\s\S]*previous close was revised/);
});
test('a backward feed cannot support a price movement claim',async()=>{
 const f=fixture(),r=f.desk.readingReview();
 await r.answer(quote);f.advance(16000);
 f.load=()=>{const d=f.prices();d.bars.pop();return d;};
 await r.answer(quote);
 assert.match(r.follow('what changed?'),/older daily candle/);
});
test('a new daily candle does not count as a revised range',async()=>{
 const f=fixture(),r=f.desk.readingReview();
 f.advance(12*3600000-30000);await r.answer(quote);
 f.advance(31000);await r.answer(quote);
 assert.match(r.follow('what changed?'),/Different daily candles/);
});
test('account switch and conversation reset invalidate old references and delayed observations',async()=>{
 const f=fixture(),r=f.desk.readingReview();
 await r.answer(quote);f.account('bea');
 assert.doesNotMatch(r.follow('what changed?'),/1,029|Gold/);
 let finish;f.load=()=>new Promise(resolve=>{finish=resolve;});
 const pending=r.answer(quote);r.clear();finish(f.prices());await pending;
 assert.equal(r.follow('what changed?'),null);
 assert.match(r.follow('compare my last two gold readings'),/No recent/);
});
test('repeated questions cannot renew the fifteen-minute evidence limit',async()=>{
 const f=fixture(),r=f.desk.readingReview();
 await r.answer(quote);f.advance(899999);
 assert.match(r.follow('what changed?'),/One snapshot/);f.advance(1);
 assert.match(r.follow('what changed?'),/No recent/);
 assert.equal(f.calls.length,1);
});
