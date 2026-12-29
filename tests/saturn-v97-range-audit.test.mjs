import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function session(t,prices='2040.05, 2010.3, 2070.1 and 2020'){
 const chart={ready:true,market:'xau',frame:'1h',layout:1,activeChart:1,indicators:[]};
 const p=await talk35(false,{speechChart:()=>chart,chartState:()=>chart});
 t.after(()=>p.live.dispose());
 async function say(q,re){
  const text=await p.voice(q);
  assert.deepEqual(p.asked,[],q);
  assert.match(text,re,q+' => '+text);
 }
 await say('Set up gold one hour with EMA twenty',/draft started/i);
 await say('mark levels '+prices,/confirm level list/i);
 return {say,async preview(values){
  await say('confirm level list',/queued 4/i);
  await p.voice('preview it');
  const expected=['show gold 1h','add ema 20',...values.map(n=>'mark level '+n)];
  assert.deepEqual(p.asked,['preview chart setup: '+expected.join(' then ')]);
 }};
}
for(const [request,explicit,values] of [
 ['reverse levels two through three','reverse positions two through three',[2,4,3,5.4]],
 ['shift prices two through three up by one','shift positions two through three up by one',[2,4,5,5.4]],
 ['copy decimal from last to levels two through three','copy decimal from last to positions two through three',[2,3.4,4.4,5.4]],
 ['replace levels one through two with 6 and 7','replace levels first through second with 6 and 7',[6,7,4,5.4]]
]){
 test('require distinct positions for '+request,async t=>{
  const s=await session(t,'2, 3, 4 and 5.4');
  await s.say(request,/clear positions.*unchanged/i);
  await s.say('confirm level list',/Level 1, 2.*Level 2, 3.*Level 3, 4.*confirm level list/i);
  await s.say(explicit,/confirm level list/i);
  await s.preview(values);
 });
}
for(const [request,question,values] of [
 ['move the first to the end','no, after the second?',[2010.3,2070.1,2020,2040.05]],
 ['copy the decimal from the first to the second','no, to the last instead?',[2040.05,2010.05,2070.1,2020]]
]){
 test('question cannot amend or approve a completed edit: '+question,async t=>{
  const s=await session(t);
  await s.say(request,/confirm level list/i);
  await s.say(question,/unchanged/i);
  await s.say('confirm level list',/confirm level list/i);
  await s.preview(values);
 });
}
for(const q of ['move the first','copy the decimal from the first']){
 test('a new replacement retires the destination prompt for '+q,async t=>{
  const s=await session(t);
  await s.say(q,/where|which position/i);
  await s.say('replace the second',/2010.3.*replacement price/i);
  await s.say('confirm level list',/2010.3.*replacement price/i);
  await s.say('cancel replacement',/replacement cancelled.*confirm level list/i);
  await s.preview([2040.05,2010.3,2070.1,2020]);
 });
}
