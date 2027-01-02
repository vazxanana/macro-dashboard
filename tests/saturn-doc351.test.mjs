import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const fn=name=>src.match(new RegExp('^ function '+name+'\\([\\s\\S]*?^ \\}','m'))[0];
const {stats,question,follow,parse}=new Function(['ruleFailures','ruleFailureQuestion','nearMissOutcomes','documentDiagnosisRequest'].map(fn).join('\n')+';return {stats:ruleFailures,question:ruleFailureQuestion,follow:nearMissOutcomes,parse:documentDiagnosisRequest}')();
const branches=['A','B'].map(label=>({label,conditions:[{label:'one'},{label:'two'}]}));
const rows=[[[0],[]],[[1],[]],[[],[1]],null,[[0],[1]],[[1],[0]],[[0],[]]].map((failedRules,i)=>({time:i,status:failedRules?'match':'unknown',failedRules}));
const groups=stats(rows,branches).stats;
test('a different branch passing cannot resolve a near miss, and incomplete windows stay separate',()=>{
 const result=follow(rows,groups,groups,2);
 assert.deepEqual(result.map(e=>e.state),['match','match','miss','pending','pending','unknown','match','match']);
 assert.equal(result[0].step,2);
 assert.equal(result[0].hit,rows[2]);
 assert.equal(follow(rows,groups,groups,1,0)[0].state,'miss');
 assert.equal(follow(rows,groups,groups,2,2)[0].state,'unknown');
 assert.equal(follow(rows,groups,[groups[0]],3,2).length,0);
});
test('selected, aggregate and file-based questions retain the explicit horizon',()=>{
 assert.equal(question('Did it match on the next bar?').within,1);
 assert.equal(question('How many near misses matched within the next ten candles?').mode,'count');
 assert.equal(question('Show near misses that matched within 3 bars for row 14').word,'row 14');
 assert.equal(parse('How many near misses matched within 5 bars for row 14 in Rules.xlsx').action.failure.within,5);
 assert.equal(parse('Did it match within 3 bars in Rules.xlsx'),null);
 for(const q of ['Did it match within 0 bars','Did it match within 11 bars','Show near misses that matched within 3 bars then buy'])assert.equal(question(q),null);
});

test('a later verified match is sufficient even when an intervening check is missing',()=>{
 const sample=[rows[0],rows[3],rows[2]];
 const result=follow(sample,groups,[groups[0]],2,0);
 assert.equal(result[0].step,2);
 assert.equal(result[0].state,'match');
});
