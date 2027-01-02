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



const doc={branches:[{...simple,label:'High'},{...compile('If close below 15, mark supply'),label:'Low'}],unresolved:[]};
const check=(mode,signal)=>strategyHistory(doc,'15m',series([10,9,12,16,99]),core,null,3,signal,false,mode);
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const fn=name=>src.match(new RegExp('^ function '+name+'\\([\\s\\S]*?^ \\}','m'))[0];
const {stats,question,pair,follow}=new Function(['ruleFailures','ruleFailureQuestion','nearMissPair','nearMissOutcomes'].map(fn).join('\n')+';return {stats:ruleFailures,question:ruleFailureQuestion,pair:nearMissPair,follow:nearMissOutcomes}')();
test('a pair carries both observations for the same rule in the same branch',async()=>{
 const {rows}=await strategyHistory(doc,'15m',series([10,9,10,12,99]),core,null,3,null,false,'any',true);
 const groups=stats(rows,doc.branches).stats;
 const [event]=follow(rows,groups,groups,3,0);
 const result=pair(event,groups);
 assert.equal(result.chosen.size,2);
 assert.ok(result.chosen.has(rows[0])&&result.chosen.has(rows[2]));
 assert.match(result.miss,/Failed close above 11 \(9 vs 11\)/);
 assert.match(result.match,/Passed close above 11 \(12 vs 11\)/);
 assert.equal(pair({...event,hit:rows[1]},groups),null);
 assert.equal(pair({...event,hit:null},groups),null);
 assert.equal(pair({...event,setup:groups[1]},groups),null);
});
test('pair requests are explicit and cannot smuggle other actions',()=>{
 for(const q of ['Show both candles','Highlight the near miss and its match','What changed between them?'])assert.deepEqual(question(q),{mode:'pair'});
 for(const q of ['Show both setups','Show both candles and buy','Show both candles then execute'])assert.equal(question(q),null);
});
