import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

const ema=n=>({kind:'ma',type:'ema',n});
const approve='approve pending correction';
async function fixture(items=[ema(10),ema(20),{kind:'range',n:8},ema(40)],fail=false){
 let at=1800000000000;
 const state={market:'xau',frame:'1h',activeChart:1,layout:2,ready:true};
 const bars=Array.from({length:110},(_,i)=>({time:at/1000-(120-i)*3600,open:100,high:102+i/100,low:99,close:101}));
 const writes=[],missing=new Set(['rows']);
 const env={now:()=>at,chartState:()=>state,deskCan:k=>!missing.has(k),
  drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,bars:()=>bars}),
  desk:async a=>{
   writes.push(a);
   if(fail)throw Object.assign(Error('page busy'),{plain:true});
   if(a.do==='shapes')return {added:a.add.map(v=>JSON.stringify(v)),kept:0};
   return 'added';
  }};
 const ask=q=>P.turn(q,env).run();
 assert.ok((await P.propose(env,{items})).ok);
 assert.equal((await ask('approve step by step')).ok,!fail);
 return {env,ask,state,bars,writes,missing,advance:ms=>at+=ms};
}
test('a correction preview changes only a pending action after separate approval and execution',async()=>{
 const {env,ask,writes}=await fixture();
 const preview='change step two to SMA 30';
 assert.ok(P.ownsReview(preview,env,''));
 assert.match((await ask(preview)).text,/Preview only.*EMA 20 → SMA 30.*Completed actions stay fixed • EMA 10.*2\. SMA 30/s);
 assert.equal((await ask('continue all')).ok,false);
 assert.equal((await ask('skip this step')).ok,false);
 assert.equal((await ask('approve')).ok,false);
 assert.match((await ask('what stays the same?')).text,/EMA 20 → SMA 30/);
 assert.match((await ask(approve)).text,/Approved correction.*Nothing ran/);
 assert.equal((await ask(approve)).ok,false);
 assert.equal(writes.length,1);
 assert.match((await ask('next step')).text,/Paused after action 2/);
 assert.deepEqual(writes.map(a=>a.list[0]),[{t:'ema',n:10},{t:'sma',n:30}]);
 assert.match((await ask('show my paused plan receipt')).text,/Action 1 • confirmed • EMA 10.*Action 2 • confirmed • SMA 30/s);
});
test('discard and invalid replacements preserve the approved item',async()=>{
 const f=await fixture();
 for(const q of ['change action 1 to EMA 90','change step 2 to EMA 10','change step 2 to EMA 200','change step 3 to RSI 7','change step 2 to 0'])
  assert.equal((await f.ask(q)).ok,false,q);
 await f.ask('change next step to 25');
 assert.match((await f.ask('make it 35 instead')).text,/EMA 20 → EMA 35/);
 assert.ok((await f.ask('discard pending correction')).ok);
 await f.ask('next step');
 assert.deepEqual(f.writes.map(x=>x.list[0].n),[10,20]);
});
test('chart, feed, control, elapsed time and ticket changes reject stale approval',async()=>{
 for(const change of [f=>f.bars.at(-1).high++,f=>f.state.activeChart++,f=>f.missing.add('ind'),f=>f.advance(120000),f=>f.advance(-10)]){
  const f=await fixture();
  assert.ok((await f.ask('change step 2 to 25')).ok);
  change(f);
  assert.equal((await f.ask(approve)).ok,false);
  assert.equal(f.writes.length,1);
 }
 const p=await fixture();
 await p.ask('change step 2 to 25');
 const late=P.turn(approve,p.env);
 await p.ask('use 35 instead');
 assert.equal((await late.run()).ok,false);
 assert.equal(p.writes.length,1);
});
test('box length uses the existing closed-bar offset and preserves the approved queue',async()=>{
 const p=await fixture([ema(10),{kind:'range',n:8,skipBars:3},ema(30)]);
 assert.match((await p.ask('preview change step 2 to 12 candles')).text,/Box of 12 candles.*3 closed bars back/);
 await p.ask(approve);
 await p.ask('next step');
 const box=p.writes[1].add[0];
 assert.equal(box.t1,p.bars.at(-15).time);
 assert.equal(box.t2,p.bars.at(-4).time);
 assert.equal(p.writes.length,2);
});
test('failed attempts cannot be replaced and a stale action number cannot reopen completed work',async()=>{
 const stopped=await fixture(undefined,true);
 assert.match((await stopped.ask('change step 2 to EMA 50')).text,/Resolve any failed action/);
 const p=await fixture();
 const stale=P.turn('change step 2 to 25',p.env);
 await p.ask('next step');
 assert.equal((await stale.run()).ok,false);
 assert.equal((await p.ask('change step 2 to 25')).ok,false);
 assert.equal(p.writes.length,2);
});
