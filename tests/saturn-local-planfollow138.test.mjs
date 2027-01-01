import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function session(second=50){
 let at=36e7;
 const st={market:'xau',frame:'1h',activeChart:1,layout:2,ready:true};
 const bars=Array.from({length:100},(_,i)=>({time:i*3600,open:100,high:110,low:90,close:100}));
 const writes=[],reads=[];
 const env={now:()=>at,chartState:()=>({...st}),deskCan:()=>false,
  drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,bars:()=>bars}),
  load:()=>({}),save:v=>writes.push(v),desk:async v=>{writes.push(v);return [];},
  candles:async(...args)=>{reads.push(args);return [];}};
 const queue=q=>P.turn(q,env),ask=q=>queue(q).run();
 await P.propose(env,{items:[20,second].map(n=>({kind:'ma',type:'ema',n}))});
 await ask('change step one to EMA 25');
 const hint=await ask('change step one to EMA 30');
 return {ask,queue,hint,env,st,writes,reads,tick:n=>at+=n};
}
test('visible hint opens history, then reads the suggested pair without fetching or writing',async()=>{
 const {ask,hint,env,writes,reads}=await session();
 const n=reads.length;
 assert.equal(P.ownsReview('show me',env,hint.text),true);
 const review=await ask('show me');
 assert.match(review.text,/compare versions 2 and 3/);
 assert.equal(P.routeReview('compare those two',env,review.text),true);
 assert.match((await ask('compare those two')).text,/Preview 2 to 3.*EMA 25.*EMA 30/s);
 assert.match((await ask('why those two?')).text,/Versions 2 and 3.*change 2/);
 assert.match((await ask('show the earlier one')).text,/Version 2.*EMA 25/s);
 assert.match((await ask('read the newer version')).text,/Version 3.*EMA 30/s);
 assert.equal(reads.length,n);
 assert.deepEqual(writes,[]);
});
test('navigation holds position at an edge and the actual draft remains unchanged',async()=>{
 const {ask}=await session();
 await ask('show me');
 assert.match((await ask('previous change')).text,/Preview 1 to 2/);
 assert.equal((await ask('previous change')).ok,false);
 assert.match((await ask('compare them')).text,/Preview 1 to 2/);
 assert.match((await ask('next edit')).text,/Preview 2 to 3/);
 assert.match((await ask('show step one')).text,/EMA 30/);
});
test('when a step is blocked, show me identifies it before comparing versions',async()=>{
 const {ask}=await session(150);
 await ask('what do I keep changing?');
 assert.match((await ask('show me')).text,/need attention.*EMA 150/s);
});
test('after inspecting older settings, vague consent cannot apply a different preview',async()=>{
 const {ask,writes}=await session();
 await ask('show me');
 await ask('show the earlier one');
 for(const q of ['apply that','yes','do it'])assert.match((await ask(q)).text,/Nothing was applied/);
 assert.deepEqual(writes,[]);
});
test('context follows the visible reply and retains its original deadline',async()=>{
 const {ask,tick,env}=await session();
 tick(119999);
 const reply=await ask('show me');
 assert.ok(reply.ok);
 tick(1);
 assert.equal((await ask('compare them')).ok,false);
 assert.equal(P.ownsReview('show me',env,reply.text),false);
 const fresh=await session();
 assert.equal(P.routeReview('show me',fresh.env,'Different answer'),false);
 assert.equal(P.ownsReview('show me',fresh.env,fresh.hint.text),false);
});
test('queued comparison cannot read after an intervening request or panel switch',async()=>{
 for(const cause of ['panel','turn']){
  const {ask,queue,st}=await session();
  await ask('show me');
  const pending=queue('compare those two');
  if(cause==='panel')st.activeChart=2;
  else queue('show step one');
  assert.equal((await pending.run()).ok,false);
 }
});
