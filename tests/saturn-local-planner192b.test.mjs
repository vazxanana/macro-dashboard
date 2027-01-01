import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

const ma=(n,type='ema')=>({kind:'ma',type,n});
const box=(n,skipBars=0)=>({kind:'range',n,skipBars});
async function fixture(items){
 let now=1800000000000,reads=0;
 const chart={activeChart:1,market:'xau',frame:'1h',layout:2,ready:true};
 const bars=Array.from({length:110},(_,i)=>({time:now/1000-(120-i)*3600,open:100,low:99,high:105,close:100+i/30}));
 const calls=[];
 const env={now:()=>now,chartState:()=>chart,deskCan:k=>k!=='rows',
  drawingChart:()=>({market:()=>chart.market,interval:()=>chart.frame,bars:()=>{reads++;return bars;}}),
  candles:async()=>bars,
  desk:async a=>{calls.push(a);return a.do==='shapes'?{added:a.add.map(x=>JSON.stringify(x)),kept:0}:'added';}};
 const ask=q=>{const turn=P.turn(q,env);assert.ok(turn,q);return turn.run();};
 assert.ok((await P.propose(env,{items})).ok);
 return {ask,env,chart,calls,advance:ms=>now+=ms,reads:()=>reads};
}
test('similar pair navigation collapses exact copies and uses only saved readings',async()=>{
 const p=await fixture([ma(10),ma(10),ma(20),ma(20,'sma')]),before=p.reads();
 assert.match((await p.ask('show near-duplicate steps')).text,/2 similar pairs.*Steps 1 and 3.*Steps 3 and 4/s);
 assert.match((await p.ask('inspect similar pair 1')).text,/length · 10 → 20.*Absolute difference/s);
 assert.match((await p.ask('which one needs more candles?')).text,/Shared history needs 20 candles/);
 assert.match((await p.ask('next similar pair')).text,/method · ema → sma/);
 assert.match((await p.ask('previous similar pair')).text,/Step 1 .*Step 3/s);
 assert.equal(p.reads(),before);
 assert.equal(p.calls.length,0);
});
test('a hypothetical choice keeps the active comparison and approval remains separate',async()=>{
 const p=await fixture([ma(10),ma(20),ma(30)]);
 await p.ask('compare steps 2 and 1');
 assert.match((await p.ask('what if we kept the longer period in this pair?')).text,/Keep step 2, omit step 1/);
 assert.match((await p.ask('preview keeping the shorter period in this pair')).text,/Keep step 1, omit step 2/);
 assert.equal(p.calls.length,0);
 assert.ok((await p.ask('approve')).ok);
 assert.deepEqual(p.calls.flatMap(a=>a.list),[{t:'ema',n:10},{t:'ema',n:30}]);
});
test('box overlap counts use actual offsets and the earlier offset can be retained',async()=>{
 const p=await fixture([box(15,2),box(15,7)]);
 await p.ask('are steps 1 and 2 duplicates?');
 assert.match((await p.ask('compare their results')).text,/10 closed candles in common/);
 assert.match((await p.ask('compare their candle requirements')).text,/needs 17.*needs 22/s);
 assert.match((await p.ask('keep the earlier box from this pair')).text,/Keep step 2, omit step 1/);
 assert.equal(p.calls.length,0);
 await p.ask('undo');
 assert.match((await p.ask('show similar steps')).text,/box offset · 2 → 7/);
});
test('compound differences cannot be silently reduced to one period preference',async()=>{
 const p=await fixture([ma(10),ma(20,'sma')]);
 assert.match((await p.ask('show similar steps')).text,/No same-family steps/);
 await p.ask('compare step 1 with step 2');
 assert.match((await p.ask('keep the shorter one in this pair')).text,/ambiguous/);
 assert.equal((await p.ask('approve')).ok,false);
 assert.equal(p.calls.length,0);
});
test('the overlap prevents dropping a distinct source but permits consolidating a duplicate',async()=>{
 const p=await fixture([ma(10),ma(20),ma(10),{kind:'confluence'}]);
 await p.ask('compare steps 1 and 2');
 assert.match((await p.ask('would removing one change the overlap?')).text,/distinct level/);
 assert.equal((await p.ask('keep the second step in this pair')).ok,false);
 await p.ask('keep current steps');
 await p.ask('compare steps 1 and 3');
 assert.match((await p.ask('keep the first step in this pair')).text,/Keep step 1, omit step 3/);
 assert.equal(p.calls.length,0);
});
test('different timeframe closes are kept separate',async()=>{
 const p=await fixture([ma(10),{...ma(10),frame:'4h'}]);
 assert.match((await p.ask('compare steps 1 and 2')).text,/timeframe · 1h → 4h.*Compare counts separately.*closes may not coincide/s);
 assert.equal(p.calls.length,0);
});
test('comparison focus expires without extending its deadline',async()=>{
 const p=await fixture([ma(10),ma(20)]);
 await p.ask('show similar steps');
 p.advance(119999);
 await p.ask('inspect first similar pair');
 p.advance(1);
 assert.match((await p.ask('keep the first one from this pair')).text,/comparison expired/);
 assert.equal((await p.ask('approve')).ok,false);
 assert.equal(p.calls.length,0);
});
test('an unrelated conversation or a moved panel invalidates the comparison',async()=>{
 const p=await fixture([ma(10),ma(20)]);
 await p.ask('compare steps 1 and 2');
 assert.equal(P.routeReview('compare their settings',p.env,'a different conversation'),false);
 await p.ask('compare steps 1 and 2');
 const turn=P.turn('keep the longer period from this pair',p.env);
 p.chart.activeChart=2;
 assert.equal((await turn.run()).ok,false);
 assert.equal(p.calls.length,0);
});
