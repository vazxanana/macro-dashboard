import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

const seed='Set up gold one hour with EMA twenty and mark level 2000 and RSI fourteen';
const change='Wait, keep the first one but change the last to thirty';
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
 return {p,chart,say,late,expire:()=>now+=30000,change:()=>preview={},async hold(){
  await say(seed+' and');
  p.scheduled.get(1300)();await p.flush();
  assert.match(heard.join(' '),/what else/i);
 },async preview(period=14){
  await p.voice('preview it');
  assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then mark level 2000 then add rsi '+period]);
 }};
}
test('interrupt the opening with one numbered step, then review the entire draft',async t=>{
 const s=await session(t);
 await s.say(seed,/draft started/i,1);
 await s.say('Wait, read back step two',/^Step 2, level 2000\.$/i);
 s.late[0](true);
 await s.say('Which steps are included?',/Step 1, EMA 20.*Step 2, level 2000.*Step 3, RSI 14/i);
 await s.say('Which steps lack parameters?',/no missing parameters/i);
 await s.preview();
});
test('interrupt a multi-line review without resuming the discarded tail',async t=>{
 const s=await session(t);
 await s.say(seed);
 await s.say('List the setup steps',/Step 2/i,2);
 await s.say('Read just step three',/^Step 3, RSI 14\.$/i);
 s.late[0](true);
 await s.say('read the last step',/^Step 3, RSI 14\.$/i);
 await s.preview();
});
for(const q of ['read step eight','repeat step 0','read step won','read step for']){
 test('no guess for '+q,async t=>{
  const s=await session(t);await s.say(seed);
  await s.say(q,/step number from one to 3/i);
  await s.preview();
 });
}
test('pending periods retain their original positions after interruption',async t=>{
 const s=await session(t);
 await s.say('Set up gold one hour with EMA twenty and SMA and RSI',/which periods/i,1);
 const reply=await s.say('Which steps are missing periods?',/Step 2.*SMA.*Step 3.*RSI/i);
 assert.doesNotMatch(reply,/EMA/i);
 await s.say('What is step number one?',/EMA 20/);
 await s.say('resume the question',/period for S M A/i);
 await s.say('fifty',/R S I/i);
 await s.say('read step 2',/SMA 50/);
 await s.say('fourteen',/draft started/i);
 await s.p.voice('preview it');
 assert.deepEqual(s.p.asked,['preview chart setup: show gold 1h then add ema 20 then add sma 50 then add rsi 14']);
});
for(const resume of ['resume the question','confirm list change']){
 test('interrupted list revision needs a fresh readback via '+resume,async t=>{
  const s=await session(t);
  await s.hold();await s.say(change,/RSI 14 to 30/i,2);
  await s.say('read step three',/^Step 3, RSI 14\.$/i);
  s.late[0](true);
  await s.say(resume,/RSI 14 to 30.*confirm list change/i);
  await s.say('confirm list change',/rsi 30/i);
  await s.say('finish the list',/draft started/i);
  await s.preview(30);
 });
}
test('interrupting a proposed period reads the original and never approves it',async t=>{
 const s=await session(t);
 await s.say(seed);
 await s.say('change RSI period to thirty',/14 to 30/i,2);
 await s.say('repeat the third step',/Step 3, RSI 14/i);
 s.late[0](true);
 await s.say('confirm period change',/14 to 30.*confirm period change/i);
 await s.say('confirm period change',/updated rsi 30/i);
 await s.preview(30);
});
for(const reason of ['expiry','panel','preview']){
 test('a '+reason+' change invalidates the pending proposal',async t=>{
  const s=await session(t);
  await s.hold();await s.say(change,/confirm list change/i);
  if(reason==='expiry')s.expire();else if(reason==='panel')s.chart.activeChart++;else s.change();
  await s.say('read step three',/changed or expired/i);
  await s.say('confirm list change',/no list change/i);
 });
}
test('a missing level price is distinct from a missing study period',async t=>{
 const s=await session(t);
 await s.say('Set up gold one hour with EMA twenty and mark level and RSI fourteen',/price.*step 2/i,1);
 await s.say('Which steps still need parameters?',/^Step 2, level needs a price\.$/i);
 await s.say('read back step three',/RSI 14/);
 await s.say('go back to the question',/price.*step 2/i);
 await s.say('2000',/draft started/i);
 await s.preview();
});
test('a mixed request cannot preview the draft',async t=>{
 const s=await session(t);
 await s.say(seed);
 await s.say('read step two and preview it',/just one setup step/i);
 await s.preview();
});
test('reviewing a held list leaves the list open for clarification',async t=>{
 const s=await session(t);
 await s.hold();
 await s.say('read the first step',/Step 1, EMA 20/i);
 await s.say('resume the question',/what else/i);
 await s.say('finish the list',/draft started/i);
 await s.preview();
});
test('a clarification can survive multiple short reviews',async t=>{
 const s=await session(t);
 await s.say('Set up gold one hour with EMA twenty and mark level and RSI fourteen',/price.*step 2/i);
 await s.say('What steps are included?',/EMA 20.*level needs a price.*RSI 14/i);
 await s.say('Just step two',/^Step 2, level needs a price\.$/i);
 await s.say('Can you read me step three?',/^Step 3, RSI 14\.$/i);
 await s.say('2000',/draft started/i);
 await s.preview();
});
