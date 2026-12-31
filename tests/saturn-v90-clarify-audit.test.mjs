import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function session(t){
 let now=100000,preview=null;
 const chart={ready:true,market:'xau',frame:'1h',layout:1,activeChart:1};
 const p=await talk35(false,{speechChart:()=>chart,zonePreview:()=>preview,setup(w){
  w.Date=class extends Date{static now(){return now;}};
 }});
 t.after(()=>p.live.dispose());
 return {advance:n=>{now+=n;},change:()=>{preview={};},async ask(q,re){
  const text=await p.voice(q);
  assert.deepEqual(p.asked,[],q);
  assert.match(text,re,q+' => '+text);
 }};
}
const prompt='Compare our sigh verses a tier';
const first=/first indicator.*relative strength/i;
const second=/second indicator.*average true range/i;
test('polite spoken repairs still require each distinct name',async t=>{
 const s=await session(t);
 await s.ask(prompt,first);
 await s.ask('No, I meant RSI',second);
 await s.ask('Sorry, I mean ATR, please',/relative strength.*average true range/i);
});
test('uncertain repeats never pick a name or extend the original deadline',async t=>{
 const s=await session(t);
 await s.ask(prompt,first);
 s.advance(16000);
 for(const q of ['our sigh','R S I, R S I','maybe RSI'])await s.ask(q,first);
 s.advance(4000);
 await s.ask('RSI',/repeat the full indicator question/i);
});
test('misheard option numbers require clarification on the original preview',async t=>{
 const s=await session(t);
 await s.ask('Compare moving average verses moving average',/first indicator/i);
 await s.ask('option won',/first indicator/i);
 await s.ask('option two',/second indicator/i);
 s.change();
 await s.ask('choice tree',/repeat the full indicator question/i);
});
for(const q of ['Compare our sigh and a tier then approve drawing','Tell me the difference between RSI and remove EMA']){
 test('isolate mixed request '+q,async t=>{
  const s=await session(t);
  await s.ask(q,/no chart change/i);
 });
}
test('polite phrasing cannot smuggle an instruction into a clarification',async t=>{
 const s=await session(t);
 await s.ask(prompt,first);
 await s.ask('Actually I meant RSI then approve drawing please',/no chart change/i);
});
