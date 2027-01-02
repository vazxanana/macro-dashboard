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
const {stats,question,select}=new Function(['ruleFailures','ruleFailureQuestion','historyFocusRows'].map(fn).join('\n')+';return {stats:ruleFailures,question:ruleFailureQuestion,select:historyFocusRows}')();
test('near misses isolate a single failed condition, with no counts from incomplete candles',async()=>{
 const setup=compile('Condition: close above 11 and close above 15\nMark demand');
 const result=await strategyHistory(setup,'15m',series([10,9,12,16,99]),core,null,50,null,false,null,true);
 const {verified,stats:groups}=stats(result.rows,[setup]);
 assert.equal(verified,3);
 const [first,second]=groups[0].rules;
 assert.equal(first.failed.size,1);
 assert.equal(first.alone.size,0);
 assert.equal(second.failed.size,2);
 assert.equal(second.alone.size,1);
 assert.deepEqual(Array.from(select(result.rows,{filter:'near',chosen:second.alone,limit:50}),r=>r.time),[start+2700]);
});
test('diagnostics are per setup even on candles that satisfy another branch',async()=>{
 const result=await strategyHistory(doc,'15m',series([10,9,12,16,99]),core,null,3,null,false,'any',true);
 const {stats:groups}=stats(result.rows,doc.branches);
 assert.equal(groups[0].rules[0].alone.size,1);
 assert.equal(groups[1].rules[0].alone.size,1);
 assert.equal(question('Which rule failed most often for the bearish setup?').word,'bearish');
 assert.deepEqual(question('Show near misses for row 14'),{word:'row 14',near:true});
 assert.equal(question('Show near misses for row 14 then buy'),null);
});

test('conflicting, missing and malformed checks cannot inflate counts',()=>{
 const rows=[{status:'conflict',failedRules:[[0]]},{status:'unknown',failedRules:[[0]]},{status:'miss',failedRules:[[0,0]]},{status:'miss',failedRules:[[1]]}];
 assert.equal(stats(rows,[simple]).verified,0);
 assert.equal(question('Which rule blocked the most matches?').near,false);
});
