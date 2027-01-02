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
const {stats,question,select}=new Function(['setupBreakdown','setupBreakdownQuestion','historyFocusRows'].map(fn).join('\n')+';return {stats:setupBreakdown,question:setupBreakdownQuestion,select:historyFocusRows}')();
test('counts are independent of match mode and skip unverifiable checks',async()=>{
 for(const mode of ['one','any','all']){
  const {rows}=await check(mode);
  rows.push({status:'unknown'},{status:'conflict'},{status:'miss',setupHits:[true,null]});
  const result=stats(rows,doc.branches);
  assert.equal(result.verified,3);
  assert.equal(result.all,1);
  assert.equal(result.one,2);
  assert.equal(result.none,0);
  assert.match(result.leader,/tied on 2 of 3/);
  assert.deepEqual(result.counts.map(c=>[c.total,c.alone]),[[2,1],[2,1]]);
  assert.deepEqual(Array.from(select(rows,{filter:'alone',index:0,size:2,limit:50}),r=>r.time),[start+3600]);
 }
});
test('partial overlaps count separately from full agreement',()=>{
 const result=stats([[true,true,true],[false,true,true],[false,false,false],[false,false,true]].map(setupHits=>({status:'match',setupHits})),['A','B','C'].map(label=>({label})));
 assert.deepEqual([result.all,result.one,result.none,result.overlap],[1,1,1,2]);
 assert.equal(result.leader,'C matched most often on 3 of 4 verified candles.');
 assert.equal(question('Which setup matched most often?'),'leader');
 assert.equal(question('How many matches per setup?'),'counts');
 assert.equal(question('How often did they overlap?'),'totals');
 assert.equal(question('Which setup was most profitable?'),null);
});
