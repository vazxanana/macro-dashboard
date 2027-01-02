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
 return {answer,received};
}
for(const [reply,expected] of [
 ['It means R S I fourteen above sixty','rsi 14 above 60'],
 ['By strong momentum I mean close above E M A twenty','close above ema 20'],
 ['Strong momentum means RSI 14 greater than fifty-five','rsi 14 above 55'],
 ['Close above SMA two hundred','close above sma 200'],
 ['it means a bullish sweep','bullish sweep'],
 ['RSI fourteen above fifty and close below EMA twenty','rsi 14 above 50 and close below ema 20']
])test('spoken definition '+reply,async()=>{
 const d=draft();
 const p=await talk35(false,{routineTurn:q=>q==='Open my routine for London'?{routineNotice:'What does strong momentum mean?'}:d.answer(q)});
 try{
  await p.voice('Open my routine for London');
  const response=await p.voice(reply);
  assert.deepEqual(d.received,[expected]);
  assert.match(response,/review/i);
 }finally{p.live.dispose();}
});
test('split reply leaves the same question open',()=>{
 const d=draft();
 assert.match(d.answer('It means').routineNotice,/go ahead/i);
 d.answer('close above EMA twenty');
 assert.deepEqual(d.received,['close above ema 20']);
});
test('typed work, changed contexts and expired questions reject voice writes',()=>{
 for(const d of [draft(0,true,'my edit'),draft(0,false),draft(46000),draft(-5000)]){
  d.answer('It means close above EMA 20');
  assert.deepEqual(d.received,[]);
 }
});
test('a topic change retires the question',()=>{
 const d=draft();
 assert.equal(d.answer('Why is gold moving?'),null);
 assert.equal(d.answer('It means close above EMA 20'),null);
});
test('mixed commands and malformed conditions cannot become a definition',()=>{
 const d=draft();
 for(const q of ['It means buy 1 lot','It means close above 1; mark supply','It means RSI above 110','It means close above 1 and draw supply']){
  assert.match(d.answer(q).routineNotice,/just a condition/);
 }
 assert.deepEqual(d.received,[]);
});
