import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function session(t){
 const chart={market:'xau',frame:'1h',activeChart:1,layout:1,ready:true};
 let now=100000,preview=null,freeze=false;
 const late=[],heard=[];
 const p=await talk35(false,{speechChart:()=>chart,zonePreview:()=>preview,setup:w=>{w.Date=class extends Date{static now(){return now;}};},
  player:{quiet(){},aloud(text,done){heard.push(text);if(freeze)late.push(done);else done(true);return true;}}});
 t.after(()=>p.live.dispose());
 return {...p,chart,expire:()=>now+=30000,change:()=>preview={},late,async say(q,pause=false){
  freeze=pause;heard.length=0;
  const before=late.length;
  await p.voice(q);
  if(pause)assert.equal(late.length,before+1,q);
  return heard.join(' ');
 }};
}
async function confirm(p,request){
 assert.deepEqual(p.asked,[]);
 await p.say('confirm chart switch');
 assert.deepEqual(p.asked,request?[request]:[]);
}
test('recover a missing market after a corrected timeframe',async t=>{
 const p=await session(t);
 await p.say('Show cold one hour');
 assert.match(await p.say('What did you hear?'),/one hour.*need the market/i);
 assert.match(await p.say('What do you still need?'),/^I still need the market\.$/i);
 assert.match(await p.say('Change the timeframe to four hours'),/four hours.*Which market/);
 assert.match(await p.say('The market is silver'),/Silver.*four hours.*confirm/);
 await confirm(p,'show xagusd 4h');
});
test('recap preserves a minute count through market correction',async t=>{
 const p=await session(t);
 await p.say('Show gold fifteen m');
 assert.match(await p.say('What did you catch?'),/Gold.*need the timeframe/);
 assert.match(await p.say('Change the symbol to silver'),/Silver.*Which timeframe/);
 assert.match(await p.say('What else do you need?'),/need the timeframe/);
 assert.match(await p.say('minutes'),/Silver.*fifteen minutes.*confirm/);
 await confirm(p,'show xagusd 15m');
});
test('both missing can be filled independently',async t=>{
 const p=await session(t);
 await p.say('Show sliver for hours');
 assert.match(await p.say('What is still missing?'),/market and timeframe/);
 assert.match(await p.say('Set the market to gold'),/Gold.*Which timeframe/);
 assert.match(await p.say('The interval should be weekly'),/Gold.*weekly.*confirm/);
 await confirm(p,'show xauusd 1w');
});
for(const q of ['what did you hear','what do you still need','read that back','confirm chart switch']){
 test('interrupting with '+q+' always requires completed playback',async t=>{
  const p=await session(t);
  await p.say('Show symbol X A G U S D one hour',true);
  assert.match(await p.say(q,true),/Silver.*one hour.*confirm/);
  p.late[0](true);
  assert.match(await p.say('confirm chart switch'),/Silver.*one hour.*confirm/);
  p.late[1](true);
  await confirm(p,'show xagusd 1h');
 });
}
test('two slot edits interrupt consecutive readbacks without reviving old audio',async t=>{
 const p=await session(t);
 await p.say('Show symbol X A U U S D daily',true);
 assert.match(await p.say('Wait, change the market to silver',true),/Silver.*daily.*confirm/);
 assert.match(await p.say('No, I meant four hours'),/Silver.*four hours.*confirm/);
 p.late.forEach(done=>done(true));
 await confirm(p,'show xagusd 4h');
});
test('a short answer can interrupt a missing-market prompt',async t=>{
 const p=await session(t);
 await p.say('Show cold daily',true);
 assert.match(await p.say('silver'),/Silver.*daily.*confirm/);
 await confirm(p,'show xagusd 1d');
});
test('ambiguous interval invalidates the old readback during interruption',async t=>{
 const p=await session(t);
 await p.say('Show symbol X A G U S D daily',true);
 assert.match(await p.say('Change the interval to five m'),/Monthly charts/);
 await p.say('confirm chart switch');
 await confirm(p);
});
test('uncertain market replacement retains only the verified interval',async t=>{
 const p=await session(t);
 await p.say('Show symbol X A G U S D daily',true);
 assert.match(await p.say('Change the market to cold'),/Which market/);
 assert.match(await p.say('What did you hear'),/daily.*need the market/);
 assert.match(await p.say('gold'),/Gold.*daily.*confirm/);
 await confirm(p,'show xauusd 1d');
});
for(const reason of ['expiry','panel','preview','cancel','mixed','partial','unclear']){
 test('reject '+reason+' during interrupted correction',async t=>{
  const p=await session(t);
  await p.say('Show symbol X A G U S D daily',true);
  if(reason==='expiry')p.expire();
  if(reason==='panel')p.chart.activeChart++;
  if(reason==='preview')p.change();
  await p.say(({cancel:'cancel chart switch',mixed:'change the market to gold then approve drawing',partial:'change the market to gold...',unclear:'change the interval to [inaudible]'})[reason]||'what did you hear');
  p.late[0](true);
  await confirm(p);
 });
}
test('a complete recap is shorter than the initial instructions and retains both fields',async t=>{
 const p=await session(t);
 const full=await p.say('Show symbol X A G U S D daily');
 const brief=await p.say('what do you still need');
 assert.match(brief,/Silver.*daily.*confirmation/);
 assert.ok(brief.split(' ').length<full.split(' ').length);
 await confirm(p,'show xagusd 1d');
});
test('recaps do not extend the deadline',async t=>{
 const p=await session(t);
 await p.say('Show cold one hour');
 await p.say('what did you hear');
 p.expire();
 await p.say('the market is silver');
 await confirm(p);
});
test('market then timeframe can be revised with conversational cues',async t=>{
 const p=await session(t);
 await p.say('Show symbol X A U U S D daily');
 assert.match(await p.say('I meant silver'),/Silver.*daily.*confirm/);
 assert.match(await p.say('No, I meant four hours'),/Silver.*four hours.*confirm/);
 await confirm(p,'show xagusd 4h');
});
test('a damaged interruption never replays the invalidated confirmation',async t=>{
 const p=await session(t);
 await p.say('Show symbol X A G U S D daily',true);
 assert.match(await p.say('change the market to [inaudible]'),/missed that correction/i);
 await confirm(p);
});
