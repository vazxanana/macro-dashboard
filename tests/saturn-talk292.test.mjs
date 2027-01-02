import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
import {talk35} from './helpers/talk.mjs';
const read=file=>readFileSync(new URL('../assets/'+file+'.js',import.meta.url),'utf8');
const s=read('global-companion');
const {words,parse}=new Function(s.slice(s.indexOf('function documentRoutineRequest('),s.indexOf('async function buildDocumentRoutine('))+';return {words:routineDefinitionWords,parse:documentRoutineRequest}')();
const window={};
vm.runInNewContext(read('companion-library'),{window});
const rules=window.AureumCompanionLibrary.definitionRules;
// Transcripts from synthetic UK and US speakers at two playback rates.
for(const [q,expected] of [
 ['It means our SI-14 above 60.','rsi 14 above 60'],
 ['It means our SI-14 crosses above 70.','rsi 14 crosses above 70'],
 ['Price closes above the 200 EMA.','close above ema 200'],
 ['I mean the EMA 20 crosses above EMA 50.','ema 20 crosses above ema 50'],
 ["I'm EMA 20 crosses above EMA 50.",'ema 20 crosses above ema 50']
])test('preserve indicator period and direction in '+q,()=>{
 const {condition}=words(q,'strong momentum');
 assert.equal(condition,expected);
 assert.ok(rules(condition));
});
test('unclear moving averages require a new condition',()=>{
 for(const q of ['Price closes above the 200 DMA.','I mean the M820 crosses above EMA50.','I mean the MH20 crosses above EMA50.',"I'm EMEEM820C as above EMA50.",'I mean the MMA 20 crosses above EMA 50.']){
  assert.equal(words(q,'strong momentum')?.unclear,true,q);
 }
});
test('a spoken strategy title is only a file query',()=>{
 assert.equal(parse('Open the London Breakout routine.'),'London Breakout');
 for(const q of ['Open my saved routine','Open the chart routine','Open the London routine and run it','Open this routine','Open the London and buy routine'])assert.equal(parse(q),null,q);
});
for(const q of ['Switch to age 4 and mark the swing highs and lows.','Go H4 and Marker and V levels.','Go H4 in Mark A and V levels.','Go H4 and MARC A and V levels.']){
 test('recover both swing marks on the spoken timeframe '+q,async()=>{
  const p=await talk35();
  try{
   await p.voice(q);
   const command=tools.spokenChartRequest(p.asked[0],true);
   const result=tools.swingChartRequest(command);
   assert.equal(result?.frame,'4h');
   assert.equal(result.drawing,'mark a and v levels');
   assert.equal(tools.spokenChartRequest(q,false),q);
  }finally{p.live.dispose();}
 });
}
test('ordinary language, negations, other frames and extra instructions stay untouched',()=>{
 for(const q of ['Switch to age 4','At age 4 I could read.','Go H4 and marker and V levels?','Go H4 and marker and V levels then buy','Never go H4 and marker and V levels','Go age 8 and mark A and V levels'])assert.equal(tools.spokenChartRequest(q,true),q);
});
