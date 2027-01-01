import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import tasks from '../assets/pet-tasks.js';
const hear=voice.fix;

test('recognize a closed candle check without converting an open candle request',()=>{
 for(const q of ['Hey Saturn, could you check my thresh holds against the latest clothes?',
  'Which of my rules from my notes were met on the last close candle?',
  'Please compare the conditions in my library with the most recent completed bar.'])
  assert.equal(hear(q),'check thresholds against the latest close',q);
 assert.notEqual(hear('Check my conditions on the current candle'),'check thresholds against the latest close');
});
test('ask for joint matches rather than any single match',()=>{
 for(const [q,target] of [
  ['When did all of my conditions last line up on the same candle?','when did all conditions last match'],
  ['Show me the most recent candle where all the rules were met','when did all conditions last match'],
  ['When were all of these criteria first satisfied together?','when did all conditions first match'],
  ['When was the earliest time all my checks passed?','when did all conditions first match'],
  ['When did all my conditions last match over the past forty-five completed bars?','when did all conditions last match in the last 45 candles'],
  ['Which candle came closest to a full match?','show the closest miss'],
  ['Which conditions stopped matching since that full match?','what changed since that match'],
  ['Take me to the previous full match','previous match'],
  ['Go to the later match','next match'],
  ['How long was the longest streak where all my rules held?','show the longest matching run'],
  ['Show me the longest matching streak','show the longest matching run'],
  ['Check my rules over the past one hundred and twenty closed bars','check the last 120 candles'],
  ['Review the most recent twenty-five completed candles','check the last 25 candles']
 ])assert.equal(hear(q),target,q);
});
test('voice filters and adjacent candle navigation preserve one local chart sample',async()=>{
 const state={ready:true,market:'xau',frame:'1h',indicators:[],layout:1,activeChart:1};
 const bars=[10,12,14,20].map((close,i)=>({time:1700000000+i*3600,open:close,high:close+1,low:close-1,close}));
 let view,calls=0;
 const reader=tasks.sourceReader({chartStudies:()=>state,chartCandles:()=>({state,bars,seconds:3600}),allowed:()=>true,
  clock:()=>1700030000000,storage:()=>null,paint:v=>view=v,lookup:async()=>{calls++;return {references:
   ['price above 12','price below 10','RSI 14 above 50'].map((s,i)=>({file:'Note '+i,offset:0,excerpt:'Momentum example '+i+'. Gold H1 '+s+'.'}))}}});
 reader.handle('search my notes for momentum');await new Promise(resolve=>setImmediate(resolve));
 const ask=q=>{assert.equal(reader.handle(hear(q)),true,q);return view;};
 assert.match(ask('Which conditions passed on the last completed candle?').status,/1 met • 1 missed • 1 unknown/);
 assert.match(ask('Show me only the unmet conditions').rows[0].excerpt,/below 10/);
 assert.match(ask('Which rules are unverified?').rows[0].excerpt,/RSI/);
 assert.match(ask('Show me the passed checks').rows[0].excerpt,/above 12/);
 assert.match(ask('Take me to the prior closed bar').status,/close 12/);
 assert.match(ask('Go to the next completed candle').status,/close 14/);
 assert.equal(calls,1);
});
test('leave mixed, quoted, ambiguous and action-bearing language alone',()=>{
 for(const q of ['When did any of these conditions last match?', 'Show the next match and approve',
  'Review the last five or six closed bars','Check the last twenty candles and buy',
  'Check the last twenty bars\nnext match','Never show the previous match','"Next match"'])
  assert.equal(hear(q),q);
});
