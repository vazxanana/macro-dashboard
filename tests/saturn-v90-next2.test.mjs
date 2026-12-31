import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

const lines=['Gold is ranging.','Volume looks steady.','Support is 2034.57.','Candles overlap.','The feed is delayed.','Do not rely on this close.'];
const core=[lines[0],lines[2],lines[4],lines[5]];
async function session(t){
 const chart={ready:true,market:'xau',frame:'1h',layout:1,activeChart:1};
 let now=100000,hold,late,preview=null,text=lines.join(' ');
 const heard=[];
 const p=await talk35(false,{speechChart:()=>chart,zonePreview:()=>preview,ask:async()=>text,
  setup(w){w.Date=class extends Date{static now(){return now;}};},
  player:{quiet(){},aloud(line,done){
   heard.push(line);
   if(heard.length===hold)late=done;else done(true);
   return true;
  }}});
 t.after(()=>p.live.dispose());
 return {p,chart,heard,complete:()=>late(true),advance:n=>now+=n,change:()=>preview={},answer:s=>text=s,
  async say(q,n=0){
   heard.length=0;hold=n;
   await p.voice(q);
   if(n)assert.equal(heard.length,n);
   return heard.slice();
  }};
}
test('essentials first preserves decimals and warnings, offers ordered details locally',async t=>{
 const s=await session(t);
 assert.match((await s.say('Start with the essentials')).join(' '),/Essentials first/);
 assert.deepEqual(await s.say('Show gold'),core);
 assert.deepEqual(await s.say('A little more detail'),[lines[1]]);
 assert.deepEqual(await s.say('Go on'),[lines[3]]);
 assert.deepEqual(await s.say('Tell me the rest'),['That covers the full answer.']);
 assert.equal(s.p.asked.length,1);
});
test('interruption retires completed lines and ignores cancelled completion',async t=>{
 const s=await session(t);
 await s.say('Show gold',2);
 assert.deepEqual(await s.say('Wait, just the essentials'),core.slice(1));
 s.complete();
 assert.deepEqual(s.heard,core.slice(1));
 assert.deepEqual(await s.say('Tell me the rest'),[lines[1],lines[3]]);
 assert.equal(s.p.asked.length,1);
});
test('interrupted warning is recovered before optional detail',async t=>{
 const s=await session(t);
 await s.say('Lead with the highlights');
 await s.say('Show gold',3);
 assert.deepEqual(await s.say('Next detail'),[lines[4],lines[5],lines[1]]);
 s.complete();
 assert.deepEqual(await s.say('Next detail'),[lines[3]]);
});
for(const [reason,alter] of Object.entries({
 timeout:s=>s.advance(30000),clock:s=>s.advance(-1),panel:s=>s.chart.activeChart++,preview:s=>s.change()
}))test('rejects stale detail after '+reason,async t=>{
 const s=await session(t);
 await s.say('Start with the essentials');
 await s.say('Show gold');
 alter(s);
 assert.deepEqual(await s.say('Give me more detail'),['Ask for a fresh chart answer first.']);
 assert.equal(s.p.asked.length,1);
});
test('normal reply length cancels essentials mode, questions remain intact',async t=>{
 const s=await session(t);
 await s.say('Start with the essentials');
 s.answer('This is a preview. Review the drawing. Should I continue?');
 assert.deepEqual(await s.say('Show gold'),['This is a preview.','Review the drawing.','Should I continue?']);
 await s.say('Normal spoken replies');
 s.answer('Gold is ranging. Volume looks steady.');
 assert.deepEqual(await s.say('Show silver'),['Gold is ranging.','Volume looks steady.']);
});
test('host can deliver a brief answer before clearing busy',async t=>{
 let busy=false;
 const p=await talk35(false,{speechChart:()=>({market:'xau',frame:'1h'}),busy:()=>busy,ask:async()=>{
  busy=true;
  return 'Momentum is fading. Candles overlap. Risk remains high. Wait for two closes. The quote is stale.';
 }});
 t.after(()=>p.live.dispose());
 await p.voice('Start with the essentials');
 assert.equal(await p.voice('Show gold'),'Momentum is fading. Risk remains high. Wait for two closes. The quote is stale.');
 busy=false;
 assert.equal(await p.voice('More detail'),'Candles overlap.');
 assert.equal(p.asked.length,1);
});
test('new reply replaces the old details even on the same panel',async t=>{
 const s=await session(t);
 await s.say('Start with the essentials');
 await s.say('Show gold');
 s.answer('The range is narrowing. Volume is fading.');
 assert.deepEqual(await s.say('Check the trend'),['The range is narrowing.']);
 assert.deepEqual(await s.say('More detail'),['Volume is fading.']);
 assert.equal(s.p.asked.length,2);
});
test('late completion cannot retire an unfinished detail from the new playback',async t=>{
 const s=await session(t);
 await s.say('Start with the essentials');
 await s.say('Show gold');
 await s.say('Next detail',1);
 const first=s.heard.slice();
 assert.deepEqual(first,[lines[1]]);
 assert.deepEqual(await s.say('Just the essentials'),['Those were the essentials.']);
 s.complete();
 assert.deepEqual(await s.say('Next detail'),first);
});
test('a dependent warning keeps its subject',async t=>{
 const s=await session(t);
 await s.say('Start with the essentials');
 s.answer('The trend is flat. Volume is steady. The upper zone looks strong. It is unconfirmed.');
 assert.deepEqual(await s.say('Show gold'),['The trend is flat.','The upper zone looks strong.','It is unconfirmed.']);
 assert.deepEqual(await s.say('Next detail'),['Volume is steady.']);
});
