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
test('any and all histories preserve one row per closed candle with named evidence',async()=>{
 const any=await check('any'),all=await check('all');
 assert.deepEqual(statuses(any),['match','match','match']);
 assert.deepEqual(statuses(all),['miss','match','miss']);
 assert.equal(any.rows[1].label,'High + Low');
 assert.match(all.rows[0].reason,/High · missed.*\nLow · matched/);
 assert.equal(all.rows[2].time,start+3600);
});
test('ordinary executable checks still identify conflicts and cancelled checks stop',async()=>{
 assert.deepEqual(statuses(await check()),['match','conflict','match']);
 assert.equal(await check('all',AbortSignal.abort()),null);
});
test('insufficient history remains unverified for multi-setup checks',async()=>{
 const result=await strategyHistory(doc,'15m',series([9,12,16]),core,null,50,null,false,'any');
 assert.deepEqual(statuses(result),['unknown','match']);
});

const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const fn=name=>src.match(new RegExp('^ function '+name+'\\([\\s\\S]*?^ \\}','m'))[0];
const parse=new Function(['historyFocusRequest','setupExplanationRequest','documentHighlightRequest'].map(fn).join('\n')+'\nreturn documentHighlightRequest')();
test('combined history requires explicit scope and retains the filename and count',()=>{
 assert.deepEqual(parse('Show the last five matches for both setups in Direct342.xlsx'),{action:{filter:'match',limit:5},coverage:'both',query:'Direct342.xlsx'});
 assert.equal(parse('Highlight misses for any setup in Rules.pdf').coverage,'any');
 assert.equal(parse('Show matches for all setups').coverage,'all');
 assert.equal(parse('Show matches for the bearish setup in Rules.xlsx').coverage,undefined);
 assert.equal(parse('Highlight matches for both setups then trade'),null);
});
