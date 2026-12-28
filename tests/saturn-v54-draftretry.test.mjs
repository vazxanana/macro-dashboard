import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function session(t){
 let now=1000;
 const state={market:'xau',frame:'1h',ready:true,activeChart:1,layout:1};
 const f=await talk35(false,{frameSize:320,speechChart:()=>state,setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 t.after(()=>f.live.dispose());
 await f.voice('Enable early transcription');
 await f.voice('Draft a box');
 function count(){
  f.scheduled.get(260)?.();f.spoken.length=0;
  const quiet=n=>{for(let i=0;i<n;i++)f.feed(.001,33);};
  quiet(30);
  for(const x of [540,810,1090,970,720,810,690,520])f.feed(x/32768,x);
  quiet(23);
 }
 return {...f,count,advance:ms=>now+=ms};
}
for(const kind of ['timeout','cooldown'])test('Missing drawing count survives one '+kind+' without replay',async t=>{
 const f=await session(t);
 f.count();
 const req=f.requests.at(-1),n=f.requests.length;
 if(kind==='timeout'){f.advance(8000);f.scheduled.get(8000)();}
 else req.finish('',429,5);
 await f.flush();
 assert.match(f.spoken.join(' '),/repeat just the candle count.*how many candles/i);
 if(kind==='timeout'){assert.ok(req.signal.aborted);req.finish('fifty');}
 else f.advance(5000);
 await f.flush();assert.equal(f.requests.length,n);
 f.count();assert.equal(f.requests.length,n+1);
 f.requests.at(-1).finish('twelve');await f.flush();
 assert.match(f.spoken.join(' '),/box, 12/i);
 assert.deepEqual(f.asked,[]);
});
test('A cooldown reaching the original drawing deadline cannot offer a stale retry',async t=>{
 const f=await session(t);
 f.advance(25000);f.count();
 const n=f.requests.length;f.requests.at(-1).finish('',429,5);await f.flush();
 assert.match(f.spoken.join(' '),/expire before.*restart/i);
 assert.doesNotMatch(f.spoken.join(' '),/how many candles/i);
 f.advance(5000);f.count();assert.equal(f.requests.length,n);
 assert.deepEqual(f.asked,[]);
});
