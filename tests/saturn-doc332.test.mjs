import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
import core from '../assets/cp-core.js';
const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const scan=window.AureumCompanionLibrary.scanDocumentSetups;
const plan=command=>tools.chartBatchIntent(command,{nativeEdits:true,routine:true});
const bars=Array.from({length:30},(_,i)=>({time:1700000000+i*900,close:i===29?5:11}));

const lib=window.AureumCompanionLibrary;
const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const parse=new Function(source.slice(source.indexOf(' function routineDefinitionWords('),source.indexOf(' function requestRoutineAction('))+';return routineStudyEdit')();
const compile=text=>lib.compileStrategyDocument(text,tools);
const table='Setup\tCondition\tIndicators\tDrawing\nLondon\t""\tEMA 20, RSI 14\tblue box';
test('repair the flagged cell, preserving shared rules and adjacent cells across formats',()=>{
 for(const sep of ['\t',',',';','|']){
  const text='Timeframe: M15\n'+(sep===','?table.replace('EMA 20, RSI 14','"EMA 20, RSI 14"'):table).replaceAll('\t',sep);
  const result=compile(text);
  assert.equal(result.cell.kind,'gate');
  const next=lib.reviseSetupCell(text,result.cell,'condition','close above 12');
  assert.ok(next.startsWith('Timeframe: M15\n'));
  const fixed=compile(next);
  assert.deepEqual([...fixed.unresolved],[]);
  assert.match(fixed.branches[0].command,/M15.*EMA 20.*RSI 14.*blue box/i);
  assert.equal(fixed.branches[0].conditions[0].label,'close above 12');
 }
});
test('spoken values are normalized only for a flagged preview',()=>{
 const q='Set the condition to close above E M A twenty';
 assert.equal(parse(q),null);
 assert.equal(parse(q,true).value,'close above ema 20');
 assert.equal(parse('Replace the indicator with R S I fourteen',true).value,'rsi 14');
 assert.equal(parse('Set the timeframe to H4'),null);
});
test('unsupported chart steps stay disabled, and extra commands cannot escape a cell',()=>{
 const text=table.replace('""','close above 10').replace('blue box','red spaceship');
 const result=compile(text);
 assert.equal(result.cell.kind,'drawing');
 for(const value of ['buy now','blue box then run','red box; draw Fibonacci','red box\nMarket: Gold','red box\tbuy','red box and add RSI 14','blue box|sell']){
  assert.equal(lib.reviseSetupCell(text,result.cell,'drawing',value),null);
 }
 assert.equal(lib.reviseSetupCell(text,result.cell,'condition','close above 1'),null);
 assert.ok(compile(lib.reviseSetupCell(text,result.cell,'drawing','another spaceship')).unresolved.length);
 const fixed=compile(lib.reviseSetupCell(text,result.cell,'drawing','blue box'));
 assert.equal(fixed.branches.length,1);
 assert.equal(fixed.branches[0].conditions[0].label,'close above 10');
});
