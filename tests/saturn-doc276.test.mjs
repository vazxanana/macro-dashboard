import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
import core from '../assets/cp-core.js';
const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const {compileStrategyDocument,matchStrategyBranches}=window.AureumCompanionLibrary;
const compile=text=>compileStrategyDocument(text,tools);
import service from '../api/_companion-library.js';
const csv='Setup,Timeframe,Condition,Indicators,Drawing\r\nBullish,H4,close above 1,"EMA 20, RSI 14",Fibonacci\r\nBearish,H4,close below 1,WMA 10,blue box';
function table(text){
 const result=compile(text);
 assert.deepEqual([...result.unresolved],[]);
 assert.ok(result.branches?.length);
 return result.branches;
}
test('CSV keeps quoted lists, escaped names, action order and independent setup gates',()=>{
 const rows=table('\ufeff'+csv.replace('Bullish','"London, ""A"""'));
 assert.equal(rows[0].label,'London, "A"');
 assert.match(rows[0].command,/H4.*EMA 20, RSI 14.*Fibonacci/);
 assert.doesNotMatch(rows[1].command,/EMA|RSI|Fibonacci/);
 assert.match(rows[1].command,/H4.*WMA 10.*blue box/);
 const bars=[3,2,0.5,10].map((close,time)=>({time,close}));
 assert.equal(matchStrategyBranches(rows,bars,core).index,1);
});
test('Markdown alignment, custom names and higher timeframe columns survive conversion',()=>{
 const rows=table('Define strength = RSI 14 above 60\nMarket: Gold\n| **Setup** | H4 bias | M15 trigger | Chart action |\n|:---|---:|---|:---:|\n| London | strength | close above previous high | Mark demand |\n| NY | close below open | bearish sweep | Mark supply |');
 assert.equal(rows.length,2);
 for(const row of rows){
  assert.equal(row.conditions.map(c=>c.frame).join(','),'4h,15m');
  assert.match(row.command,/open Gold/i);
 }
 assert.match(rows[0].conditions[0].label,/strength/);
 assert.match(rows[1].command,/mark supply/i);
});
test('tab and semicolon tables preserve file contents through the private library',async()=>{
 for(const [ext,delimiter] of [['tsv','\t'],['csv',';']]){
  const text=['Name|TF|When|Then','Test|H4|bullish FVG|mark it'].join('\n').replaceAll('|',delimiter);
  const store=new Map();
  const call=body=>service.service({u:'owner'},body,{},{companionStore:{get:async k=>store.get(k),put:async(k,value)=>store.set(k,{value})}});
  const {file}=await call({action:'companionUpload',name:'Method.'+ext,data:Buffer.from(text).toString('base64')});
  const result=await call({action:'companionText',id:file.id,expectedUser:'owner',routine:true});
  assert.equal(table(result.text)[0].triggerGap,true);
 }
});
test('missing terminology is surfaced, not discarded, and no malformed row can execute',()=>{
 const unknown=compile(csv.replace('close above 1','strong momentum'));
 assert.deepEqual([...unknown.missingTerms],['strong momentum']);
 assert.ok(unknown.unresolved.length);
 for(const q of [
  csv.replace('close above 1','close above 1 and draw Fibonacci'),
  csv.replace('Condition','Condition,Exit'), csv.replace('close above 1',''),
  csv.replace('Bearish','Bullish'),csv.replace('blue box','buy 1 lot'),
  csv.replace('"EMA 20, RSI 14"','"EMA 20, RSI 14'),csv.replace('WMA 10,blue box',','),
  csv.replace('WMA 10,blue box','WMA 10,blue box,execute'),csv+'\nNever trade on Fridays',
  'Condition,Action\nclose > 1,draw Fibonacci; sell now',
  'Setup|Condition|Action|Risk\nA|close > 1|Draw Fibonacci|1%'
 ]){
  const result=compile(q);
  assert.ok(result.unresolved.length,q);
  assert.equal(result.command,null,q);
 }
});
test('several actions share one condition, and conflicting rows stay ambiguous',()=>{
 const rows=table('Condition,Action\nclose above 1,add EMA 20; draw Fibonacci\nclose above 2,mark supply');
 assert.match(rows[0].command,/EMA 20.*Fibonacci/);
 assert.match(matchStrategyBranches(rows,[2,3,4].map((close,time)=>({time,close})),core).reason,/More than one/);
});
