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
for(const [q,prices] of [
 ['insert 2050 before the second level',[2040,2050,2010,2070]],
 ['put two thousand and thirty after level two',[2040,2010,2030,2070]],
 ['add a level at 2,050.25 between levels one and two',[2040,2050.25,2010,2070]],
 ['prepend 2050',[2050,2040,2010,2070]],
 ['append 2050',[2040,2010,2070,2050]],
 ['put 2050 at the beginning',[2050,2040,2010,2070]],
 ['insert 2050 at the end',[2040,2010,2070,2050]],
 ['swap the first and last',[2070,2010,2040]],
 ['switch levels one and two',[2010,2040,2070]],
 ['exchange the second price with the last one',[2040,2070,2010]]
]){
 test(q,async t=>{
  const s=await session(t);
  const text=await s.say(q,/confirm level list/i);
  prices.forEach((v,i)=>assert.ok(text.includes('Level '+(i+1)+', '+v),text));
  await s.say('confirm level list',/queued/i);
  await s.preview(...prices);
 });
}
test('price first, then resolve location after inspecting the list',async t=>{
 const s=await session(t);
 await s.say('insert 2055',/where.*2055/i);
 await s.say('which is lowest',/Level 2.*lowest/);
 await s.say('confirm level list',/where.*2055/i);
 await s.say('after the first one',/2040.*2055.*2010.*2070/);
 await s.say('confirm level list',/queued 4/i);
 await s.preview(2040,2055,2010,2070);
});
test('position first, then resolve duplicate price without changing the anchor',async t=>{
 const s=await session(t);
 await s.say('insert before the last one',/what new price/i);
 await s.say('2010',/distinct price/i);
 await s.say('digits 20 55 point zero five',/2040.*2010.*2055\.05.*2070/);
 await s.say('confirm level list',/queued 4/i);
 await s.preview(2040,2010,2055.05,2070);
});
test('nonadjacent or unclear anchors request a clear position',async t=>{
 const s=await session(t);
 await s.say('insert 2060 between the first and third',/where.*2060/i);
 await s.say('before level for',/where.*2060/i);
 await s.say('after the second',/2010.*2060.*2070/);
 await s.say('confirm level list',/queued/i);
 await s.preview(2040,2010,2060,2070);
});
test('swap can pause and recover an invalid second position',async t=>{
 const s=await session(t);
 await s.say('swap the second one',/swap level 2 with which/i);
 await s.say('with level two',/which other position/i);
 await s.say('yes',/which other position/i);
 await s.say('the first',/2010.*2040.*2070/);
 await s.say('confirm level list',/queued/i);
 await s.preview(2010,2040,2070);
});
test('correct insertion location and price as one undoable change',async t=>{
 const s=await session(t);
 await s.say('insert 2060 before the first',/2060.*2040/);
 await s.say('no, after the second instead',/2040.*2010.*2060.*2070/);
 await s.say('I meant 2065',/2040.*2010.*2065.*2070/);
 await s.say('undo that insertion',/previous list restored/i);
 await s.say('redo that',/2010.*2065.*2070/);
 await s.say('confirm level list',/queued/i);
 await s.preview(2040,2010,2065,2070);
});
test('a revised swap uses original positions, including during interruption',async t=>{
 const s=await session(t);
 await s.say('swap one and two',/2010.*2040/,3);
 await s.say('no, swap one and three instead',/2070.*2010/,3);
 s.late[0](true);
 await s.say('confirm level list',/2070.*2010.*2040.*confirm level list/);
 s.late[1](true);
 await s.say('swap them back',/2040.*2010.*2070/);
 await s.say('confirm level list',/queued/i);
 await s.preview(2040,2010,2070);
});
test('cancel an unfinished insertion without losing an earlier swap',async t=>{
 const s=await session(t);
 await s.say('swap one and two',/2010.*2040/);
 await s.say('insert 2060',/where/i);
 await s.say('cancel insertion',/pending edit cancelled/i);
 await s.say('confirm level list',/queued/i);
 await s.preview(2010,2040,2070);
});
for(const cause of ['expiry','panel','preview','mixed','gap']){
 test('reject '+cause+' during clarification',async t=>{
  const s=await session(t);
  s.advance(25000);
  await s.say('insert 2060',/where/i);
  if(cause==='expiry')s.advance(5000);else if(cause==='panel')s.chart.activeChart++;else if(cause==='preview')s.change();
  await s.say(({mixed:'before the second then approve drawing',gap:'after [inaudible]'})[cause]||'after the first',/no levels added/i);
  await s.say('confirm level list',/no level list/i);
  s.chart.activeChart=1;await s.preview();
 });
}
test('seven-step setup capacity includes existing indicators',async t=>{
 const s=await session(t,'10, 20, 30, 40, 50 and 60');
 await s.say('append 70',/no levels added/i);
 await s.preview();
});
test('a short swap repair retains the first position',async t=>{
 const s=await session(t);
 await s.say('swap the first and second',/2010.*2040/);
 await s.say('no, I meant the last one',/2070.*2010.*2040/);
 await s.say('confirm level list',/queued/i);
 await s.preview(2070,2010,2040);
});
test('a mismatched undo never reverts a different action',async t=>{
 const s=await session(t);
 await s.say('insert 2060 before the first',/2060.*2040/);
 await s.say('swap them back',/does not match/i);
 await s.say('confirm level list',/2060.*2040.*2010.*2070/);
 await s.say('confirm level list',/queued/i);
 await s.preview(2060,2040,2010,2070);
});
test('one ambiguous digit cannot replace an inserted full price',async t=>{
 const s=await session(t);
 await s.say('append 2060',/2070.*2060/);
 await s.say('no, I meant five',/complete.*price/i);
 await s.say('2065',/2070.*2065/);
 await s.say('confirm level list',/queued/i);
 await s.preview(2040,2010,2070,2065);
});
