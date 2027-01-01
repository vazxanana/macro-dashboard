import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function fixture(other=false){
 let now=100*3600e3+3590e3,reads=0,fetch;
 const st={market:'xau',frame:'1h',activeChart:1,layout:2,ready:true};
 const bars=Array.from({length:100},(_,i)=>({time:i*3600,open:100,high:110,low:90,close:100}));
 const higher=Array.from({length:70},(_,i)=>({...bars[0],time:(i-45)*14400}));
 const env={now:()=>now,chartState:()=>({...st}),deskCan:()=>false,
  drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,bars:()=>bars}),
  load:()=>({}),save:()=>assert.fail('unexpected save'),desk:async()=>assert.fail('unexpected chart operation'),
  candles:async()=>{reads++;return fetch?fetch():higher;}};
 const queue=q=>P.turn(q,env),ask=q=>queue(q).run();
 await P.propose(env,{items:[{kind:'ma',type:'ema',n:20},{kind:'ma',type:'ema',n:50,...(other?{frame:'4h'}:{})}]});
 await ask('change step one to EMA 25');
 await ask('change step one to EMA 30');
 await ask('show me');
 await ask('previous change');
 await ask('pause plan review');
 P.release(env);
 const reply=await ask('resume plan review');
 assert.match(reply.text,/Preview 1 to 2.*what changed since then/s);
 return {ask,queue,st,env,bars,tick:ms=>now+=ms,reads:()=>reads,feed:fn=>fetch=fn,reply};
}
const query='what changed since then?';
test('check the active preview, not the historical pair, and keep the comparison cursor',async()=>{
 const {ask,env,reply,bars}=await fixture();
 assert.ok(P.routeReview(query,env,reply.text));
 bars.at(-1).close=105;
 const result=await ask(query);
 assert.match(result.text,/Current preview 3.*same candle has a revised close.*Last close — 100 → 105.*EMA 30/s);
 assert.doesNotMatch(result.text,/EMA 25/);
 assert.match((await ask('next change')).text,/Preview 2 to 3/);
 assert.match((await ask('show step one')).text,/EMA 30/);
});
test('ignore a forming candle and then recognize its close against the original preview',async()=>{
 const {ask,bars,tick}=await fixture();
 bars.push({...bars[0],time:100*3600,close:106});
 assert.match((await ask(query)).text,/same candle and close.*No recorded evidence changed/s);
 tick(10000);
 assert.match((await ask(query)).text,/later candle.*Last close — 100 → 106/s);
 assert.match((await ask('was that live?')).text,/saved check.*UTC/s);
});
test('followups reuse the first check without hitting remote history or changing settings',async()=>{
 const {ask,bars,reads}=await fixture(true);
 bars.at(-1).close=105;
 await ask(query);
 const n=reads();
 bars.at(-1).close=109;
 assert.match((await ask('what changed in step one?')).text,/saved check.*Step 1.*EMA 30/s);
 assert.match((await ask('repeat the check')).text,/Last close — 100 → 105/);
 assert.equal((await ask('check step nine')).ok,false);
 assert.equal(reads(),n);
 assert.equal((await ask('yes')).ok,false);
});
test('a missing latest candle is not presented as a backward market move',async()=>{
 const {ask,bars}=await fixture();
 bars.pop();
 const result=await ask(query);
 assert.equal(result.ok,false);
 assert.match(result.text,/latest available candle/);
 assert.match((await ask('compare those two')).text,/Preview 1 to 2/);
});
test('a clock or panel change invalidates a queued check before fetching',async()=>{
 for(const cause of ['clock','panel','turn']){
  const {st,queue,tick,reads}=await fixture(true),n=reads(),pending=queue(query);
  if(cause==='clock')tick(120000);
  if(cause==='panel')st.activeChart=2;
  if(cause==='turn')queue('list plan versions');
  assert.equal((await pending.run()).ok,false);
  assert.equal(reads(),n);
 }
});
test('a review expiring during a remote read cannot return stale evidence',async()=>{
 const {ask,tick,feed,bars}=await fixture(true);
 feed(()=>{tick(120000);return [];});
 bars.at(-1).close=107;
 const result=await ask(query);
 assert.equal(result.ok,false);
 assert.doesNotMatch(result.text,/107|EMA 30/);
});
