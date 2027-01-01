import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

const ma=(n,type='ema')=>({kind:'ma',type,n});
async function fixture(items=[ma(10),ma(20),ma(40)]){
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
 assert.ok((await ask('compare steps 1 and 2')).ok);
 return {ask,env,chart,calls,advance:ms=>now+=ms,reads:()=>reads};
}
test('four average fields recompute once and share one undo',async()=>{
 const p=await fixture(),before=p.reads();
 assert.match((await p.ask('for this pair, set the first to SMA 20 and the second to WMA 15')).text,/all changes share one undo.*SMA 20.*WMA 15/s);
 assert.equal(p.reads(),before+1);
 assert.match((await p.ask('show pair changes')).text,/EMA 10 → SMA 20.*EMA 20 → WMA 15/s);
 assert.match((await p.ask('undo pair changes')).text,/pair edit undone.*EMA 10.*EMA 20/s);
 assert.equal(p.calls.length,0);
});
test('the final state decides uniqueness even when an intermediate value would collide',async()=>{
 const p=await fixture();
 assert.ok((await p.ask('set first period to 20 and second to 10 in this pair')).ok);
 assert.equal(p.calls.length,0);
 assert.ok((await p.ask('approve')).ok);
 assert.deepEqual(p.calls.flatMap(a=>a.list.map(i=>i.n)),[20,10,40]);
});
test('invalid numeric input retains every valid part without reading any candles',async()=>{
 const p=await fixture(),before=p.reads();
 assert.match((await p.ask('in this pair set first period 12 and second period 2000')).text,/Change 2.*No part was applied/s);
 assert.match((await p.ask('show held pair edits')).text,/1\. first period → 12.*2\. second period → 2000/s);
 assert.equal(p.reads(),before);
 assert.match((await p.ask('compare their settings')).text,/length · 10 → 20/);
 assert.match((await p.ask('fix pair change 2 to 25')).text,/First period · 10 → 12.*Second period · 20 → 25/s);
 assert.equal(p.calls.length,0);
});
test('unsupported clauses cannot partly execute or grant approval',async()=>{
 const p=await fixture();
 assert.equal((await p.ask('for this pair, set first period 12 and approve')).ok,false);
 assert.equal((await p.ask('approve')).ok,false);
 assert.equal(p.calls.length,0);
});
test('an unknown clause can be replaced; malformed replacements retain the pending list',async()=>{
 const p=await fixture();
 await p.ask('for this pair, set first period 12 and make it stylish');
 assert.equal((await p.ask('replace change 2 with something else')).ok,false);
 assert.match((await p.ask('replace change 2 with second method sma')).text,/First period · 10 → 12.*Second method · ema → sma/s);
 assert.equal(p.calls.length,0);
});
test('alias conflicts cannot override values silently; removing just one entry resolves the conflict',async()=>{
 const p=await fixture();
 assert.match((await p.ask('for this pair, set first period 12, first length 14 and second period 26')).text,/specified more than once/);
 assert.match((await p.ask('drop pair change 2')).text,/First period · 10 → 12.*Second period · 20 → 26/s);
 assert.equal(p.calls.length,0);
});
test('a simultaneous fast and slow correction checks final signal ordering',async()=>{
 const signal=(a,b)=>({kind:'signal',type:'ema',a,b,dir:'up'});
 const p=await fixture([signal(5,10),signal(8,18)]);
 assert.match((await p.ask('for this pair, set first fast period 15 and first slow period 25')).text,/EMA 15\/25/);
 assert.equal(p.calls.length,0);
});
test('multiple hypothetical corrections remain one alternative until separately adopted',async()=>{
 const p=await fixture();
 assert.match((await p.ask('what if we set the periods in this pair to 12 and 30 respectively?')).text,/Alternative only.*12.*30/s);
 assert.match((await p.ask('compare their settings')).text,/10 → 20/);
 assert.match((await p.ask('use those pair edits')).text,/First period · 10 → 12.*Second period · 20 → 30/s);
 assert.equal(p.calls.length,0);
});
test('both methods can change alongside an explicit copy of the original value',async()=>{
 const p=await fixture([ma(10),ma(20,'sma')]);
 assert.match((await p.ask('for this pair, set both methods to wma and swap periods')).text,/WMA 20.*WMA 10/s);
 assert.match((await p.ask('for this pair, set first period 16 and copy first period to second')).text,/Copies use the original pair settings.*WMA 16.*WMA 20/s);
 assert.equal(p.calls.length,0);
});
test('blocked inputs do not partly replace the plan or extend the correction deadline',async()=>{
 const p=await fixture();
 assert.match((await p.ask('for this pair set first period 15 and second period 500')).text,/unavailable.*No part was applied/s);
 p.advance(119999);
 assert.equal((await p.ask('retry held pair changes')).ok,false);
 p.advance(1);
 assert.match((await p.ask('fix change 2 to 20')).text,/expired/);
 assert.equal((await p.ask('approve')).ok,false);
 assert.equal(p.calls.length,0);
});
