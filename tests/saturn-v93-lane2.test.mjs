import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

const seed='Set up gold one hour with EMA twenty and mark level 2000 and RSI fourteen';
const change='Wait, keep the first one but change the last';
async function session(t){
 let now=100000;
 const chart={ready:true,market:'xau',frame:'1h',layout:1,activeChart:1,indicators:[]};
 const p=await talk35(false,{chartState:()=>chart,speechChart:()=>chart,setup(w){
  w.Date=class extends Date{static now(){return now;}};
 }});
 t.after(()=>p.live.dispose());
 async function say(q,re){
  const text=await p.voice(q);
  assert.deepEqual(p.asked,[],q);
  if(re)assert.match(text,re,q+' => '+text);
  return text;
 }
 return {p,chart,say,expire:()=>now+=30000,async hold(){
  assert.equal(await say(seed+' and'),'');
  p.scheduled.get(1300)();await p.flush();
  assert.match(p.spoken.join(' '),/what else/i);
 },async preview(period=14){
  await p.voice('preview it');
  assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then mark level 2000 then add rsi '+period]);
 }};
}
test('completed setup reuses separate period confirmation and skips levels',async t=>{
 const s=await session(t);
 await s.say(seed,/draft started/i);
 await s.say(change,/which new period.*RSI 14/i);
 await s.say('twenty one',/RSI 14 to 21/i);
 await s.say('yes',/confirm period change/i);
 await s.say('confirm period change',/updated rsi 21/i);
 await s.preview(21);
});
test('unfinished list keeps the first and lets the user restart the last period',async t=>{
 const s=await session(t);
 await s.hold();
 await s.say(change,/keeping EMA 20.*new period for RSI 14/i);
 await s.say('thirty',/RSI 14 to 30/i);
 await s.say('no, I meant twenty one',/RSI 14 to 21/i);
 for(const q of ['yes','preview it','finish the list','confirm list change?'])await s.say(q,/confirm list change/i);
 await s.say('confirm list change',/ema 20.*level 2000.*rsi 21/i);
 await s.say('finish the list',/draft started/i);
 await s.preview(21);
});
test('mid-sentence restart remains unfinished until the list is closed',async t=>{
 const s=await session(t);
 await s.say(seed+', wait, keep the first but change the last to thirty',/RSI 14 to 30/i);
 await s.say('confirm list change',/rsi 30/i);
 await s.say('go back',/rsi 14/i);
 await s.say('redo my last answer',/rsi 30/i);
 await s.say('finish the list',/draft started/i);
 await s.preview(30);
});
test('a change can span the normal continuation window',async t=>{
 const s=await session(t);
 assert.equal(await s.say(seed+' and'),'');
 await s.say(change+' to twenty five',/RSI 14 to 25/i);
 await s.say('cancel list change',/cancelled/i);
 await s.say('finish the list',/draft started/i);
 await s.preview();
});
test('pending SMA stays open after revising the last indicator',async t=>{
 const s=await session(t);
 await s.say('Set up gold one hour with EMA twenty and SMA and RSI fourteen',/which period/i);
 await s.say(change+' to twenty five',/RSI 14 to 25/i);
 await s.say('confirm list change',/which period.*S M A/i);
 await s.say('fifty',/draft started/i);
 await s.p.voice('preview it');
 assert.deepEqual(s.p.asked,['preview chart setup: show gold 1h then add ema 20 then add sma 50 then add rsi 25']);
});
for(const q of [change+' to twenty then delete everything','keep the first but change the first to ten','keep the last but change the fourth to ten']){
 test('reject '+q,async t=>{
  const s=await session(t);
  await s.hold();await s.say(q,/unchanged/i);
  await s.say('confirm list change',/no list change/i);
  await s.say('finish the list',/draft started/i);
  await s.preview();
 });
}
for(const cause of ['expiry','panel']){
 test('invalidate '+cause,async t=>{
  const s=await session(t);
  await s.hold();await s.say(change+' to twenty',/confirm list change/i);
  if(cause==='expiry')s.expire();else s.chart.activeChart++;
  await s.say('confirm list change',/expired/i);
 });
}
test('restart the last indicator by name and correct only its new number',async t=>{
 const s=await session(t);
 await s.hold();
 await s.say('Wait, keep the first one but replace the last with SMA fifty',/RSI 14 to SMA 50/i);
 await s.say('No, I meant thirty',/RSI 14 to SMA 30/i);
 await s.say('confirm list change',/ema 20.*level 2000.*sma 30/i);
 await s.say('finish the list',/draft started/i);
 await s.p.voice('preview it');
 assert.deepEqual(s.p.asked,['preview chart setup: show gold 1h then add ema 20 then mark level 2000 then add sma 30']);
});
test('pause inside the correction keeps both references',async t=>{
 const s=await session(t);
 await s.hold();
 assert.equal(await s.say('wait, keep the first one but'),'');
 assert.ok(s.p.scheduled.has(1800));
 await s.say('change the last to thirty',/Keeping EMA 20.*RSI 14 to 30/);
 await s.say('confirm list change',/rsi 30/i);
 await s.say('finish the list',/draft started/i);
 await s.preview(30);
});
test('late callbacks cannot authorize an interrupted list change',async t=>{
 let freeze=false,late;
 const p=await talk35(false,{speechChart:()=>({ready:true,market:'xau',frame:'1h'}),player:{
  quiet(){},aloud(text,done){if(freeze&&/confirm list change/i.test(text))late=done;else done(true);return true;}
 }});
 t.after(()=>p.live.dispose());
 await p.voice(seed+' and');
 p.scheduled.get(1300)();await p.flush();
 freeze=true;await p.voice(change+' to twenty five');
 assert.equal(typeof late,'function');
 freeze=false;await p.voice('confirm list change');late(true);
 await p.voice('confirm list change');await p.voice('finish the list');
 assert.deepEqual(p.asked,[]);
 await p.voice('preview it');
 assert.deepEqual(p.asked,['preview chart setup: show gold 1h then add ema 20 then mark level 2000 then add rsi 14']);
});
