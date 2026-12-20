import {test} from 'node:test';
import assert from 'node:assert/strict';
import {auditPrefixes} from './v3-combined-prefix-audit.mjs';

const row=(id,t,end)=>({record:{id},t,end,net:1});
const book=()=>[row('a',100,300),row('b',200,250),row('c',300,500)];
function simulate(groups){
  return groups.map(rows=>rows.reduce((out,x)=>{
    if(!out.length||((out.at(-1).end??Infinity)<=x.t))out.push(x);
    return out;
  },[]));
}
test('checks every candidate or release clock, leaving fixtures unchanged',()=>{
  const rows=book(), c=JSON.stringify(rows);
  const report=auditPrefixes([rows],simulate([rows])[0],simulate);
  assert.deepEqual(report,{cutoffs:5,hiddenOpenRows:5,compared:7,releaseRecords:2});
  assert.equal(JSON.stringify(rows),c);
});
test('fails on hidden-future result use and restores mutable input after failure',()=>{
  const rows=book(), c=JSON.stringify(rows);
  const bad=gs=>gs.map(xs=>xs.filter(x=>x.net>0));
  assert.throws(()=>auditPrefixes([rows],rows,bad),/As-of admission mismatch/);
  assert.equal(JSON.stringify(rows),c);
});
