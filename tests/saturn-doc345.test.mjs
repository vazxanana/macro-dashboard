import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
import core from '../assets/cp-core.js';

const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const {compileStrategyDocument,strategyHistory}=window.AureumCompanionLibrary;
const compile=text=>compileStrategyDocument(text,tools);
const start=Date.UTC(2026,0,12)/1000;
const bar=(time,close=10)=>({time,close,open:10,high:Math.max(close,11),low:Math.min(close,9)});
const series=values=>values.map((v,i)=>bar(start+i*900,v));
const simple=compile('If close above 11, mark demand');
const statuses=result=>Array.from(result.rows,row=>row.status);


const doc={branches:[{...simple,label:'High'},{...compile('If close below 15, mark supply'),label:'Low'}],unresolved:[]};
const check=(mode,signal)=>strategyHistory(doc,'15m',series([10,9,12,16,99]),core,null,3,signal,false,mode);
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const fn=name=>src.match(new RegExp('^ function '+name+'\\([\\s\\S]*?^ \\}','m'))[0];
const parse=new Function(['historyFocusRequest','setupExplanationRequest','documentHighlightRequest'].map(fn).join('\n')+'\nreturn documentHighlightRequest')();
test('pair selection is explicit and scoped to the requested file',()=>{
 assert.deepEqual(parse('Show the last five matches for both Bullish and Bearish setups in Rules.xlsx'),{coverage:'both',query:'Rules.xlsx',action:{filter:'match',limit:5},pair:['Bullish','Bearish']});
 assert.deepEqual(parse('Highlight matches for either rows 9 or 14 from Rules dot X L S X').pair,['row 9','row 14']);
 assert.deepEqual(parse('Show matches for exactly one of setup 2 and setup 3 in Guide.pdf').pair,['setup 2','setup 3']);
 assert.equal(parse('Show matches for both A and A in Rules.pdf'),null);
 assert.equal(parse('Show matches for both A and buy in Rules.pdf'),null);
 assert.deepEqual(parse('Show the last five candles where only one matched'),{coverage:'one',action:{filter:'match',limit:5}});
 assert.equal(parse('Show the last 51 bars where both matched'),null);
});
test('one excludes overlapping setups and never changes executable conflict handling',async()=>{
 const result=await check('one');
 assert.deepEqual(statuses(result),['match','miss','match']);
 assert.equal(result.rows[0].label,'Low');
 assert.equal(result.rows[2].label,'High');
 assert.match(result.rows[1].reason,/High · matched/);
 assert.match(result.rows[1].reason,/Low · matched/);
 assert.equal((await check()).rows[1].status,'conflict');
});
