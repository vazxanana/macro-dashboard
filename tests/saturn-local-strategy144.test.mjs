import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-strategy.js';

async function checked(){
 let doc='Gold.\n- Buy when the 1h close is above the previous candle high.\n- Buy when the 4h close is above the previous candle high.';
 let now=Date.UTC(2026,1,11,15,30),saved={},reads=0,writes=0,panel=1;
 const api=async b=>b.action==='companionList'?{files:[{id:'a',name:'plan.md',indexed:true}]}:{id:'a',text:doc};
 const env={now:()=>now,load:()=>structuredClone(saved),save:m=>{saved=structuredClone(m);writes++;},
  chartState:()=>({market:'xau',frame:'1h',ready:true,activeChart:panel}),
  candles:async(k,f)=>{
   reads++;
   if(f==='4h')return [];
   const end=Math.floor(now/3600000)*3600;
   return Array.from({length:50},(_,i)=>({time:end-(50-i)*3600,open:2000,low:1990,high:2010,close:2005}));
  },desk:()=>assert.fail('unexpected desk operation')};
 const queue=q=>S.turn(q,env,api),ask=q=>queue(q)?.run();
 await ask('read my strategy');
 assert.ok((await ask('approve the rules')).ok);
 assert.ok((await ask('check my strategy')).ok);
 return {ask,queue,env,change:()=>doc+='\nrevision',move:()=>panel++,tick:ms=>now+=ms,counts:()=>[reads,writes]};
}
test('unavailable evidence appears before a failed comparison, with quotes only on request',async()=>{
 const p=await checked(),counts=p.counts();
 const summary=await p.ask('what should I recheck first?');
 assert.match(summary.text,/1 unknown, 1 failed.*1\. Rule 2, condition 1.*2\. Rule 1, condition 1/s);
 assert.equal(summary.view,null);
 const detail=await p.ask('explain the first issue');
 assert.match(detail.text,/Unverified/);
 assert.doesNotMatch(detail.text,/Buy when/);
 assert.match(detail.view.rows[0].quote,/4h close/);
 assert.deepEqual(detail.view.actions,[]);
 const next=await p.ask('next issue');
 assert.match(next.text,/Rule 1, condition 1.*2005.*2010.*wick/s);
 assert.equal((await p.ask('next issue')).ok,false);
 assert.match((await p.ask('previous issue')).text,/Rule 2,/);
 assert.deepEqual(p.counts(),counts);
});
test('narrow a list by section or rule without mixing unknown and failed tests',async()=>{
 const p=await checked();
 assert.match((await p.ask('which rule conditions failed or lack evidence for long entries?')).text,/1 unknown, 1 failed/);
 assert.match((await p.ask('only the failed ones')).text,/0 unknown, 1 failed/);
 assert.match((await p.ask('only the unknown ones')).text,/1 unknown, 0 failed/);
 assert.match((await p.ask('which conditions failed in rule two?')).text,/0 unknown, 0 failed/);
 assert.equal((await p.ask('what should I recheck for exits?')).ok,false);
});
test('condition references validate both numbers and retire unrelated list positions',async()=>{
 const p=await checked();
 await p.ask('show the recheck list');
 assert.equal((await p.ask('explain condition 2 of rule 1')).ok,false);
 assert.match((await p.ask('show condition one of rule one')).view.rows[0].quote,/1h close/);
 assert.equal(S.hasFollowup('next issue',p.env),false);
});
test('document drift and stale requests cannot reveal a passage',async()=>{
 const p=await checked();
 const queued=p.queue('explain condition 1 in rule 1');
 await p.ask('which conditions lack evidence?');
 assert.equal((await queued.run()).ok,false);
 p.change();
 const changed=await p.ask('show issue one');
 assert.equal(changed.ok,false);
 assert.equal(changed.view,null);
});
test('panel, time and unrelated commands do not inherit a diagnostic request',async()=>{
 const p=await checked();
 await p.ask('show failed conditions');
 for(const q of ['next issue and draw it','approve the next issue','do not show failed conditions','what should I recheck first and buy'])
  assert.equal(S.hasFollowup(q,p.env),false,q);
 p.move();
 assert.equal(S.hasFollowup('next issue',p.env),false);
 const a=await checked();
 await a.ask('show failed conditions');
 a.tick(300000);
 assert.equal(S.hasFollowup('next issue',a.env),false);
});
