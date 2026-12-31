import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function session(t,early){
 let now=1000;
 const f=await talk35(false,{frameSize:320,setup:w=>{w.Date=class extends Date{static now(){return now;}};}});
 t.after(()=>f.live.dispose());
 if(early)await f.voice('Enable early transcription');
 assert.match(await f.voice('Set up gold one hour with EMA 20 and ATR'),/which period/i);
 const quiet=n=>{for(let i=0;i<n;i++)f.feed(.001,33);};
 function brief(){
  f.scheduled.get(260)?.();f.spoken.length=0;
  const before=f.requests.length;
  quiet(30);
  for(const x of [540,810,1090,970,720,810,690,520])f.feed(x/32768,x);
  quiet(8);assert.equal(f.requests.length,before+Number(early));
  quiet(15);assert.equal(f.requests.length,before+1);
  return f.requests.at(-1);
 }
 return {...f,brief,advance:ms=>now+=ms};
}
for(const early of [false,true])test('A brief timed-out period can be spoken again without resending audio, early '+early,async t=>{
 const f=await session(t,early);
 const original=f.brief(),n=f.requests.length;
 f.advance(8000);f.scheduled.get(8000)();await f.flush();
 assert.equal(original.signal.aborted,true);
 assert.match(f.spoken.join(' '),/timed out.*period.*A T R/i);
 original.finish('fifty');await f.flush();
 assert.equal(f.requests.length,n);
 f.brief().finish('five');await f.flush();
 assert.match(f.spoken.join(' '),/draft started.*ema 20.*atr 5\b/i);
 assert.deepEqual(f.asked,[]);
});
test('Two brief timeouts disarm the setup',async t=>{
 const f=await session(t,true);
 for(let i=0;i<2;i++){
  f.brief();f.advance(8000);f.scheduled.get(8000)();await f.flush();
 }
 assert.doesNotMatch(f.spoken.join(' '),/period.*A T R/i);
 assert.doesNotMatch(await f.voice('Five'),/draft started/i);
});
test('Brief rate limit feedback respects the original period deadline',async t=>{
 const f=await session(t,true);
 f.advance(26000);f.brief().finish('',429,4);await f.flush();
 assert.match(f.spoken.join(' '),/expire before/i);
 assert.deepEqual(f.asked,[]);
});
