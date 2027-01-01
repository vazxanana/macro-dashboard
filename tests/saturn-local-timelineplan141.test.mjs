import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function fixture(other=false){
 // Multiple closed candles fit within the 90-minute plan lifetime at 15m.
 let now=100*900e3+890e3,reads=0,fetch;
 const st={market:'xau',frame:'15m',activeChart:1,layout:2,ready:true};
 const bars=Array.from({length:100},(_,i)=>({time:i*900,open:100,high:110,low:90,close:100}));
 const higher=Array.from({length:70},(_,i)=>({...bars[0],time:(i-45)*14400}));
 const env={now:()=>now,chartState:()=>({...st}),deskCan:()=>false,
  drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,bars:()=>bars}),
  load:()=>({}),save:()=>assert.fail('unexpected save'),desk:async()=>assert.fail('unexpected chart operation'),
  candles:async()=>{reads++;return fetch?fetch():higher;}};
 const queue=q=>P.turn(q,env),ask=q=>queue(q).run();
 await P.propose(env,{items:[{kind:'range',n:10},{kind:'ma',type:'ema',n:20}]});
 const append=(close=111,time=100*900)=>bars.push({time,open:100,high:115,low:99,close});
 return {ask,queue,st,env,bars,append,tick:ms=>now+=ms};
}
const touch='which original levels did price touch since the preview?';
async function checked(series){
 const f=await fixture();
 let hour=99;
 for(const [low,high,close,advance=1] of series){
   hour+=advance;
   f.bars.push({open:100,low,high,close,time:hour*900});
 }
 f.tick((hour-99)*900e3);
 const result=await f.ask(touch);
 assert.equal(result.ok,true);
 return {...f,result};
}
test('first and latest use the original prices and preserve the captured order',async()=>{
 const {ask,env,result,bars}=await checked([[88,108,95],[99,115,112]]);
 assert.equal(P.ownsReview('which one was touched first?',env,result.text),true);
 bars.at(-1).high=105;
 const first=await ask('which one was touched first?');
 assert.match(first.text,/box low 90/);
 assert.doesNotMatch(first.text,/box high/);
 assert.match((await ask('when was the last touch?')).text,/box high 110.*closed at 112/);
 assert.match((await ask('show touches in order')).text,/box low 90.*box high 110/s);
});
test('same candle overlap keeps ties without inventing intrabar order',async()=>{
 const {ask}=await checked([[88,115,100]]);
 const report=await ask('which level was hit first?');
 assert.match(report.text,/cannot be ordered/);
 assert.match(report.text,/box high 110/);
 assert.match(report.text,/box low 90/);
 assert.match((await ask('which level is closest?')).text,/Equal results are tied/);
});
test('consecutive touches and returns are separate events',async()=>{
 const {ask}=await checked([[99,115,102],[99,111,100],[89,108,97],[99,113,109]]);
 assert.match((await ask('which had the most touches?')).text,/3 touching candles/);
 assert.match((await ask('show the longest streak')).text,/2 in a row/);
 assert.match((await ask('which level had the most retests?')).text,/box high 110.*1 return/);
});
test('a gap by itself proves neither a return nor an uninterrupted run',async()=>{
 const {ask}=await checked([[99,115,102],[99,111,100,2]]);
 assert.match((await ask('which one had the longest run?')).text,/History has gaps.*1 in a row/s);
 assert.match((await ask('which level had the most returns?')).text,/No return/);
});
test('distance uses the last checked close and retains the untouched selection',async()=>{
 const {ask}=await checked([[99,115,108]]);
 assert.match((await ask('which untouched level is nearest?')).text,/box low 90.*18 away/);
 assert.match((await ask('repeat the check')).text,/box low 90/);
 assert.match((await ask('which touched level is closest?')).text,/box high 110.*2 away/);
});
test('the latest accepted page is retained at either edge',async()=>{
 const {ask}=await checked([[99,115,108]]);
 await ask('show the touch timeline');
 assert.equal((await ask('previous levels')).ok,false);
 assert.equal((await ask('next levels')).ok,false);
 assert.match((await ask('repeat the check')).text,/In order of first touch/);
});
test('timeline ownership follows the visible answer and checks time again on execution',async()=>{
 const {queue,result,env,tick}=await checked([[99,115,108]]);
 assert.equal(P.ownsReview('when was the last touch?',env,'other answer'),false);
 const pending=queue('when was the last touch?');
 tick(120000);
 assert.equal((await pending.run()).ok,false);
});
test('the candle after first contact can close away without touching again',async()=>{
 const {ask}=await checked([[99,115,111],[98,105,103]]);
 assert.match((await ask('what happened after the first touch?')).text,/close 111 \(above\).*Next close 103 \(below\)/);
});
test('a later candle cannot stand in for a missing next close',async()=>{
 const {ask}=await checked([[99,115,111],[98,105,103,2]]);
 assert.match((await ask('what happened after first touch?')).text,/next candle is missing/);
 const pending=await checked([[99,115,111]]);
 assert.match((await pending.ask('what happened after first touch?')).text,/not available yet/);
});
