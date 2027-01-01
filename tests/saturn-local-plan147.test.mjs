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
test('shared length thresholds use the largest requirement and actual history observations',async()=>{
 const p=await plan([ema(50),ema(80),{kind:'ma',type:'hma',n:36}],30);
 const initial=p.reads.length,q='How many more candles do we need?';
 assert.equal(P.ownsReview(q,p.env,p.preview.text),true);
 const r=await p.ask(q);
 assert.match(r.text,/80 closed candles cover/);
 assert.match(r.text,/EMA 50 — 30 of 50 loaded, short by 20/);
 assert.match(r.text,/HMA 36 — 30 of 41 loaded, short by 11/);
 assert.equal(p.reads.length,initial);
});
test('one range has two levels but cannot confirm overlap alone',async()=>{
 const p=await plan([{kind:'range',n:10},ema(90),{kind:'confluence'}]);
 const r=await p.ask('what feeds the overlap?');
 assert.match(r.text,/1 part supplied levels/);
 assert.match(r.text,/single part cannot confirm/);
 assert.match(r.text,/Excluded as unavailable — EMA 90/);
});
test('longer feed recovery is reported without changing the current plan',async()=>{
 const p=await plan([ema(10),ema(40),ema(80)],50);
 const r=await p.ask('what would unblock this plan?');
 assert.match(r.text,/EMA 40 became available using 50 closed 1h candles/);
 assert.match(r.text,/2 ready, 1 blocked/);
 const stale=P.turn('show shared blockers',p.env);
 p.st.activeChart=2;
 assert.match((await stale.run()).text,/chart or saved plan changed/);
});
