import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const functions=['durationBudgets','sharedStudyPlan'].map(name=>source.match(new RegExp('function '+name+'\\([^)]*\\)\\{[\\s\\S]*?\\n  \\}'))[0]);
const read=runInNewContext(functions.join('\n')+'\ndurationBudgets');
const budgets=(report,spaces)=>structuredClone(read(report,spaces));
const report={shared:['EMA 100'],excluded:['WMA 3'],rows:[
  {missing:['EMA 10','EMA 20','SMA 50']},{missing:['EMA 10','EMA 20','SMA 50']}
]};
test('Duration budgets show only new common periods and all equally good choices',()=>{
  assert.deepEqual(budgets(report,[3,3]),[
    {limit:2,cost:2,count:1,choices:3},
    {limit:4,cost:4,count:2,choices:3},
    {limit:6,cost:6,count:3,choices:1}
  ]);
  assert.deepEqual(budgets(report,[1,3]),[{limit:2,cost:2,count:1,choices:3}]);
});
test('Duration budgets stop at eight additions and retain the inclusive upper limit',()=>{
  const four={rows:[...report.rows,...report.rows]};
  assert.deepEqual(budgets(four,[3,3,3,3]),[
    {limit:4,cost:4,count:1,choices:3},{limit:8,cost:8,count:2,choices:3}
  ]);
});
test('Duration budgets omit impossible or already matched plans',()=>{
  assert.deepEqual(budgets(report,[0,3]),[]);
  assert.deepEqual(budgets({rows:[{missing:[]}],shared:['EMA 20']},[3]),[]);
  assert.deepEqual(budgets(null,[]),[]);
});
