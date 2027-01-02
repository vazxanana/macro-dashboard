import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {talk35} from './helpers/talk.mjs';

const source=file=>readFileSync(new URL('../assets/'+file+'.js',import.meta.url),'utf8');
const window={};
vm.runInNewContext(source('companion-library'),{window});
const src=source('global-companion');
const body=src.slice(src.indexOf(' const routineQuestions=new WeakMap()'),src.indexOf(' async function buildDocumentRoutine(file)'));
function draft(age=0,active=true,value=''){
 const received=[];
 const question={term:'strong momentum',active:()=>active,notice:{},field:{value},at:Date.now()-age,
  applyAnswer(condition){received.push(condition);return {routineNotice:'I used '+condition+'. Ready to review.'};}};
 const answer=new Function('window','question',body+
  "const log={lastElementChild:{}},input={value:''};routineQuestions.set(log.lastElementChild,question);return answerRoutineQuestion;")(window,question);
 return {answer,received,expectsAverage:()=>!!question.repair?.period};
}

const cross='I mean the M820 crosses above EMA50.';
const close='Price closes above the 200 DMA.';
for(const [initial,answers,expected] of [
 [cross,['EMA 20 crosses above EMA 50.'],'ema 20 crosses above ema 50'],
 [cross,['EMA20'],'ema 20 crosses above ema 50'],
 [cross,['the exponential one','twenty'],'ema 20 crosses above ema 50'],
 [cross,['20','S M A'],'sma 20 crosses above ema 50'],
 ['I mean the MH20 crosses below EMA50.', ['I meant the 20 period exponential moving average.'],'ema 20 crosses below ema 50'],
 ['I mean the MMA 20 crosses above EMA 50.', ['SMA50'],'sma 50 crosses above ema 50'],
 [close,['EMA'],'close above ema 200'],
 [close,['the simple one'],'close above sma 200'],
 ['Price closes below the moving average',['the two hundred period simple moving average'],'close below sma 200'],
 [close,['It means RSI fourteen below thirty'],'rsi 14 below 30']
])test('clarify only missing information: '+initial+' / '+answers.join(' / '),async()=>{
 const d=draft();
 const p=await talk35(false,{routinePreview:()=>d,routineTurn:q=>d.answer(q)});
 try{
  const prompt=await p.voice(initial);
  assert.match(prompt,/moving average/i);
  for(const answer of answers){
   assert.deepEqual(d.received,[]);
   await p.voice(answer);
  }
  assert.deepEqual(d.received,[expected]);
 }finally{p.live.dispose();}
});
test('a missing comparison cannot be filled by giving just the period',()=>{
 const d=draft();
 assert.match(d.answer("I'm EMEEM820C as above EMA50.").routineNotice,/full condition/);
 d.answer('EMA twenty');
 assert.deepEqual(d.received,[]);
});
test('do not infer chart action, direction or approval from a partial answer',()=>{
 for(const q of ['EMA 1','SMA 301','EMA twenty and buy','yes','not EMA 20','EMA twenty?','EMA twenty; mark supply','EMA -20','M820','EMA twenty above']){
  const d=draft();
  d.answer(cross);d.answer(q);
  assert.deepEqual(d.received,[],q);
 }
});
test('topic changes discard the pending comparison',()=>{
 const d=draft();
 d.answer(cross);
 assert.equal(d.answer('What about gold?'),null);
 assert.equal(d.answer('EMA twenty'),null);
 assert.deepEqual(d.received,[]);
});
