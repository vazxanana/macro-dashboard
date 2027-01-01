import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

const ma=(n,type='ema')=>({kind:'ma',type,n});
const box=(n,skipBars=0)=>({kind:'range',n,skipBars});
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
test('a hypothetical edit survives inspection and recalculates before it becomes a preview',async()=>{
 const p=await fixture();
 const trial=await p.ask('what if we changed the second period in this pair to 26?');
 assert.match(trial.text,/Alternative only.*Second period · 20 → 26.*Recorded average difference/s);
 const reads=p.reads();
 assert.match((await p.ask('show pair consequences')).text,/20 → 26/);
 assert.match((await p.ask('compare their settings')).text,/length · 10 → 20/);
 assert.equal(p.reads(),reads);
 assert.match((await p.ask('use that pair edit')).text,/Second period · 20 → 26/);
 assert.ok(p.reads()>reads);
 assert.equal(p.calls.length,0);
 assert.ok((await p.ask('approve')).ok);
 assert.deepEqual(p.calls.flatMap(a=>a.list.map(i=>i.n)),[10,26,40]);
});
test('swap retains pair focus and undo restores order with redo available',async()=>{
 const p=await fixture();
 assert.match((await p.ask('swap the periods in this pair')).text,/First period · 10 → 20.*Second period · 20 → 10/s);
 assert.match((await p.ask('compare their settings')).text,/length · 20 → 10/);
 assert.match((await p.ask('undo pair edit')).text,/pair edit undone/);
 assert.match((await p.ask('compare their settings')).text,/length · 10 → 20/);
 assert.ok((await p.ask('redo')).ok);
 assert.equal(p.calls.length,0);
 assert.ok((await p.ask('approve')).ok);
 assert.deepEqual(p.calls.flatMap(a=>a.list.map(i=>i.n)),[20,10,40]);
});
test('copying just the method retains lengths, and both overlap inputs are checked',async()=>{
 const p=await fixture([ma(10),ma(20,'sma'),{kind:'confluence'}]);
 assert.match((await p.ask('copy the first method to the second in this pair')).text,/Second method · sma → ema/);
 assert.match((await p.ask('explain the pair change')).text,/SMA 20 → EMA 20.*Overlap ·/s);
 assert.equal(p.calls.length,0);
});
test('a duplicate of an unrelated step holds approval and a direct correction recovers',async()=>{
 const p=await fixture();
 assert.match((await p.ask('set first period in this pair to 40')).text,/duplicate calculation/);
 assert.match((await p.ask('actually set first period in this pair to 12')).text,/First period · 10 → 12/);
 assert.equal(p.calls.length,0);
 assert.ok((await p.ask('approve')).ok);
 assert.deepEqual(p.calls.flatMap(a=>a.list.map(i=>i.n)),[12,20,40]);
});
test('a newly blocked input leaves its prior settings on hold',async()=>{
 const p=await fixture();
 assert.match((await p.ask('change the first period in this pair to 500')).text,/unavailable.*Preview unchanged/s);
 assert.equal((await p.ask('approve')).ok,false);
 assert.equal(p.calls.length,0);
});
test('changing one box offset preserves lengths and compares the revised windows',async()=>{
 const p=await fixture([box(12),box(15,3)]);
 assert.match((await p.ask('set the first box offset in this pair to 5 bars')).text,/First box offset · 0 → 5/);
 assert.match((await p.ask('compare their results')).text,/12 closed candles in common/);
 assert.equal(p.calls.length,0);
});
test('expiry and panel changes prevent a trial from becoming the active preview',async()=>{
 const p=await fixture();
 await p.ask('set first period in this pair to 15?');
 p.advance(120000);
 assert.equal((await p.ask('use that pair edit')).ok,false);
 assert.equal(p.calls.length,0);
 const b=await fixture();
 await b.ask('set first period in this pair to 15?');
 const pending=P.turn('use that pair edit',b.env);
 b.chart.activeChart=2;
 assert.equal((await pending.run()).ok,false);
 assert.equal(b.calls.length,0);
});
test('signal corrections avoid inverted periods while keeping direction unchanged',async()=>{
 const signal=(a,b,dir)=>({kind:'signal',type:'ema',a,b,dir});
 const p=await fixture([signal(5,15,'up'),signal(8,20,'down')]);
 assert.match((await p.ask('set first fast period in this pair to 16?')).text,/must stay shorter/);
 assert.match((await p.ask('swap fast periods in this pair')).text,/upward EMA 8\/15.*downward EMA 5\/20/is);
 assert.equal(p.calls.length,0);
});
