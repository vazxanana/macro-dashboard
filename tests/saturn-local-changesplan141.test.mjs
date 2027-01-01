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
 await P.propose(env,{items:[{kind:'range',n:10},{kind:'ma',type:'ema',n:20}]});
 const append=(close=111,time=100*3600)=>bars.push({time,open:100,high:115,low:99,close});
 return {ask,queue,st,env,bars,append,tick:ms=>now+=ms};
}
const touch='which original levels did price touch since the preview?';
test('checks the old box even when the new high moves, without changing the plan',async()=>{
 const {ask,append,tick,env}=await fixture();
 append();
 assert.match((await ask(touch)).text,/No later completed candle/);
 tick(10000);
 const reply=await ask(touch);
 assert.match(reply.text,/box high 110 .*1 touching candle/);
 assert.match(reply.text,/box low 90 .*no observed touch/);
 assert.doesNotMatch(reply.text,/EMA 20/);
 assert.equal(P.ownsReview('which closed above?',env,reply.text),true);
 const above=await ask('which closed above?');
 assert.match(above.text,/box high 110/);
 assert.doesNotMatch(above.text,/box low/);
 assert.match((await ask('show step one')).text,/90.*110/);
});
test('saved evidence stays fixed when later bars change',async()=>{
 const {ask,append,tick,bars}=await fixture();
 append(105);tick(10000);
 await ask(touch);
 bars.at(-1).close=111;
 const below=await ask('which closed below?');
 assert.match(below.text,/box high 110/);
 assert.match((await ask('repeat the check')).text,/closing below/);
 assert.match((await ask('only untouched')).text,/box low 90/);
});
test('gaps are disclosed, old closes must still match',async()=>{
 const {ask,append,tick,bars}=await fixture();
 append(110,101*3600);tick(3610000);
 const r=await ask(touch);
 assert.match(r.text,/gaps between candles/);
 assert.match(r.text,/closing on the level/);
 bars[99].close=101;
 assert.match((await ask(touch)).text,/original close was revised/);
 bars.splice(0,100);
 assert.match((await ask(touch)).text,/outside the available history/);
});
test('an immediate preview comparison supports cached evidence and excludes moving averages from touches',async()=>{
 const {ask,append,tick}=await fixture();
 append();tick(10000);
 assert.match((await ask('what changed since I asked?')).text,/Last close/);
 assert.match((await ask('show touches for step 2')).text,/No fixed price levels/);
 assert.match((await ask('show touches for step 1')).text,/box high 110/);
});
test('changed panel and superseded tickets do not refresh the draft',async()=>{
 const {queue,ask,st}=await fixture();
 const earlier=queue(touch);
 await ask('show step one');
 assert.equal((await earlier.run()).ok,false);
 const pending=queue(touch);
 st.activeChart=2;
 assert.equal((await pending.run()).ok,false);
});
