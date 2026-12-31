import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function session(t,prices='2040, 2010 and 2070'){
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
 await say('Set up gold one hour with EMA twenty',/draft started/i);
 await say('mark levels '+prices,/confirm level list/i);
 return {p,chart,say,late,advance:ms=>now+=ms,change:()=>preview={},async preview(...values){
  await p.voice('preview it');
  const steps=['add ema 20',...values.map(n=>'mark level '+n)];
  assert.deepEqual(p.asked,['preview chart setup: show gold 1h then '+steps.join(' then ')]);
 }};
}
test('rank queries report original positions without sorting or authorizing',async t=>{
 const s=await session(t);
 await s.say('Which is highest?',/Level 3, 2070 is the highest/);
 await s.say('Which one is the lowest?',/Level 2, 2010 is the lowest/);
 await s.say('repeat the first one',/^Level 1, 2040\.$/);
 await s.say('confirm level list',/2040.*2010.*2070.*confirm level list/);
 await s.say('confirm level list',/queued 3/i);
 await s.preview(2040,2010,2070);
});
test('exact fractional ranking and new positions after removal',async t=>{
 const s=await session(t,'1.00000002, 1.00000001 and 1.00000003');
 await s.say('remove the second level',/Level 1, 1\.00000002.*Level 2, 1\.00000003/);
 await s.say('which is highest and lowest',/Level 2.*highest.*Level 1.*lowest/);
 await s.say('put it back',/previous list restored.*1\.00000001/i);
 await s.say('confirm level list',/queued 3/i);
 await s.preview('1.00000002','1.00000001','1.00000003');
});
for(const q of ['drop the first one','remove level one','leave out the first price','skip number 1']){
 test(q,async t=>{
  const s=await session(t);
  await s.say(q,/Level 1, 2010.*Level 2, 2070/);
  await s.say('confirm level list',/queued 2/i);
  await s.preview(2010,2070);
 });
}
test('one remaining level is still a draft edit requiring confirmation',async t=>{
 const s=await session(t,'2050 and 2060');
 await s.say('remove the last one',/2050.*confirm level list/);
 await s.say('remove the first one',/only level/);
 await s.say('repeat the list',/2050.*confirm level list/);
 await s.say('confirm level list');
 await s.preview(2050);
});
test('replace across a pause, inspect, undo and redo',async t=>{
 const s=await session(t);
 await s.say('replace the second one',/2010.*replacement price/);
 await s.say('which level is highest',/2070.*highest/);
 await s.say('confirm level list',/replacement price/);
 await s.say('two thousand and ninety point five',/2040.*2090\.5.*2070/);
 await s.say('which is highest',/Level 2, 2090\.5/);
 await s.say('undo that correction',/Previous list restored.*2040.*2010.*2070/);
 await s.say('redo that',/2040.*2090\.5.*2070/);
 await s.say('confirm level list',/queued 3/i);
 await s.preview(2040,2090.5,2070);
});
test('undo after a removal and replacement restores one revision at a time',async t=>{
 const s=await session(t);
 await s.say('remove the first one',/2010.*2070/);
 await s.say('swap out number two for 2055',/2010.*2055/);
 await s.say('undo my last change',/2010.*2070/);
 await s.say('undo that',/2040.*2010.*2070/);
 await s.say('replace the last with 2100',/2040.*2010.*2100/);
 await s.say('redo that',/no list edit/);
 await s.say('repeat the list',/2040.*2010.*2100/);
 await s.say('confirm level list',/queued 3/i);
 await s.say('undo voice edit',/previous draft restored/i);
 await s.preview();
});
test('late completion from a replaced list cannot confirm the restored one',async t=>{
 const s=await session(t);
 await s.say('replace the second with 2110',/2110/,3);
 await s.say('undo that',/2040/,3);
 s.late[0](true);
 await s.say('confirm level list',/2040.*2010.*2070.*confirm level list/i);
 s.late[1](true);
 await s.say('confirm level list',/queued 3/i);
 await s.preview(2040,2010,2070);
});
for(const q of ['remove level for','remove number seven','remove the second then approve drawing','replace the first with 2010','drop the second and delete the first','undo that and preview it']){
 test('never approve after '+q,async t=>{
  const s=await session(t);
  await s.say(q,/no levels added/i);
  await s.say('confirm level list',/no level list/i);
  await s.preview();
 });
}
for(const cause of ['expiry','panel','preview']){
 test('history is local to the proposal after '+cause,async t=>{
  const s=await session(t);
  s.advance(25000);
  await s.say('remove the second',/2040.*2070/);
  if(cause==='expiry')s.advance(5000);else if(cause==='panel')s.chart.activeChart++;else s.change();
  await s.say('undo that',/expired/i);
  await s.say('confirm level list',/no level list/i);
  s.chart.activeChart=1;await s.preview();
 });
}
test('restore the entire proposed list without changing the existing setup',async t=>{
 const s=await session(t);
 await s.say('drop the second one',/2040.*2070/);
 await s.say('replace the last with 2100',/2040.*2100/);
 await s.say('what are the highest and the lowest prices',/2100.*highest.*2040.*lowest/);
 await s.say('restore the original list',/2040.*2010.*2070/);
 await s.say('what is the second price',/^Level 2, 2010\.$/);
 await s.say('confirm level list',/2040.*2010.*2070/);
 await s.say('confirm level list',/queued 3/i);
 await s.preview(2040,2010,2070);
});
test('withdrawing an unfinished replacement preserves previous edits',async t=>{
 const s=await session(t);
 await s.say('drop the second one',/2040.*2070/);
 await s.say('replace the last',/replacement price/);
 await s.say('cancel replacement',/Replacement cancelled.*2040.*2070/);
 await s.say('confirm level list',/queued 2/i);
 await s.preview(2040,2070);
});
