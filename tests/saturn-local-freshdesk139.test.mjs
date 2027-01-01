import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-desk.js',import.meta.url),'utf8');
async function fixture(){
 let at=Date.UTC(2026,11,28,12),user='alice',mode='ok',resume;
 const requests=[];
 const window={localStorage:{getItem:key=>key==='ms-acct'?JSON.stringify({u:user}):null,
   setItem:()=>assert.fail('unexpected write')},addEventListener(){}};
 runInNewContext(source,{window,Date:class extends Date{static now(){return at;}},AbortSignal:{timeout:()=>null},
  fetch:async(url,opts)=>{
   requests.push({url,opts});
   const close=1000+requests.length*10;
   if(mode==='wait')await new Promise(resolve=>resume=resolve);
   if(mode==='failure')return {ok:false,status:503};
   const day=Math.floor(at/86400000)-(mode==='older'?1:0);
   const bars=Array.from({length:30},(_,i)=>({time:(day-29+i)*86400,low:close-1,high:close+1,open:close,close}));
   return {ok:true,json:async()=>({bars})};
  }});
 const r=window.AureumPetDesk.readingReview();
 const quote={intent:'price',market:'xau'};
 await r.answer(quote);
 at+=16000;
 await r.answer(quote);
 r.follow('what changed?');
 r.follow('pause price review');
 at+=2000;
 return {r,requests,wait:()=>resume(),tick:n=>at+=n,account:()=>user='bob',mode:s=>mode=s};
}
const fresh='what changed since then?';
test('only the resumed comparison owns the short request; reopening alone stays offline',async()=>{
 const {r,requests}=await fixture();
 assert.equal(r.refreshTurn(fresh),null);
 assert.match(r.follow('resume price review'),/No fresh quote requested/);
 assert.equal(requests.length,2);
 assert.equal(r.refreshTurn('what changed?'),null);
 const result=await r.refreshTurn(fresh).run();
 assert.match(result,/new desk request.*later reading.*1,?020.*1,?030.*0\.980%/s);
 assert.equal(requests.length,3);
 assert.equal(requests[2].opts.cache,'no-store');
 assert.match(r.follow('show me the math'),/1030 − 1020/);
 assert.equal(requests.length,3);
});
test('use selected evidence as baseline and keep the ordinary last two chronological',async()=>{
 const {r}=await fixture();
 r.follow('resume price review');
 r.follow('show the earlier reading');
 assert.match(await r.refreshTurn(fresh).run(),/earlier reading.*1\.980%/s);
 assert.match(r.follow('show me the math'),/1030 − 1010/);
 r.follow('pause price review');
 assert.match(r.follow('resume price review'),/1030 − 1010/);
 r.follow('compare the last two gold prices');
 assert.match(r.follow('show me the math'),/1030 − 1020/);
});
test('explicit choice takes precedence and an unspecified selected reading prompts without a fetch',async()=>{
 const {r,requests}=await fixture();
 r.follow('resume price review');
 assert.match(await r.refreshTurn('compare the selected one with now').run(),/Choose/);
 assert.equal(requests.length,2);
 r.follow('show the earlier reading');
 assert.match(await r.refreshTurn('compare the second one with now').run(),/later reading/);
});
for(const failure of ['failure','older'])test('retain prior readings for retry on '+failure,async()=>{
 const {r,mode,tick}=await fixture();
 r.follow('resume price review');
 mode(failure);
 assert.match(await r.refreshTurn(fresh).run(),/kept the recorded comparison/);
 assert.match(r.follow('show me the math'),/1020 − 1010/);
 tick(3000);mode('ok');
 assert.match(await r.refreshTurn('refresh the price review').run(),/1,?040/);
});
test('a queued request and a replayed request cannot perform another read',async()=>{
 const {r,requests}=await fixture();
 r.follow('resume price review');
 const old=r.refreshTurn(fresh),live=r.refreshTurn(fresh);
 assert.match(await old.run(),/expired/);
 await live.run();
 assert.match(await live.run(),/expired/);
 assert.equal(requests.length,3);
});
for(const cause of ['switch','clear','topic','expiry','rollback'])test('suppress a late reading on '+cause,async()=>{
 const {r,mode,account,wait,tick}=await fixture();
 r.follow('resume price review');
 mode('wait');
 const pending=r.refreshTurn(fresh).run();
 if(cause==='switch')account();
 if(cause==='clear')r.clear();
 if(cause==='topic')r.follow('something else');
 if(cause==='expiry')tick(900000);
 if(cause==='rollback')tick(-1);
 wait();
 assert.doesNotMatch(await pending,/Gold|1030|1,030/);
});
