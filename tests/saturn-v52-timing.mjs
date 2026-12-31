import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

test('Only accepted brief chart clarifications contribute to setup timing',async t=>{
 let now=100;
 const f=await talk35(false,{frameSize:320,setup:w=>{w.performance={now:()=>now};}});
 t.after(()=>f.live.dispose());
 await f.voice('Set up Gold 1 hour with M820 and RSI14');
 async function brief(word,delay){
  f.scheduled.get(260)?.();f.spoken.length=0;
  const n=f.requests.length;
  const quiet=()=>{for(let i=0;i<30;i++)f.feed(.001,33);};
  quiet();
  for(const x of [540,810,1090,970,720,810,690,520])f.feed(x/32768,x);
  assert.equal(f.requests.length,n);
  quiet();
  assert.equal(f.requests.length,n+1);
  now+=delay;f.requests.at(-1).finish(word);await f.flush();
  return f.spoken.join(' ');
 }
 await brief('Delete everything.',10);
 await brief('Yes.',10);
 assert.match(await brief('EMA',300),/which period/i);
 assert.match(await brief('20',300),/draft started/i);
 assert.match(await f.voice('Check setup speed'),/transcription 300 milliseconds/i);
 assert.deepEqual(f.asked,[]);
});
