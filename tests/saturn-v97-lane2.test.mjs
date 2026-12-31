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
for(const [q,prices] of [
 ['replace levels two through three with two thousand and thirty and two thousand and forty',[2040.05,2030,2040,2020]],
 ['change prices first through second to 2030.1 and 2015.05',[2030.1,2015.05,2070.1,2020]],
 ['reverse levels one through three',[2070.1,2010.3,2040.05,2020]],
 ['shift levels two through four up by zero point zero five',[2040.05,2010.35,2070.15,2020.05]],
 ['shift levels one through two down by 0.01',[2040.04,2010.29,2070.1,2020]],
 ['move the first level after the third',[2010.3,2070.1,2040.05,2020]],
 ['move level three before level one',[2070.1,2040.05,2010.3,2020]],
 ['move the first to position three',[2010.3,2070.1,2040.05,2020]],
 ['move the last to the front',[2020,2040.05,2010.3,2070.1]],
 ['move the second to the end',[2040.05,2070.1,2020,2010.3]],
 ['copy the decimal from the first level to the second',[2040.05,2010.05,2070.1,2020]],
 ['copy the decimal digits from level one to levels two through four',[2040.05,2010.05,2070.05,2020.05]]
]){
 test(q,async t=>{
  const s=await session(t);
  const text=await s.say(q,/confirm level list/i);
  prices.forEach((v,i)=>assert.ok(text.includes('Level '+(i+1)+', '+v+'.'),text));
  await s.say('confirm level list',/queued/i);
  await s.preview(prices);
 });
}
test('repair a move against the original list as one undoable edit',async t=>{
 const s=await session(t);
 await s.say('move level one',/where/i);
 await s.say('confirm level list',/where/i);
 await s.say('after the second',/2010.3.*2040.05/);
 await s.say('no, after the last instead',/2010.3.*2070.1.*2020.*2040.05/);
 await s.say('undo that',/previous list restored/i);
 await s.say('confirm level list',/queued/i);
 await s.preview(original);
});
test('copy clarification survives rank review and interrupted playback',async t=>{
 const s=await session(t);
 await s.say('copy the decimal from the first',/which position/i);
 await s.say('which is lowest',/2010.3/);
 await s.say('to the second',/2010.05/,3);
 await s.say('no, to the last instead',/2010.3/,3);
 s.late[0](true);
 await s.say('confirm level list',/2040.05.*2010.3.*2070.1.*2020.05/);
 s.late[1](true);
 await s.say('confirm level list',/queued/i);
 await s.preview([2040.05,2010.3,2070.1,2020.05]);
});
for(const q of ['move the second before the second','move level for after level one','copy the decimal from the last to the second','copy the decimal from the first to levels one through three','replace levels one through three with 2050 and 2060','reverse levels three through two','move the second to the end?','no copy the decimal from level one to level two']){
 test('clarify without arming '+q,async t=>{
  const s=await session(t);
  await s.say(q,/unchanged/i);
  await s.say('confirm level list',/2040.05.*2010.3.*2070.1.*2020.*confirm level list/);
  await s.say('confirm level list',/queued/i);
  await s.preview(original);
 });
}
for(const cause of ['expiry','panel','preview','mixed','gap','duplicate','nonpositive']){
 test('reject '+cause+' without staging a partial list',async t=>{
  const s=await session(t);
  s.advance(25000);
  await s.say('move level one',/where/i);
  if(cause==='expiry')s.advance(5000);else if(cause==='panel')s.chart.activeChart++;else if(cause==='preview')s.change();
  await s.say(({mixed:'after the second then approve drawing',gap:'after [inaudible]',duplicate:'replace levels one through two with 2020 and 2030',nonpositive:'shift levels one through three down by 2050'})[cause]||'after the second',/no levels added/i);
  await s.say('confirm level list',/no level list/i);
  s.chart.activeChart=1;await s.preview([]);
 });
}
test('a price matching a different position requires an ordinal',async t=>{
 const s=await session(t,['2','3','4']);
 await s.say('move level two after the third',/clear positions.*unchanged/i);
 await s.say('move the second after the third',/Level 1, 2.*Level 2, 4.*Level 3, 3/);
 await s.say('confirm level list',/queued/i);
 await s.preview([2,4,3]);
});
for(const [kind,q] of [['move','move the first to the end'],['copy','copy the decimal from the first to the second'],['range edit','reverse levels one through three']]){
 test('undo that '+kind,async t=>{
  const s=await session(t);
  await s.say(q,/confirm level list/i);
  await s.say('undo that '+kind,/previous list restored/i);
  await s.say('confirm level list',/queued/i);
  await s.preview(original);
 });
}
test('cancel a destination question without losing the list',async t=>{
 const s=await session(t);
 await s.say('move the last level',/where/i);
 await s.say('cancel copy',/where/i);
 await s.say('cancel move',/pending edit cancelled/i);
 await s.say('confirm level list',/queued/i);
 await s.preview(original);
});
test('copying a fractional part cannot merge two prices',async t=>{
 const s=await session(t,['2040.05','2040.15','2010.3']);
 await s.say('copy the decimal from the first to the second',/no levels added/i);
 await s.preview([]);
});
