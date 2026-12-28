import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function session(t){
 const chart={ready:true,market:'xau',frame:'1h',layout:1,activeChart:1,indicators:[]};
 const p=await talk35(false,{chartState:()=>chart,speechChart:()=>chart});
 t.after(()=>p.live.dispose());
 return {chart,async ask(q,re){
  const reply=await p.voice(q);
  assert.deepEqual(p.asked,[],q);
  assert.match(reply,re,q+' => '+reply);
 },async preview(steps){
  await p.voice('preview it');
  assert.deepEqual(p.asked,['preview chart setup: show gold 1h then '+steps]);
 }};
}
for(const [term,name] of [['relative strength in decks','RSI'],['average through range','ATR'],
 ['exponent shall moving average','EMA'],['sim pull moving average','SMA'],['waited moving average','WMA'],
 ['whole moving average','HMA'],['are ess eye','RSI'],['ee em ay','EMA'],['double you em eh','WMA']]){
 test(term+' needs the indicator name and separate preview',async t=>{
  const p=await session(t);
  await p.ask('Could you add '+term+' period fourteen?',new RegExp('period 14.*did you mean '+name.split('').join(' '),'i'));
  await p.ask('yes',/did you mean/i);
  await p.ask(name,/draft started.*14.*no changes/i);
  await p.preview('add '+name.toLowerCase()+' 14');
 });
}
for(const period of ['one four','1 4','won for','for','15 50','one oh five']){
 test('never infer a period from '+period,async t=>{
  const p=await session(t);
  await p.ask('Add average true rain '+period,/period was unclear.*A T R/i);
  await p.ask('ATR',/which period/i);
  await p.ask('digits one four',/draft started.*atr 14/i);
  await p.preview('add atr 14');
 });
}
test('exact name with split digits stays local',async t=>{
 const p=await session(t);
 await p.ask('Add RSI one four',/unclear.*R S I/i);
 await p.ask('RSI',/which period/i);
 await p.ask('fourteen',/draft started.*rsi 14/i);
});
test('four moving average candidates remain a choice',async t=>{
 const p=await session(t);
 await p.ask('Add em a twenty',/E M A or S M A or W M A or H M A/);
 await p.ask('SMA',/draft started.*sma 20/i);
 await p.preview('add sma 20');
});
test('explicit alternatives survive name repair and yes does not choose',async t=>{
 const p=await session(t);
 await p.ask('Add waited moving average fifteen or fifty',/15 or 50.*W M A/);
 await p.ask('WMA',/digits one five.*digits five zero/i);
 await p.ask('yes',/15.*50/);
 await p.ask('fifty',/draft started.*wma 50/i);
 await p.preview('add wma 50');
});
test('mixed setup retains the neighboring period',async t=>{
 const p=await session(t);
 await p.ask('Set up gold one hour with average true rain one four and whole moving average twenty',/unclear.*study 1.*A T R/i);
 await p.ask('ATR',/study 2.*20.*H M A/i);
 await p.ask('HMA',/which period.*A T R/i);
 await p.ask('14',/atr 14.*hma 20/i);
 await p.preview('add atr 14 then add hma 20');
});
test('explicit period correction replaces the readback',async t=>{
 const p=await session(t);
 await p.ask('Add average true rain with a period of twenty',/period 20/i);
 await p.ask('I meant ATR fourteen',/draft started.*atr 14/i);
 await p.preview('add atr 14');
});
for(const tail of ['fourteen and delete all drawings','14.5','fourteen fourteen','twenty then preview it']){
 test('reject '+tail,async t=>{
  const p=await session(t);
  await p.ask('Add average through range '+tail,/no draft started/i);
 });
}
test('a different timeframe invalidates the question',async t=>{
 const p=await session(t);
 await p.ask('Add average true rain twenty',/A T R/);
 p.chart.frame='4h';
 await p.ask('ATR',/changed|expired/i);
});
test('a known study with two stated periods asks for just the number',async t=>{
 const p=await session(t);
 await p.ask('Add RSI fifteen or fifty',/R S I.*15, digits one five.*50, digits five zero/i);
 await p.ask('fifty',/draft started.*rsi 50/i);
 await p.preview('add rsi 50');
});
test('a hundred connector stays inside one period',async t=>{
 const p=await session(t);
 await p.ask('Add waited moving average one hundred and fifty',/period 150.*W M A/i);
 await p.ask('WMA',/draft started.*wma 150/i);
 await p.preview('add wma 150');
});
test('auto-remember cannot remove confirmation for a vocabulary suggestion',async t=>{
 const p=await session(t);
 await p.ask('Add average true rain fourteen',/A T R/i);
 await p.ask('ATR and remember this pronunciation',/no draft started/i);
 await p.ask('Add average true rain fourteen',/did you mean A T R/i);
});
