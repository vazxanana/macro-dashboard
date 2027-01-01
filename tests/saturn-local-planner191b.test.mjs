import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function fixture(){
 let now=1800000000000,reads=0;
 const chart={activeChart:1,market:'xau',frame:'1h',layout:2,ready:true};
 const bars=Array.from({length:110},(_,i)=>({time:now/1000-(120-i)*3600,open:100,low:99,high:105,close:100+i/30}));
 const calls=[];
 const env={now:()=>now,chartState:()=>chart,deskCan:k=>k!=='rows',
  drawingChart:()=>({market:()=>chart.market,interval:()=>chart.frame,bars:()=>{reads++;return bars;}}),
  desk:async a=>{calls.push(a);return a.do==='shapes'?{added:a.add.map(x=>JSON.stringify(x)),kept:0}:'added';}};
 const ask=q=>{const turn=P.turn(q,env);assert.ok(turn,q);return turn.run();};
 const items=[{kind:'ma',type:'ema',n:10},{kind:'ind',type:'rsi',n:14},{kind:'ma',type:'ema',n:20},
  {kind:'confluence'},{kind:'ind',type:'atr',n:14}];
 assert.ok((await P.propose(env,{items})).ok);
 return {ask,env,chart,calls,advance:ms=>now+=ms,reads:()=>reads};
}
test('inspect mixed mistakes without re-reading and keep only valid calculations with explicit consent',async()=>{
 const p=await fixture(),before=p.reads();
 assert.equal((await p.ask('preview only steps 3, 1, 3 and 8')).ok,false);
 assert.ok(P.ownsReview('which steps were valid?',p.env));
 assert.match((await p.ask('which steps were valid?')).text,/Recognised once · 3 EMA 20, 1 EMA 10.*Unavailable numbers · 8.*Repeated numbers · 3/s);
 assert.match((await p.ask('keep only valid steps from that selection?')).text,/Step 1 → 1 EMA 10.*Approval is still paused/s);
 assert.equal(p.reads(),before);
 assert.equal((await p.ask('approve')).ok,false);
 assert.match((await p.ask('keep only valid steps from that selection')).text,/Step 3 → 2 EMA 20/);
 assert.equal(p.calls.length,0);
 assert.ok((await p.ask('approve')).ok);
 assert.deepEqual(p.calls.flatMap(a=>a.list),[{t:'ema',n:10},{t:'ema',n:20}]);
});
test('correcting one number keeps independent selections while adding only missing overlap inputs',async()=>{
 const p=await fixture();
 await p.ask('keep only steps 1, 2 and 9');
 assert.match((await p.ask('replace step 9 with step 4 in that selection')).text,/would change the overlap/);
 assert.match((await p.ask('show held selection')).text,/Missing sources · 3 EMA 20/);
 assert.match((await p.ask('include missing sources')).text,/Step 2 → 2 .*Step 3 → 3 EMA 20.*Step 4 → 4 where the levels overlap.*Left out/s);
 assert.equal(p.calls.length,0);
 assert.equal(P.ownsReview('include missing sources',p.env),false);
});
test('drop derived work instead of expanding the request',async()=>{
 const p=await fixture();
 await p.ask('preview only steps 2 and 4');
 assert.match((await p.ask('drop the overlap instead')).text,/Step 2 → 1 .*Left out EMA 10/);
 assert.match((await p.ask('what did we leave out?')).text,/where the levels overlap/);
 assert.equal(p.calls.length,0);
});
test('ambiguous replacement cannot discard duplicates or consume the held selection',async()=>{
 const p=await fixture();
 await p.ask('preview only steps 1, 1 and 3');
 assert.match((await p.ask('replace 1 with 2 in my selection')).text,/exactly once/);
 assert.match((await p.ask('remove duplicates from my selection')).text,/Step 1 → 1 EMA 10.*Step 3 → 2 EMA 20/);
 assert.equal(p.calls.length,0);
});
test('successive repairs preserve remaining inputs, including source dependencies',async()=>{
 const p=await fixture();
 await p.ask('preview only steps 1, 4 and 8');
 assert.equal((await p.ask('remove step 8 from the selection')).ok,false);
 assert.match((await p.ask('add step 3 to that selection')).text,/Step 4 → 3 where the levels overlap/);
 assert.equal(p.calls.length,0);
});
test('new explicit scope supersedes a failed selection without approving it',async()=>{
 const p=await fixture();
 await p.ask('preview only H4 steps');
 assert.match((await p.ask('preview only moving averages')).text,/EMA 10.*EMA 20/);
 assert.equal(p.calls.length,0);
});
test('a second mistake does not extend the original correction deadline',async()=>{
 const p=await fixture();
 await p.ask('preview only steps 1 and 9');
 p.advance(119999);
 await p.ask('replace 9 with 8 in my selection');
 p.advance(1);
 assert.equal((await p.ask('drop 8 from my selection')).ok,false);
 assert.equal((await p.ask('approve')).ok,false);
 assert.equal(p.calls.length,0);
});
test('a changed panel blocks recovery and a discarded selection cannot be reused',async()=>{
 const p=await fixture();
 await p.ask('preview only steps 1 and 4');
 const turn=P.turn('include missing sources',p.env);
 p.chart.activeChart=2;
 assert.equal((await turn.run()).ok,false);
 p.chart.activeChart=1;
 await p.ask('keep current steps');
 assert.equal(P.ownsReview('include missing sources',p.env),false);
 assert.equal(p.calls.length,0);
});
