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
 await P.propose(env,{items:[20,second,80].map(n=>({kind:'ma',type:'ema',n}))});
 return {env,ask,queue,writes,st,tick:ms=>at+=ms};
}
const partial='change steps two and one to EMA 55 then explain the changes';
test('a bare period completes the spoken order in one explained preview',async()=>{
 const {env,ask,writes}=await session();
 const first=await ask(partial);
 assert.match(first.text,/replace step 1/);
 assert.equal(P.routeReview('21',env,first.text),true);
 const result=await ask('21');
 assert.match(result.text,/worked out from closed candles/);
 assert.match((await ask('show step one')).text,/EMA 21/);
 assert.match((await ask('show step two')).text,/EMA 55/);
 await ask('undo');
 assert.match((await ask('show step two')).text,/EMA 50/);
 assert.deepEqual(writes,[]);
});
test('fill successive gaps and recall the missing step',async()=>{
 const {ask}=await session();
 await ask('set steps one through three to EMA 12');
 assert.match((await ask('for step two use 26')).text,/replace step 3/);
 assert.match((await ask('step two is 33')).text,/still need step 3/);
 assert.match((await ask('what have you got so far?')).text,/replace step 3/);
 await ask('SMA 65');
 assert.match((await ask('show step three')).text,/SMA 65/);
});
test('retain valid work after excess values or duplicate target',async()=>{
 const {ask}=await session();
 await ask(partial);
 assert.match((await ask('21 and 34')).text,/Too many/);
 assert.match((await ask('80')).text,/repeat a drawing/);
 await ask('actually 22');
 assert.match((await ask('show step one')).text,/EMA 22/);
});
test('a mismatched visible reply retires the short answer',async()=>{
 const {ask,env}=await session();
 const prompt=(await ask(partial)).text;
 assert.equal(P.routeReview('22',env,'different reply'),false);
 assert.equal(P.ownsReview('22',env,prompt),false);
 assert.match((await ask('approve')).text,/keep current steps/);
});
test('deadline remains tied to the original question',async()=>{
 const {ask,env,tick}=await session();
 await ask(partial);
 tick(119000);
 const repeat=await ask('repeat the question');
 tick(1000);
 assert.equal(P.ownsReview('25',env,repeat.text),false);
});
test('queued replies expire on a panel switch',async()=>{
 const {ask,queue,st,writes}=await session();
 await ask(partial);
 const change=queue('22');
 st.activeChart=2;
 assert.equal((await change.run()).ok,false);
 assert.deepEqual(writes,[]);
});
