import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const functions=['goalRepairOptions','sharedStudyPlan'].map(name=>source.match(new RegExp('function '+name+'\\([^)]*\\)\\{[\\s\\S]*?\\n  \\}'))[0]);
const repair=runInNewContext(functions.join('\n')+'\ngoalRepairOptions');
const report={rows:[{missing:['EMA 10','EMA 20','SMA 30']},{missing:['EMA 10','EMA 20']}]};
test('Repair options include all tied minimum cost plans meeting the gap',()=>{
  assert.deepEqual(structuredClone(repair(report,[3,2],2)),{cost:3,choices:2,plans:[
    {labels:['EMA 10','SMA 30'],cost:3},{labels:['EMA 20','SMA 30'],cost:3}
  ]});
  assert.equal(repair(report,[1,0],1).cost,1);
});
test('Repair respects free slots and the eight edit ceiling',()=>{
  assert.equal(repair(report,[1,2],2),null);
  assert.equal(repair({rows:Array(3).fill(report.rows[0])},[3,3,3],3),null);
});
test('Repair rejects invalid gaps, slots and study labels',()=>{
  for(const gap of [0,-1,1.5,9])assert.equal(repair(report,[3,2],gap),null);
  for(const slots of [null,[3],[12,2],[2,-1]])assert.equal(repair(report,slots,1),null);
  assert.equal(repair({rows:[{missing:['EMA 1']}]},[2],1),null);
});
