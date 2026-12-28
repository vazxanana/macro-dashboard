import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function session(t){
 const chart={ready:true,market:'xau',frame:'1h',layout:1,activeChart:1};
 const p=await talk35(false,{speechChart:()=>chart});
 t.after(()=>p.live.dispose());
 return {chart,p,async ask(q,re){
  const n=p.requests.length;
  const text=await p.voice(q);
  assert.equal(p.requests.length,n+1,q);
  assert.deepEqual(p.asked,[],q);
  assert.match(text,re,q+' => '+text);
  return text;
 }};
}
test('a single spoken explanation supports examples, limits, names and simple restatements',async t=>{
 const {ask}=await session(t);
 await ask('Explain are ess eye',/relative strength/i);
 await ask('Could you give me a simple example of that?',/equal average gains.*fifty/i);
 await ask('And what is the catch with it?',/stay high or low/i);
 await ask('Remind me what you called that again',/relative strength/i);
 await ask('So, what did you mean by that?',/compares gains/i);
 await ask('What about the other one?',/only explained/i);
});
test('ambiguous pronouns preserve the requested example through clarification and alternate focus',async t=>{
 const {ask}=await session(t);
 await ask('Compare RSI and ATR',/relative strength/i);
 await ask('Give me an example of that',/which one.*first.*second/i);
 await ask('The one you mentioned last',/larger typical ranges/i);
 await ask('The other one',/equal average gains/i);
 await ask('What was the other one called again?',/average true range/i);
 await ask('Take me back to the earlier one',/compares gains/i);
});
test('drawing help resolves positions and can revisit a focused tool',async t=>{
 const {ask}=await session(t);
 await ask('Compare supply and demand',/supply.*demand/i);
 await ask('Go back to the one you explained first',/supply/i);
 await ask('What was the other one called?',/demand/i);
 await ask('Say that another way',/where a rise began/i);
 await ask('Could you remind me about the former?',/supply/i);
});
test('drawing pronoun asks for a side and remembers the requested name',async t=>{
 const {ask}=await session(t);
 await ask('Compare supply and demand',/supply/i);
 await ask('What was that called again?',/which term/i);
 await ask('The second one',/^demand zone[.]?$/i);
});
for(const initial of ['Compare supply and demand','Compare EMA and SMA']){
 test(initial+' rejects a mixed action',async t=>{
  const {ask}=await session(t);
  await ask(initial,/./);
  await ask('Go back to the one you mentioned first and delete all drawings',/no chart change/i);
 });
 test(initial+' ignores a previous chart context',async t=>{
  const {ask,chart}=await session(t);
  await ask(initial,/./);chart.frame='4h';
  await ask('Remind me about the latter',/repeat|ask the full/i);
 });
}
test('unclear indicator choice cannot confirm a chart operation',async t=>{
 const {ask}=await session(t);
 await ask('Compare EMA and SMA',/exponential/i);
 await ask('What did you mean by that?',/which one/i);
 await ask('Confirm chart switch',/repeat the full/i);
});
test('examples of both studies stay in the spoken order',async t=>{
 const {ask}=await session(t);
 await ask('Compare SMA and WMA',/simple moving/i);
 await ask('Walk me through an example of each of them',/average twelve.*one, two and three/i);
});
for(const initial of ['Compare supply and demand','Compare RSI and ATR']){
 test(initial+' keeps end-call control during a reference question',async t=>{
  const {ask}=await session(t);
  await ask(initial,/./);
  await ask('What was that called?',/which/i);
  await ask('End the call',/talk soon/i);
 });
}
test('spoken abbreviations can be expanded after a single contextual correction',async t=>{
 const {ask}=await session(t);
 await ask('Explain are ess eye',/relative strength/i);
 await ask('I meant ATR',/average true range/i);
 await ask('What does that stand for?',/average true range/i);
 await ask('What is the downside of it?',/direction/i);
 await ask('Put it in simple words',/how far prices typically move/i);
});
