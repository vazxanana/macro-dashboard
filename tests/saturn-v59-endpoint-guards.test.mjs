import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

const request='compare the last two sup ply retests and trace both reversals';
async function listening(t,early=false){
 const state={market:'xau',frame:'1h',ready:true,activeChart:1,layout:1};
 const mic=await talk35(false,{frameSize:320,speechChart:()=>state});
 t.after(()=>mic.live.dispose());
 if(early)await mic.voice('enable early transcription');
 assert.match(await mic.voice(request),/supply or demand/i);
 mic.scheduled.get(260)?.();
 mic.requests.length=mic.spoken.length=0;
 const quiet=n=>{for(let i=0;i<n;i++)mic.feed(.001,33);};
 quiet(30);
 return {mic,quiet};
}
for(const early of [false,true])for(const frames of [8,9]){
 test('steady noise leaves the comparison open without upload, '+frames+' frames, early '+early,async t=>{
  const {mic,quiet}=await listening(t,early);
  for(let i=0;i<frames;i++)mic.feed(700/32768,700);
  quiet(40);
  await mic.flush();
  assert.equal(mic.requests.length,0);
  assert.deepEqual(mic.asked,[]);
  assert.deepEqual(mic.spoken,[]);
  await mic.voice('supply');
  assert.deepEqual(mic.asked,[request.replace('sup ply','supply')]);
 });
}
for(const [frames,tail] of [[50,23],[75,30]]){
 test('unrelated '+frames*20+' ms utterance keeps the default '+tail*20+' ms pause during a comparison',async t=>{
  const {mic,quiet}=await listening(t);
  for(let i=0;i<frames;i++){
   const level=i%2?1800:2600;
   mic.feed(level/32768,level);
  }
  quiet(tail-1);
  await mic.flush();
  assert.equal(mic.requests.length,0);
  assert.deepEqual(mic.asked,[]);
  quiet(1);
  assert.equal(mic.requests.length,1);
  const unrelated='explain the difference between volume and price';
  mic.requests[0].finish(unrelated);
  await mic.flush();
  assert.deepEqual(mic.asked,[unrelated]);
 });
}
