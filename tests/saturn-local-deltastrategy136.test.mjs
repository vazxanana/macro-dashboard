import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-strategy.js';

async function fixture(){
 let now=Date.UTC(2026,1,11,15,30),saved={},reads=0,writes=0,frame='1h',document='Gold.\n- Buy when the 1h close is above the previous candle high.\n- Buy when the 4h close is above the previous candle high.';
 const row={close:2005,offset:0,missing:false};
 const api=async b=>b.action==='companionList'?{files:[{id:'a',name:'plan.md',indexed:true}]}:{id:'a',text:document};
 const env={now:()=>now,load:()=>structuredClone(saved),save:v=>{writes++;saved=structuredClone(v);},
  chartState:()=>({market:'xau',frame,ready:true,activeChart:1}),
  candles:async(k,f)=>{
   reads++;
   if(row.missing&&f==='1h')return [];
   const step=f==='4h'?14400:3600,end=Math.floor(now/1000/step)*step+(f==='1h'?row.offset:0);
   return Array.from({length:50},(_,i)=>({time:end-(50-i)*step,open:2000,low:1990,
    high:i===49?Math.max(2010,row.close+1):2010,close:i===49&&f==='1h'?row.close:2005}));
  }};
 const ask=q=>S.turn(q,env,api)?.run();
 await ask('read my strategy');
 assert.equal((await ask('approve the rules')).ok,true);
 const check=async(ms=60000)=>{now+=ms;assert.ok((await ask('check my strategy')).ok);};
 await check(0);
 return {ask,env,row,check,counts:()=>[reads,writes],tick:n=>now+=n,move:()=>frame='15m',edit:()=>document+='\nRevised.'};
}
test('short comparison cites each check time and excludes a hypothetical verdict',async()=>{
 const f=await fixture();
 f.row.close=2020;await f.check();
 await f.ask('what if rule 1 failed?');
 const n=f.counts(),r=await f.ask('What changed since last time?');
 assert.match(r.text,/Scenario assumptions are excluded/);
 assert.match(r.text,/15:30:00 UTC.*15:31:00 UTC/);
 assert.match(r.text,/Changed status • rule 1 \(not met → met\)/);
 assert.match(r.text,/Same evidence and status • rule 2/);
 assert.doesNotMatch(r.text,/Buy when|2005|2020/);
 assert.deepEqual(f.counts(),n);
});
test('revisions at a fixed candle timestamp differ from new closes',async()=>{
 const f=await fixture();
 f.row.close=2007;await f.check();
 for(const q of ['which rules changed on the same candle','which rules changed evidence only on H1']){
  assert.match((await f.ask(q)).text,/Rule 1.*2005.*2007/);
 }
 assert.match((await f.ask('which rules used a new candle')).text,/No rules matched/);
 assert.match((await f.ask('which rules changed conditions')).text,/No rules matched/);
 f.row.close=2020;await f.check();
 assert.match((await f.ask('which rules changed conditions')).text,/Rule 1.*NOT MET → MET/);
});
test('new candle without a changed verdict remains visible while a backwards jump is withheld',async()=>{
 const f=await fixture();
 f.row.offset=-3600;await f.check();
 assert.match((await f.ask('recap the last two strategy checks')).text,/History moved backwards.*rule 1/);
 f.row.offset=0;await f.check();
 assert.match((await f.ask('which rules used a new candle')).text,/Rule 1.*Candle time moved/);
});
test('missing and recovered readings stay separate from a known failed condition',async()=>{
 const f=await fixture();f.row.missing=true;await f.check();
 assert.match((await f.ask('which rules lost data')).text,/Rule 1.*NOT MET → UNKNOWN/);
 f.row.missing=false;await f.check();
 assert.match((await f.ask('which rules regained data')).text,/Rule 1.*UNKNOWN → NOT MET/);
 assert.match((await f.ask('briefly what changed on H4')).text,/Same evidence and status • rule 2/);
});
test('expired, altered and switched inputs cannot yield prior results',async()=>{
 const f=await fixture();await f.check();
 for(const q of ['what changed since last time and draw it','which rules lost data on H1 and sell'])
  assert.equal(S.hasFollowup(q,f.env),false);
 f.tick(240000);assert.equal((await f.ask('briefly what changed')).ok,false);
 await f.check(0);f.edit();
 const result=await f.ask('what changed since last time');
 assert.equal(result.ok,false);assert.doesNotMatch(result.text,/Same evidence|Changed status/);
 const g=await fixture();await g.check();g.move();
 assert.equal(S.hasFollowup('briefly what changed',g.env),false);
});
