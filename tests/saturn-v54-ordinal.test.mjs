import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

const box='draw a box around the last 12 candles',mid='create a 5-candle range midpoint indicator';
async function draft(t,extra=false){
 const state={ready:true,market:'xau',frame:'1h',activeChart:1,layout:1};
 const f=await talk35(false,{frameSize:320,speechChart:()=>state});
 t.after(()=>f.live.dispose());
 await f.voice('enable early transcription');
 await f.voice('draft drawings '+box+' then '+mid+(extra?' then '+box.replace('12','10'):''));
 assert.match(await f.voice(extra?'double the box':'double it'),/Which drawing/i);
 f.brief=async text=>{
  f.scheduled.get(260)?.();f.spoken.length=0;
  const quiet=n=>{for(let i=0;i<n;i++)f.feed(.001,33);};
  const n=f.requests.length;
  quiet(30);for(const x of [540,810,1090,970,720,810,690,520])f.feed(x/32768,x);
  quiet(8);assert.equal(f.requests.length,n+1);
  f.requests.at(-1).finish(text);await f.flush();assert.deepEqual(f.spoken,[]);
  quiet(15);await f.flush();assert.deepEqual(f.asked,[]);
  return f.spoken.join(' ');
 };
 return f;
}
for(const [word,expected] of [['First.',/box, 24.*midpoint, 5/],['the second one',/box, 12.*midpoint, 10/],['last',/box, 12.*midpoint, 10/]]){
 test('A brief drawing selection accepts '+word,async t=>{
  const f=await draft(t);
  assert.match(await f.brief(word),expected);
 });
}
test('Ambiguity, unrelated actions and nonmatching ordinals preserve the same adjustment',async t=>{
 const f=await draft(t,true);
 for(const word of ['the box','either'])assert.match(await f.voice(word),/Choose 1 or 3/);
 for(const word of ['both','undo','approve drawing','first then preview drawings','preview drawings','[noise]']){
  assert.match(await f.brief(word),/Choose 1 or 3/);
 }
 assert.match(await f.brief('second'),/matching drawings/);
 assert.match(await f.brief('third'),/box, 12.*midpoint, 5.*box, 20/);
 await f.voice('preview drawings');
 assert.deepEqual(f.asked,[box+' then '+mid+' then '+box.replace('12','20')]);
});
