import {test} from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

function fixture(){
 const bars=Array.from({length:100},(_,i)=>{
  const open=2000+(i<50?i:100-i);
  return {time:i*3600,open,high:open+1,low:open-1,close:open};
 });
 const log=[],st={market:'xau',frame:'1h',layout:2,activeChart:1,ready:true};
 const env={now:()=>100*3600e3,chartState:()=>({...st}),drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,bars:()=>bars}),
  desk:async a=>log.push(a),deskCan:()=>false};
 const ask=q=>P.turn(q,env).run();
 return {env,ask,log,bars,st};
}
test('a percentage explanation preserves the pending anchors after a candle update',async()=>{
 const {ask,log,bars}=fixture();
 const draft=await ask('draw fib at 25% and 61.8%');
 const level=draft.text.match(/Fib 61\.8% at ([\d,.]+)/)[1];
 bars.at(-1).low=1850;
 const info=await ask('How did you calculate 61.8%?');
 assert.ok(info.text.includes('preview price is '+level));
 assert.match(info.text,/add 61\.8%/);
 assert.match(info.text,/still moving/);
 assert.equal((await ask('explain 50%')).ok,false);
 assert.deepEqual(log,[]);
});
test('a named side uses its base range and the confirming close',async()=>{
 const {ask,env,log,bars}=fixture();
 for(const b of bars)Object.assign(b,{open:100,close:100,high:101,low:99});
 Object.assign(bars[93],{close:99});
 Object.assign(bars[94],{open:99,low:98,high:111,close:110});
 for(const b of bars.slice(95))Object.assign(b,{open:110,close:110,low:109,high:111});
 await P.propose(env,{items:[{kind:'zone',side:'demand'}]});
 const result=await ask('why that demand zone?');
 assert.match(result.text,/closed at 110/);
 assert.match(result.text,/high of 101/);
 assert.match(result.text,/1\.5 average ranges/);
 assert.deepEqual(log,[]);
});
test('step evidence targets a visible line and reports the actual anchor span',async()=>{
 const {ask,env,log,bars}=fixture();
 for(const [i,b] of bars.entries()){
  const p=100+i/10;
  Object.assign(b,{open:p,high:p+1,low:p-(i%20===10?3:1),close:p});
 }
 await P.propose(env,{items:[{kind:'ma',type:'ema',n:1},{kind:'trend',side:'up'}]});
 const result=await ask('show evidence for step 1');
 assert.match(result.text,/rising line joins two lows/);
 assert.match(result.text,/bars apart/);
 assert.match(result.text,/turning points/);
 assert.deepEqual(log,[]);
});
test('queued explanations cannot outlive the panel or selected preview',async()=>{
 const {ask,env,log,st}=fixture();
 await ask('draw fib at 25% and 50%');
 const pending=P.turn('explain fib anchors',env);
 await ask('set fib levels to 38.2%');
 assert.equal((await pending.run()).ok,false);
 st.activeChart=2;
 assert.equal((await ask('show evidence for step 1')).ok,false);
 assert.deepEqual(log,[]);
});
