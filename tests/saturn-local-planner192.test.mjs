import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

const ma=n=>({kind:'ma',type:'ema',n});
const box=skipBars=>({kind:'range',n:15,skipBars});
const rsi={kind:'ind',type:'rsi'};
async function fixture(items,settings={}){
 const now=1800000000000,chart={activeChart:1,market:'xau',frame:'1h',layout:2,ready:true};
 const bars=Array.from({length:110},(_,i)=>({time:now/1000-(120-i)*3600,open:100,low:99,high:105,close:100+i/30}));
 const calls=[],feeds=[];let reads=0;
 const env={now:()=>now,chartState:()=>chart,deskCan:k=>k!=='rows',
  drawingChart:()=>({market:()=>chart.market,interval:()=>chart.frame,bars:()=>{reads++;return bars;}}),
  candles:async(k,f,n)=>{feeds.push([k,f,n]);return bars;},
  desk:async a=>{calls.push(a);return a.do==='shapes'?{added:a.add.map(x=>JSON.stringify(x)),kept:0}:'added';}};
 const ask=q=>{const turn=P.turn(q,env);assert.ok(turn,q);return turn.run();};
 const preview=await P.propose(env,{items,...settings});
 assert.ok(preview.ok);
 return {ask,env,chart,calls,preview,feeds,reads:()=>reads};
}
test('default lengths, reordered fields and implicit frame match without another chart read',async()=>{
 const p=await fixture([ma(20),rsi,{n:20,frame:'1h',kind:'ma',type:'ema'},{...rsi,n:14}]);
 const before=p.reads();
 assert.match(p.preview.text,/Repeated calculations share a reading/);
 assert.ok(P.ownsReview('which steps are duplicates?',p.env));
 assert.match((await p.ask('show duplicate steps')).text,/Step 3 .*repeats step 1.*Step 4 .*repeats step 2/s);
 assert.match((await p.ask('are steps 2 and 4 equivalent?')).text,/Same calculation and inputs/);
 assert.match((await p.ask('preview plan without duplicates?')).text,/2 repeated steps can be omitted/);
 assert.equal(p.reads(),before);
 assert.equal(p.calls.length,0);
});
test('identical readings cannot supply independent evidence for overlap',async()=>{
 const p=await fixture([ma(20),ma(20),{kind:'confluence'}]);
 assert.match(p.preview.text,/two distinct level sources/);
 assert.match((await p.ask('show overlap inputs')).text,/1 part supplied levels.*counted once/s);
 assert.match((await p.ask('preview consolidated plan')).text,/two distinct level sources/);
 assert.equal(p.calls.length,0);
});
test('consolidation retains first occurrences in chart order and waits for approval',async()=>{
 const p=await fixture([ma(20),rsi,ma(20),ma(10),{...rsi,n:14}]);
 assert.match((await p.ask('preview plan without duplicates')).text,/2 repeated steps/);
 assert.match((await p.ask('show duplicate steps')).text,/No verified duplicates/);
 assert.equal(p.calls.length,0);
 assert.ok((await p.ask('approve')).ok);
 assert.deepEqual(p.calls.flatMap(a=>a.list),[{t:'ema',n:20},{t:'rsi',n:14},{t:'ema',n:10}]);
});
test('targeting a later duplicate consolidates only that group and undo restores the preview',async()=>{
 const p=await fixture([ma(20),box(0),ma(20),{kind:'range',n:15}]);
 await p.ask('keep one copy of step 3');
 assert.match((await p.ask('show duplicate steps')).text,/Step 3 .*repeats step 2/);
 await p.ask('undo');
 assert.match((await p.ask('show duplicate steps')).text,/2 repeated steps can be omitted/);
 assert.equal(p.calls.length,0);
});
test('equal prices cannot erase different offsets, intervals or signal filters',async()=>{
 const signal=v=>({kind:'signal',type:'ema',a:5,b:10,dir:'up',rsi:{n:14,op:'above',v}});
 const p=await fixture([box(0),box(2),ma(10),{...ma(10),frame:'4h'},signal(50),signal(60)]);
 assert.match((await p.ask('are steps 1 and 2 duplicates?')).text,/box offset/);
 assert.match((await p.ask('are steps 3 and 4 the same?')).text,/timeframe/);
 assert.match((await p.ask('are steps 5 and 6 equivalent?')).text,/RSI filter/);
 assert.match((await p.ask('show duplicate calculations')).text,/No verified duplicates/);
});
test('other chart target avoids unrelated candles and shares the requested feed',async()=>{
 const p=await fixture([ma(20),ma(20),ma(10)],{market:'eurusd'});
 assert.equal(p.reads(),0);
 assert.deepEqual(p.feeds,[['eurusd','1h',1200]]);
 assert.match((await p.ask('show duplicate steps')).text,/Step 3 .*repeats step 2/);
 assert.equal((await p.ask('keep one copy of step 1')).ok,false);
 assert.equal((await p.ask('approve')).ok,false);
 assert.equal(p.calls.length,0);
});
test('a moved panel invalidates queued duplicate reduction',async()=>{
 const p=await fixture([ma(10),ma(10)]);
 const turn=P.turn('combine duplicate calculations',p.env);
 p.chart.activeChart=2;
 assert.equal((await turn.run()).ok,false);
 assert.equal(p.calls.length,0);
});
