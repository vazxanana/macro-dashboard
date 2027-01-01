import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function fixture(overlap=false){
 const t=1800000000000;
 const chart={activeChart:1,market:'xau',frame:'1h',layout:2,ready:true};
 const bars=Array.from({length:110},(_,i)=>({time:t/1000-(120-i)*3600,open:100,low:99,high:105,close:100+i/30}));
 const calls=[];let reads=0;
 const env={now:()=>t,chartState:()=>chart,deskCan:k=>k!=='rows',
  drawingChart:()=>({market:()=>chart.market,interval:()=>chart.frame,bars:()=>{reads++;return bars;}}),
  desk:async a=>{calls.push(a);return a.do==='shapes'?{added:a.add.map(x=>JSON.stringify(x)),kept:0}:'added';}};
 const ask=q=>{const turn=P.turn(q,env);assert.ok(turn,q);return turn.run();};
 const items=[{kind:'ma',type:'ema',n:10},{kind:'ind',type:'rsi',n:14},{kind:'ma',type:'ema',n:20}];
 items.push(overlap?{kind:'confluence'}:{kind:'range',n:15,skipBars:2});
 assert.ok((await P.propose(env,{items})).ok);
 return {ask,calls,chart,env,reads:()=>reads};
}

test('reads dependencies and hypothetical selections without recalculating or editing',async()=>{
 const p=await fixture(true),before=p.reads();
 assert.ok(P.ownsReview('what does the overlap depend on?',p.env));
 assert.match((await p.ask('show plan dependencies')).text,/Step 4 .*compares step 1, step 3/);
 assert.match((await p.ask('what if we kept only moving averages?')).text,/Step 3 → 2 EMA 20.*Preview unchanged/s);
 assert.match((await p.ask('preview only indicators?')).text,/Left out where the levels overlap/);
 assert.equal(p.reads(),before);
 assert.equal(p.calls.length,0);
 assert.match((await p.ask('show plan scope')).text,/Step 4/);
});
test('partial overlap requests hold approval and can recover with all sources',async()=>{
 const p=await fixture(true);
 assert.match((await p.ask('preview only steps 1 and 4')).text,/would change the overlap/);
 assert.equal((await p.ask('approve')).ok,false);
 assert.equal(p.calls.length,0);
 await p.ask('keep current steps');
 assert.match((await p.ask('preview only the overlap with its sources')).text,/Step 4 → 3 where the levels overlap/);
 assert.match((await p.ask('show plan dependencies')).text,/compares step 1, step 2/);
 assert.equal(p.calls.length,0);
});
test('selected calculations execute only after approval and preserve chart order',async()=>{
 const p=await fixture();
 assert.match((await p.ask('keep only steps 3 and 1')).text,/Step 1 → 1 EMA 10.*Step 3 → 2 EMA 20/);
 assert.equal(p.calls.length,0);
 assert.ok((await p.ask('approve')).ok);
 assert.deepEqual(p.calls.flatMap(a=>a.list),[{t:'ema',n:10},{t:'ema',n:20}]);
});
test('omissions can be inspected and undone before changing the scope again',async()=>{
 const p=await fixture();
 assert.match((await p.ask('preview only drawings')).text,/Step 4 → 1 box/);
 assert.match((await p.ask('what did we leave out?')).text,/EMA 10.*EMA 20/s);
 await p.ask('undo');
 assert.match((await p.ask('preview only steps 2 through 3')).text,/Step 2 → 1 .*Step 3 → 2 EMA 20/);
 assert.equal(p.calls.length,0);
});
test('absent frames, duplicate ids and invalid ranges never broaden scope',async()=>{
 const p=await fixture();
 for(const q of ['preview only H4 steps?','keep only steps 1 and 1?','preview only steps 4 to 2?','keep only step 9?']){
  assert.equal((await p.ask(q)).ok,false,q);
 }
 assert.match((await p.ask('preview only chart timeframe steps')).text,/Preview unchanged/);
 assert.equal(p.calls.length,0);
});
test('a changed panel cannot consume an outstanding selection',async()=>{
 const p=await fixture();
 const turn=P.turn('preview only boxes',p.env);
 p.chart.activeChart=2;
 assert.equal((await turn.run()).ok,false);
 assert.equal(p.calls.length,0);
});
