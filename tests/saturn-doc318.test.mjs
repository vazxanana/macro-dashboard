import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const compare=(text,pair=[],extra={})=>window.AureumCompanionLibrary.compareDocumentSetups({text,...extra},pair,tools);
const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const request=vm.runInNewContext('('+source.match(/^ function setupComparisonRequest\([\s\S]*?^ \}/m)[0]+')');
const table='Setup\tTimeframe\tCondition\tIndicators\tDrawing\nBullish\tM15\tclose above 1\tEMA 20\tFibonacci\nBearish\tM15\tclose above 1\tWMA 10\tblue box';
test('compare exact names and row requests without capturing ordinary comparisons',()=>{
 const q=request('Compare the bullish and London Reversal setups in My Strategy.pdf?');
 assert.equal(q.query,'My Strategy.pdf');
 assert.deepEqual([...q.pair],['bullish','London Reversal']);
 assert.equal(request('Compare bullish and bearish').needsContext,true);
 assert.deepEqual([...request('Compare row 9 with row 14').pair],['row 9','row 14']);
 for(const text of ['Compare gold and silver in USD','Compare these and buy now','compare row 1 and row 2 then execute'])assert.equal(request(text),null);
});
test('only shared predicates in the same chart context and an ordered prefix are factored out',()=>{
 const result=compare(table,['bearish','bullish']);
 assert.deepEqual([...result.shared.rules],['close above 1']);
 assert.deepEqual([...result.shared.actions],['switch to M15']);
 assert.match(result.sides[0].actions.join(' '),/WMA 10.*blue box/);
 assert.match(result.sides[1].actions.join(' '),/EMA 20.*Fibonacci/);
 const changed=compare(table.replace('Bearish\tM15','Bearish\tH4'));
 assert.equal(changed.shared.rules.length+changed.shared.actions.length,0);
 assert.ok(changed.sides.every(s=>s.rules.length===1));
});
test('identical names need distinct worksheet row identifiers',()=>{
 const repeated=table.replace('Bearish','Bullish');
 const meta={worksheet:'London',sheetRows:[4,9,14]};
 assert.equal(compare(repeated,['bullish','bullish'],meta),null);
 const report=compare(repeated,['row 14','row 9'],meta);
 assert.equal(report.sides[0].item.location,'row 14');
 assert.equal(compare(table,['row 9','bullish'],meta),null);
 assert.equal(compare(repeated),null);
});
test('unsupported actions and incomplete pairs cannot produce an apparent comparison',()=>{
 assert.equal(compare(table.replace('blue box','buy immediately')).incomplete,'Bearish');
 assert.equal(compare(table,['missing','bearish']),null);
 assert.equal(compare(table+'\nThird\tM15\tclose above 3\tEMA 10\tFibonacci'),null);
});
