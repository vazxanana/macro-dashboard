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
 return {env,ask,queue,writes,st};
}
test('parallel replacements follow spoken order and can request explanations',async()=>{
 const {env,ask,writes}=await session();
 const q='actually, change steps two and one to EMA 55 and 21 then explain the changes';
 assert.equal(P.ownsReview(q,env,''),true);
 const result=await ask(q);
 assert.match(result.text,/worked out from closed candles/);
 assert.match((await ask('show step one')).text,/EMA 21/);
 assert.match((await ask('show step two')).text,/EMA 55/);
 assert.match((await ask('show step three')).text,/EMA 80/);
 assert.deepEqual(writes,[]);
});
test('a displaced average can be reused when the final plan is unique',async()=>{
 const {ask}=await session();
 await ask('set the first and second steps to EMA 50 and 30');
 assert.match((await ask('show step one')).text,/EMA 50/);
 assert.match((await ask('show step two')).text,/EMA 30/);
 await ask('undo');
 assert.match((await ask('show step one')).text,/EMA 20/);
 assert.match((await ask('show step two')).text,/EMA 50/);
});
test('range replacement skips blocked steps and keeps displayed numbering',async()=>{
 const {ask}=await session(150);
 await ask('replace steps one through last with EMA 25 and SMA 65 respectively');
 assert.match((await ask('show step one')).text,/EMA 25/);
 assert.match((await ask('show step two')).text,/SMA 65/);
});
test('invalid compound changes preserve the entire preview',async()=>{
 const {ask,writes}=await session();
 for(const q of ['set steps 1 and 2 to EMA 22','set steps 1 and 1 to EMA 12 and 25',
   'set steps 1 and 2 to EMA 12 and 80','set steps 1 and 2 to EMA 12 and 25?',
   'set steps 1 and 2 to EMA 12 and 25 then approve','set steps 1 and 2 to 4h',
   'change steps 1 and 4 to EMA 22 and 25']){
   assert.equal((await ask(q)).ok,false,q);
   assert.match((await ask('show step one')).text,/EMA 20/);
   assert.match((await ask('show step two')).text,/EMA 50/);
 }
 assert.deepEqual(writes,[]);
});
test('changing panels cancels a queued correction',async()=>{
 const {st,queue,writes}=await session();
 const change=queue('set steps 1 and 2 to EMA 12 and 25');
 st.activeChart=2;
 assert.equal((await change.run()).ok,false);
 assert.deepEqual(writes,[]);
});
test('a failed group change cannot silently approve the earlier plan',async()=>{
 const {ask,writes}=await session();
 await ask('change steps 1 and 2 to EMA 15');
 assert.match((await ask('approve')).text,/keep current steps/);
 assert.match((await ask('approve step by step')).text,/keep current steps/);
 assert.match((await ask('keep current steps')).text,/Nothing is drawn yet/);
 assert.deepEqual(writes,[]);
});
