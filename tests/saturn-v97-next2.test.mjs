import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

const original=['2040.05','2010.3','2070.1','2020'];
async function session(t,prices=original){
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
 await say('mark levels '+prices.join(', '),/confirm level list/i);
 return {p,chart,say,late,advance:ms=>now+=ms,change:()=>preview={},async preview(values){
  await p.voice('preview it');
  const steps=['add ema 20',...values.map(n=>'mark level '+n)];
  assert.deepEqual(p.asked,['preview chart setup: show gold 1h then '+steps.join(' then ')]);
 }};
}
test('unchanged list and empty history are explicit',async t=>{
 const s=await session(t);
 await s.say('what changed?',/every position matches/i);
 await s.say('explain the latest operation',/no edits yet/i);
 await s.say('confirm level list',/2040.05.*2010.3.*2070.1.*2020.*confirm level list/);
 await s.say('confirm level list',/queued/i);
 await s.preview(original);
});
test('read changed entries only and compare the entire list by position',async t=>{
 const s=await session(t);
 await s.say('change the second to 2010.35',/2010.35/);
 await s.say('change the last to 2018',/2018/);
 const short=await s.say('read only changed entries',/Position 2 was 2010\.3, now 2010\.35, 0\.05 higher.*Position 4 was 2020, now 2018, 2 lower/);
 assert.doesNotMatch(short,/Position [13]/);
 await s.say('compare with the original by position',/Position 1 is unchanged.*Position 2 was.*Position 3 is unchanged.*Position 4 was/);
 await s.say('how many positions changed?',/2 positions changed.*4 levels/);
 await s.say('compare the third level with the original',/unchanged at 2070\.1/);
 await s.say('what was the original price at position two?',/Original position 2, 2010\.3/);
 await s.say('read the original list',/2010\.3.*2020/);
 await s.say('replay the full list',/2010\.35.*2018.*confirm level list/);
 await s.say('confirm level list',/queued/i);
 await s.preview([2040.05,2010.35,2070.1,2018]);
});
test('step through changed positions, reset after a new edit',async t=>{
 const s=await session(t);
 await s.say('swap the first and last',/2020.*2040.05/);
 await s.say('first change',/Position 1 was/);
 await s.say('next change',/Position 4 was/);
 await s.say('next change',/no more changed/i);
 await s.say('change the second to 2015',/2015/);
 await s.say('next change',/Position 1 was/);
 await s.say('explain the last edit',/Replaced a price.*Position 2 was/);
});
test('insertions and removals report new and empty positions',async t=>{
 const s=await session(t);
 await s.say('insert 2033 before the second',/2033/);
 await s.say('explain the latest operation',/Inserted a level.*Position 2.*2033.*Position 5 is new, 2020/);
 await s.say('restore position five',/no original price/i);
 await s.say('undo that',/restored/i);
 await s.say('remove the second',/2070.1/);
 await s.say('compare position four',/2020.*empty/);
 await s.say('restore position four',/empty/i);
 await s.say('restore the last level',/explicit position/i);
});
test('restore only one original price and retain the other edit',async t=>{
 const s=await session(t);
 await s.say('replace the second with 2031',/2031/);
 await s.say('replace the last with 2099',/2099/);
 await s.say('restore just the second level',/Restored position 2.*2010.3.*2099.*confirm level list/);
 await s.say('explain the latest operation',/Restored position 2.*2031.*2010.3/);
 await s.say('undo that',/2031.*2099/);
 await s.say('what changed last?',/Undid.*2010.3.*2031/);
 await s.say('redo that',/2010.3.*2099/);
 await s.say('what did you just do?',/Redid.*2031.*2010.3/);
 await s.say('confirm level list',/2010.3.*2099.*confirm level list/);
 await s.say('confirm level list',/queued/i);
 await s.preview([2040.05,2010.3,2070.1,2099]);
});
test('restoring a swapped value cannot create a duplicate',async t=>{
 const s=await session(t);
 await s.say('swap one and two',/2010.3.*2040.05/);
 await s.say('restore position one',/already at position 2/i);
 await s.say('confirm level list',/2010.3.*2040.05.*confirm level list/);
 await s.say('confirm level list',/queued/i);
 await s.preview([2010.3,2040.05,2070.1,2020]);
});
test('exact differences survive small fractional edits',async t=>{
 const s=await session(t,['1.00000001','2.00000001']);
 await s.say('replace the first with 1.00000002',/1\.00000002/);
 await s.say('compare position one',/0\.00000001 higher/);
});
test('interrupted short review cannot authorize a list',async t=>{
 const s=await session(t);
 await s.say('replace the first with 2075',/2075/,2);
 await s.say('read just the changes',/2075/,1);
 s.late[0](true);
 await s.say('confirm level list',/2075.*2010.3/,3);
 s.late[1](true);
 await s.say('confirm level list',/2075.*2010.3.*2070.1.*2020.*confirm level list/);
 s.late[2](true);
 await s.say('confirm level list',/queued/i);
 await s.preview([2075,2010.3,2070.1,2020]);
});
test('review does not skip an unfinished replacement',async t=>{
 const s=await session(t);
 await s.say('replace the second',/replacement price/);
 await s.say('read only the changes',/matches the original/i);
 await s.say('restore position two',/unchanged/i);
 await s.say('replay the whole list',/replacement price/);
 await s.say('confirm level list',/replacement price/);
 await s.say('2015',/2015/);
 await s.say('confirm level list',/queued/i);
 await s.preview([2040.05,2015,2070.1,2020]);
});
for(const q of ['restore the second level?','restore position eight','restore level for']){
 test('never infer a restoration from '+q,async t=>{
  const s=await session(t);
  await s.say('replace the second with 2031',/2031/);
  await s.say(q,/unchanged|explicit position/i);
  await s.say('compare position two',/2031/);
  await s.say('confirm level list',/2031.*confirm level list/);
  await s.say('confirm level list',/queued/i);
  await s.preview([2040.05,2031,2070.1,2020]);
 });
}
for(const cause of ['expiry','panel','preview','mixed']){
 test('review cannot bypass '+cause,async t=>{
  const s=await session(t);
  s.advance(25000);
  await s.say('change the first to 2025',/2025/);
  await s.say('what changed?',/2025/);
  if(cause==='expiry')s.advance(5000);else if(cause==='panel')s.chart.activeChart++;else if(cause==='preview')s.change();
  await s.say(cause==='mixed'?'restore position one then preview it':'read only the changes',/no levels added/i);
  await s.say('confirm level list',/no level list/i);
  s.chart.activeChart=1;await s.preview([]);
 });
}
test('full replay keeps an unresolved insertion pending',async t=>{
 const s=await session(t);
 await s.say('insert 2055',/where.*2055/i);
 await s.say('compare position two',/unchanged/);
 await s.say('replay the full list',/where.*2055/i);
 await s.say('confirm level list',/where.*2055/i);
 await s.say('before the second',/2040.05.*2055.*2010.3/);
 await s.say('confirm level list',/queued/i);
 await s.preview([2040.05,2055,2010.3,2070.1,2020]);
});
