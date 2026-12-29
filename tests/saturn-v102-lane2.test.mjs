import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';
const answer='Support is 2034.57. The prior candle was bullish. Resistance is 2044.85.';
async function session(t,{device=false,initial=1}={}){
 const heard=[],steps=[];
 let pace=initial,hold=false,late,time=1000;
 const player={rate:()=>pace,quiet(){},pace(dir){
  const next=Math.round(pace*10+dir)/10;if(next<.9||next>1.1)return false;
  steps.push(dir);pace=next;return true;
 },aloud(text,done){
  if(device)return false;
  heard.push([text,pace]);
  if(hold){hold=false;late=done;}else done(true);return true;
 }};
 const p=await talk35(false,{player,setup(w){
  w.Date=class extends Date{static now(){return time;}};
  if(device){
   w.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
   w.speechSynthesis={getVoices:()=>[{lang:'en-GB',voiceURI:'chosen',localService:true}],
    cancel(){},speak(u){assert.equal(u.voice.voiceURI,'chosen');heard.push([u.text,u.rate]);u.onstart();u.onend();}};
  }
 }});
 t.after(()=>p.live.dispose());
 return {...p,heard,steps,pace:()=>pace,advance:()=>time+=30000,finish:(ok=true)=>late(ok),
  async say(q,freeze=false){
   heard.length=0;hold=freeze;await p.voice(q);assert.deepEqual(p.asked,[],q);
   if(freeze)assert.ok(late);return heard.map(x=>x[0]).join(' ');
  },
  read(text=answer){heard.length=0;p.live.reply(text);return heard.map(x=>x[1]);}
 };
}
for(const device of [false,true])test('independent local speeds on '+(device?'native fallback':'avatar'),async t=>{
 const p=await session(t,{device});await p.say('Read chart prices more slowly');await p.say('Speed up explanations');
 assert.deepEqual(p.read(),[.9,1.1,.9]);assert.equal(p.pace(),1);
});
test('two-step temporary change restores a brisk selector before the next sentence',async t=>{
 const p=await session(t,{initial:1.1});await p.say('Set price speed to relaxed');p.steps.length=0;
 assert.deepEqual(p.read('The price is 50. A second sentence.'),[.9,1.1]);
 assert.deepEqual(p.steps,[-1,-1,1,1]);assert.equal(p.pace(),1.1);
});
test('relative step, floor and ceiling are bounded',async t=>{
 const p=await session(t);await p.say('slow down prices');
 assert.match(await p.say('prices slower'),/relaxed limit/i);
 await p.say('prices faster');assert.deepEqual(p.read(),[1,1,1]);
 await p.say('prices faster');assert.match(await p.say('prices faster'),/brisk limit/i);
});
test('selective reset follows current default',async t=>{
 const p=await session(t);await p.say('set prices to relaxed');await p.say('set explanation pace to brisk');
 await p.say('reset price speed');assert.deepEqual(p.read(),[1,1.1,1]);
 await p.say('reset both speeds');assert.deepEqual(p.read(),[1,1,1]);
});
test('status distinguishes inherited speeds',async t=>{
 const p=await session(t);await p.say('set explanations to relaxed');
 assert.match(await p.say('what are my local speeds?'),/prices, default.*explanations, relaxed/i);
});
test('preview is a sample and only an explicit keep changes future rates',async t=>{
 const p=await session(t);assert.match(await p.say('try reading prices slower'),/sample price/i);
 assert.equal(p.heard[0][1],.9);assert.equal(p.pace(),1);
 await p.say('keep that pace');assert.deepEqual(p.read(),[.9,1,.9]);
});
test('cancel before playback ends invalidates late completion',async t=>{
 const p=await session(t);
 await p.say('preview brisk explanations',true);assert.equal(p.heard[0][1],1.1);assert.equal(p.pace(),1);
 await p.say('cancel the pace preview');p.finish();assert.match(await p.say('keep that speed'),/fresh pace sample/i);
 assert.deepEqual(p.read(),[1,1,1]);
});
test('expired sample cannot be kept',async t=>{
 const p=await session(t);await p.say('try relaxed prices');p.advance();
 assert.match(await p.say('use that pace'),/fresh pace sample/i);assert.deepEqual(p.read(),[1,1,1]);
});
test('failed sample is never accepted',async t=>{
 const p=await session(t);await p.say('preview slower prices',true);p.finish(false);
 assert.match(await p.say('keep that pace'),/fresh pace sample/i);assert.deepEqual(p.read(),[1,1,1]);
});
test('chart prices take priority over mixed explanations, other numbers do not',async t=>{
 const p=await session(t);await p.say('read prices slower');await p.say('explanations faster');
 assert.deepEqual(p.read('EMA 20 is rising. The price is 7.55 and rising. Three bars took 15 minutes.'),[1.1,.9,1.1]);
});
test('one pace applies across a split opening clause',async t=>{
 const p=await session(t);await p.say('read prices slower');
 const text='Gold held above support near the earlier level of 2034.57, but the rest of the hourly candle was still inside the previous range and the close was nearer the upper edge.';
 assert.deepEqual(p.read(text),[.9,.9]);assert.equal(p.pace(),1);
});
test('mixed rate and approval is not an action',async t=>{
 const p=await session(t);assert.match(await p.say('read prices slower then approve drawing'),/one local speed/i);
 assert.deepEqual(p.read(),[1,1,1]);
});
test('an intervening answer drops an unaccepted preview',async t=>{
 const p=await session(t);await p.say('preview brisk prices');p.read();
 assert.match(await p.say('keep that speed'),/fresh pace sample/i);assert.deepEqual(p.read(),[1,1,1]);
});
test('temporary paces end with the call',async t=>{
 const p=await session(t);await p.say('read prices slower');
 assert.deepEqual(p.read(),[.9,1,.9]);p.tap();await p.flush();await p.start();
 assert.deepEqual(p.read(),[1,1,1]);
});
test('local pace commands and samples stay local when studio is available',async t=>{
 const p=await session(t);p.live.offer({hear:true,say:true});
 const n=p.requests.length;
 await p.say('preview brisk explanations');assert.equal(p.heard[0][1],1.1);
 await p.say('keep that speed');assert.equal(p.requests.length,n+2);
 assert.ok(p.requests.slice(n).every(request=>request.audio));
});
test('a glossary answer can use the explanation override',async t=>{
 const p=await session(t);await p.say('slow down explanations');
 await p.say('Compare supply and demand');assert.ok(p.heard.length);
 assert.ok(p.heard.every(([,rate])=>rate===.9));assert.equal(p.pace(),1);
});

test('undo and redo speed reset preserve independent settings',async t=>{
 const p=await session(t);
 await p.say('prices slower');await p.say('speed up explanations');
 await p.say('reset both speeds');assert.deepEqual(p.read(),[1,1,1]);
 await p.say('undo the last pace reset');assert.deepEqual(p.read(),[.9,1.1,.9]);
 await p.say('undo local speed change');assert.deepEqual(p.read(),[.9,1,.9]);
 await p.say('redo speed');assert.deepEqual(p.read(),[.9,1.1,.9]);
 await p.say('redo pace reset');assert.deepEqual(p.read(),[1,1,1]);
});
test('a cancelled sample adds no undo step, a new change replaces redo',async t=>{
 const p=await session(t);
 await p.say('try reading prices slower');await p.say('cancel pace preview');
 assert.match(await p.say('undo speed'),/no local speed change/i);
 await p.say('try reading prices slower');await p.say('keep that pace');
 assert.deepEqual(p.read(),[.9,1,.9]);await p.say('undo speed');
 await p.say('explanations slower');assert.match(await p.say('redo speed'),/no local speed change/i);
 assert.deepEqual(p.read(),[1,.9,1]);
});
