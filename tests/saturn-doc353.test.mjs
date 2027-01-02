import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const fn=name=>src.match(new RegExp('^ function '+name+'\\([\\s\\S]*?^ \\}','m'))[0];
const {stats,parse,question,ordered}=new Function(['ruleFailures','ruleFailureQuestion','documentDiagnosisRequest','nearMissOutcomes','nearMissPair','orderedNearPairs'].map(fn).join('\n')+';return {stats:ruleFailures,parse:documentDiagnosisRequest,question:ruleFailureQuestion,ordered:orderedNearPairs}')();
test('request a paired history by file, then browse without changing the window',()=>{
 const req=parse('Show the latest near miss that matched within three candles for the bearish setup in Rules.xlsx');
 assert.equal(req.word,'bearish');
 assert.equal(req.action.failure.mode,'latestPair');
 assert.equal(req.action.failure.within,3);
 assert.equal(question('Previous pair').delta,1);
 assert.equal(question('Show me the next pair').delta,-1);
 assert.equal(parse('Next pair in Rules.xlsx'),null);
 assert.equal(question('Find the latest near miss that triggered within 11 bars'),null);
 assert.equal(question('Previous pair and sell'),null);
});
test('pairs order by origin, then earlier match, and preserve setup identity for overlapping events',()=>{
 const rows=[[[0],[0]],[[0],[]],[[],[0]],[[],[]]].map((failedRules,i)=>({time:i+1,status:'match',failedRules,ruleDetails:[['A'],['B']]}));
 const groups=stats(rows,['A','B'].map(label=>({label,conditions:[{label}]}))).stats;
 const pairs=ordered(rows,groups,groups,2);
 assert.deepEqual(pairs.map(e=>[e.origin.time,e.hit.time,e.setup.label]),[[3,4,'B'],[2,3,'A'],[1,2,'B'],[1,3,'A']]);
 assert.equal(ordered(rows,groups,[groups[0]],1).length,1);
 rows[2].ruleDetails=null;
 assert.equal(ordered(rows,groups,groups,2).length,1);
});
