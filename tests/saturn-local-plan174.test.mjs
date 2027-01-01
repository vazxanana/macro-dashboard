import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

async function plan(items,extra=0){
 const st={market:'xau',frame:'1h',activeChart:1,layout:1,ready:true};
 const bars=n=>Array.from({length:n},(_,i)=>({time:3600*i,open:100,high:110,low:90,close:100}));
 const reads=[];
 const env={now:()=>36e7,chartState:()=>({...st}),deskCan:()=>true,
   drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,bars:()=>bars(20)}),
   desk:async r=>{reads.push(r);return bars(extra);},previewHintsAllowed:()=>false};
 const preview=await P.propose(env,{items});
 return {env,st,reads,preview,ask:q=>P.turn(q,env).run()};
}
const ema=n=>({kind:'ma',type:'ema',n});
test('share an extra history window, retain unused candles and describe the next threshold',async()=>{
 const p=await plan([ema(10),ema(50),ema(80),{kind:'ma',type:'hma',n:36}],30);
 const initial=p.reads.length,q='What can we cover with 25 more closed candles?';
 assert.equal(P.ownsReview(q,p.env,p.preview.text),true);
 const r=await p.ask(q);
 assert.match(r.text,/Ready in this preview — EMA 10/);
 assert.match(r.text,/needed — 20.*Covers 2 of 3.*Unused allowance — 5/);
 assert.match(r.text,/1h • 20 more for EMA 50, HMA 36/);
 assert.match(r.text,/Next threshold — 50.*Short by 25/);
 assert.equal(p.reads.length,initial);
});
test('minimum cost for a goal can cover several checks at the same threshold',async()=>{
 const p=await plan([ema(50),{kind:'ma',type:'sma',n:50},ema(90)],30);
 assert.match((await p.ask('fewest extra bars for at least 1 blocked step')).text,/needed — 20.*Covers 2 of 3/);
 assert.match((await p.ask('minimum extra bars for all blocked checks on 1h')).text,/needed — 60.*Covers 3 of 3/);
 assert.equal((await p.ask('how many extra candles for 4 steps?')).ok,false);
});
test('different intervals cannot share history and a chart change invalidates a queued estimate',async()=>{
 const p=await plan([ema(50),{...ema(50),frame:'15m'}],30);
 const count=p.reads.length;
 assert.match((await p.ask('what if we load 20 extra candles?')).text,/Covers 1 of 2.*2 equally small allocations/s);
 assert.match((await p.ask('plan with 0 extra bars on 1h')).text,/Outside 1h.*Covers 0 of 1/s);
 assert.match((await p.ask('minimum extra bars for all checks')).text,/needed — 40/);
 const stale=P.turn('plan with 30 more bars',p.env);
 p.st.activeChart=2;
 assert.match((await stale.run()).text,/chart or saved plan changed/);
 assert.equal(p.reads.length,count);
});
test('missing confluence cannot be resolved from length alone',async()=>{
 const p=await plan([{kind:'range',n:10},ema(90),{kind:'confluence'}]);
 assert.match((await p.ask('plan with 100 extra bars')).text,/Needs separate checks.*Covers 1 of 1.*overlaps/s);
});
