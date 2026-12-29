import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

const seed='Set up gold one hour with level 2100.75 and EMA twenty and level 2034.27 and RSI fourteen and level 2050.1';
async function session(t){
 let now=100000,freeze=0,preview=null;
 const chart={ready:true,market:'xau',frame:'1h',layout:1,activeChart:1,indicators:[]};
 const late=[],heard=[];
 const p=await talk35(false,{chartState:()=>chart,speechChart:()=>chart,zonePreview:()=>preview,setup(w){
  w.Date=class extends Date{static now(){return now;}};
 },player:{quiet(){},aloud(text,done){heard.push(text);if(heard.length===freeze)late.push(done);else done(true);return true;}}});
 t.after(()=>p.live.dispose());
 async function say(q,re,stop=0){
  freeze=stop;heard.length=0;
  const before=late.length;
  await p.voice(q);
  const text=heard.join(' ');
  assert.deepEqual(p.asked,[],q);
  if(re)assert.match(text,re,q+' => '+text);
  if(stop)assert.equal(late.length,before+1);
  return text;
 }
 await say(seed,/draft started/i);
 return {p,chart,say,late,expire:()=>now+=30000,change:()=>preview={},async preview(first='2100.75',second='2034.27',third='2050.1'){
  await p.voice('preview it');
  assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level '+first+' then add ema 20 then mark level '+second+' then add rsi 14 then mark level '+third]);
 }};
}
test('read levels by draft order, skipping studies and retaining prices',async t=>{
 const s=await session(t);
 await s.say('Read back the second level',/^Level 2, step 3, 2034\.27, digits two zero three four point two seven\.$/i);
 await s.say('What is the last level?',/Level 3, step 5, 2050\.1/);
 await s.say('Read the price at step one',/Level 1, step 1, 2100\.75/);
 await s.say('confirm price correction',/no price correction/i);
 await s.preview();
});
for(const q of ['change the second level to 2,034.05','change the decimal on the second level to zero five','correct the price at step three to digits 20 34 point zero five','for level two, the decimal should be zero five','set level number 2 to 2034.05']){
 test(q,async t=>{
  const s=await session(t);
  await s.say(q,/Level 2, step 3.*2034\.27 to 2034\.05.*two zero three four point zero five/i);
  await s.say('yes',/confirm price correction/i);
  await s.say('confirm price correction',/updated level 2034\.05.*draft only/i);
  await s.preview(undefined,'2034.05');
 });
}
test('retargeting fractional digits recomputes the whole price and retires interrupted audio',async t=>{
 const s=await session(t);
 await s.say('change the decimal on the first level to five',/2100\.5/,2);
 await s.say('No, I meant the last level',/Level 3, step 5.*2050\.1 to 2050\.5/i,2);
 s.late[0](true);
 await s.say('confirm price correction',/2050\.1 to 2050\.5/i);
 s.late[1](true);
 await s.say('confirm price correction',/draft only/i);
 await s.preview(undefined,undefined,'2050.5');
});
test('reading a different original never authorizes or retargets a pending edit',async t=>{
 const s=await session(t);
 await s.say('change the second level to 2040.25',/2040\.25/,2);
 await s.say('read the first level',/Level 1, step 1.*2100\.75/i);
 s.late[0](true);
 await s.say('confirm price correction',/Level 2, step 3.*2040\.25/i);
 await s.say('confirm price correction',/draft only/i);
 await s.say('undo voice edit',/restored/i);
 await s.preview();
});
for(const q of ['change level for to 2040','change the fourth level to 2040','change the price at step two to 2040','change the second level to 2,034','change the last level to 2100.75']){
 test('never confirm '+q,async t=>{
  const s=await session(t);
  await s.say(q,/unclear|comma|already/i);
  await s.say('confirm price correction',/which level|please say/i);
  await s.say('cancel price correction',/unchanged/i);
  await s.preview();
 });
}
for(const q of ['change the second level to 2040 then preview it','change the second level to 2040 and delete everything','read the last level and approve drawing','change the second level to 2040 and confirm price correction']){
 test('block '+q,async t=>{
  const s=await session(t);
  await s.say(q);
  await s.say('confirm price correction');
  await s.say('cancel price correction');
  await s.preview();
 });
}
for(const cause of ['expiry','panel','preview']){
 test('retargeting cannot bypass '+cause,async t=>{
  const s=await session(t);
  await s.say('change the second level to 2040',/2040/);
  if(cause==='expiry')s.expire();else if(cause==='panel')s.chart.activeChart++;else s.change();
  await s.say('no I meant the first level',/draft changed, or the correction expired/i);
  await s.say('confirm price correction',/no price correction/i);
  s.chart.activeChart=1;
  await s.preview();
 });
}
test('read all levels without approving a pending change',async t=>{
 const s=await session(t);
 await s.say('change the decimal on the first level to zero five',/2100\.05/);
 await s.say('read all level prices',/Level 1, step 1, 2100\.75.*Level 2, step 3, 2034\.27.*Level 3, step 5, 2050\.1/);
 await s.say('confirm price correction',/2100\.75 to 2100\.05/);
 await s.say('no, I meant the second one',/2034\.27 to 2034\.05/);
 await s.say('read back the full revised price',/two zero three four point zero five/i);
 await s.say('confirm price correction',/draft only/i);
 await s.preview(undefined,'2034.05');
});
test('a literal price matching a different level position requires explicit selection',async t=>{
 const p=await talk35(false,{speechChart:()=>({ready:true,market:'xau',frame:'1h'})});
 t.after(()=>p.live.dispose());
 assert.match(await p.voice('Set up gold one hour with level 2 and EMA twenty and level 2050'),/draft started/i);
 assert.match(await p.voice('change level 2 to 2040'),/price or a position/i);
 assert.match(await p.voice('confirm price correction'),/which level/i);
 assert.match(await p.voice('change level number 2 to 2040'),/Level 2, step 3.*2050 to 2040/i);
 assert.match(await p.voice('confirm price correction'),/draft only/i);
 assert.deepEqual(p.asked,[]);
 await p.voice('preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then mark level 2 then add ema 20 then mark level 2040']);
});
