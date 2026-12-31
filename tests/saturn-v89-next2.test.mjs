import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function session(t){
 const chart={ready:true,market:'xau',frame:'1h',layout:1,activeChart:1};
 let now=100000;
 const p=await talk35(false,{speechChart:()=>chart,setup(w){
  w.Date=class extends Date{static now(){return now;}};
 }});
 t.after(()=>p.live.dispose());
 return {chart,advance:n=>{now+=n;},async ask(q,re){
  const n=p.requests.length;
  const text=await p.voice(q);
  assert.equal(p.requests.length,n+1,q);
  assert.deepEqual(p.asked,[],q);
  assert.match(text,re,q+' => '+text);
  return text;
 }};
}
const question='Compare our sigh verses a tier';
const first=/first indicator.*relative strength/i;
const second=/second indicator.*average true range/i;
const answer=/relative strength.*average true range/i;
for(const q of ['Can you compare are ess eye, um, verses a tea are','Compare are ess eye an a tea are',
 'Compare are ess eye n a tea are','How does RSI differ from ATR','How does RSI compare with ATR',
 'What is the difference between RSI and ATR','RSI vs. ATR']){
 test('closed comparison grammar for '+q,async t=>{
  const s=await session(t);
  await s.ask(q,answer);
  const reply=await s.ask('The first one',/compares gains/i);
  assert.doesNotMatch(reply,/true range/i);
 });
}
test('both uncertain terms need explicit answers and keep their order',async t=>{
 const s=await session(t);
 await s.ask(question,first);
 for(const q of ['yes','both','repeat the choices'])await s.ask(q,first);
 await s.ask('RSI',second);
 await s.ask('I meant average true range',answer);
 await s.ask('Which one measures volatility?',/A T R/i);
});
test('second side can be clarified before the first',async t=>{
 const s=await session(t);
 await s.ask('How does ee may compare with essay may',/first indicator.*exponential/i);
 await s.ask('For the second one I meant SMA',/first indicator.*exponential/i);
 await s.ask('EMA',/exponential moving average.*simple moving average/i);
});
test('an explicit two-sided reply resolves both names together',async t=>{
 const s=await session(t);
 await s.ask(question,first);
 await s.ask('The first is RSI and the second is ATR',answer);
});
test('a numbered option belongs only to the current term',async t=>{
 const s=await session(t);
 await s.ask('Compare moving average verses moving average',/first indicator.*exponential.*simple.*weighted/i);
 await s.ask('option two',/second indicator.*exponential/i);
 await s.ask('option three',/simple moving average.*weighted moving average/i);
});
test('a repeated abbreviation needs explicit clarification',async t=>{
 const s=await session(t);
 await s.ask('Compare RSI RSI verses ATR',first);
 await s.ask('relative strength index',answer);
});
for(const [q,a,b,expected] of [
 ['Compare sup ply verses de mand','supply','demand',/selling.*buying previously/i],
 ['Compare higher lo verses lower hi','higher low','lower high',/trough above.*peak below/i]
]){
 test('both drawing terms remain separate for '+q,async t=>{
  const s=await session(t);
  await s.ask(q,/first term/i);await s.ask(a,/second term/i);await s.ask(b,expected);
 });
}
test('chart terminology can contain the word change',async t=>{
 const s=await session(t);
 await s.ask('Compare price change and volume',/difference between two prices.*activity/i);
});
test('a complete new drawing question supersedes pending indicator clarification',async t=>{
 const s=await session(t);
 await s.ask(question,first);
 await s.ask('Compare supply and demand',/supply.*demand/i);
 await s.ask('The second one',/demand/i);
});
for(const q of ['Compare RSI verses remove EMA','Compare RSI and ATR and add EMA',
 'our sigh verses a tier and delete all drawings','How does RSI compare to ATR then switch charts',
 'Compare supply verses demand and clear the chart']){
 test('mixed instructions stay local for '+q,async t=>{
  const s=await session(t);
  await s.ask(q,/no chart change/i);
 });
}
for(const q of ['confirm chart switch','delete all drawings','I meant RSI then add ATR','the first is ATR and the second is RSI','option four']){
 test('no command or unsupported choice while waiting for a name: '+q,async t=>{
  const s=await session(t);
  await s.ask(question,first);
  await s.ask(q,/no chart change/i);
 });
}
for(const mode of ['frame','expiry']){
 test(mode+' prevents carrying a choice into a new context',async t=>{
  const s=await session(t);await s.ask(question,first);
  s.advance(15000);await s.ask('RSI',second);
  if(mode==='frame')s.chart.frame='4h';else s.advance(5000);
  await s.ask('ATR',/repeat the full indicator question/i);
 });
}
test('neither cancels without choosing the closest sounding study',async t=>{
 const s=await session(t);
 await s.ask(question,first);await s.ask('neither',/dropped/i);
});
test('typographic apostrophes in a comparison retain both pronunciation checks',async t=>{
 const s=await session(t);
 await s.ask('What\u2019s the difference between our sigh and a tier?',first);
 await s.ask('RSI',second);await s.ask('ATR',answer);
});
test('a comparison clarification still allows ending the call',async t=>{
 const s=await session(t);await s.ask(question,first);
 await s.ask('end the call',/talk soon/i);
});
