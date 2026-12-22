import test from 'node:test';
import assert from 'node:assert/strict';
import {books,stats} from '../research/edge/v3-one-slot/run.mjs';
const row=(id,t,end,market,rule,R=1)=>({id,t,end,market,rule,direction:1,cost:0,net:R,refused:null,record:{R,entry:100,stop:90}});
test('the five books differ only in who may take the slot',()=>{
  const rows=[row('a',0,100,'gold','g3'),row('b',50,90,'gold','g1'),row('c',60,200,'nasdaq','f1'),{...row('d',300,400,'gold','g1'),refused:'x'}];
  const facts=new Map(rows.map(r=>[r,{baseline:{}}])), b=books({rows,facts}), ids=k=>b[k].map(r=>r.id).sort().join('');
  assert.deepEqual(['A','B','C','D','E'].map(ids),['a','','b','ac','bc']);
});
test('statistics take costs off, order by the close and leave open trades out',()=>{
  const s=stats([row('a',0,3,'gold','g1',2),row('b',0,1,'gold','g1',-1),row('c',0,2,'gold','g1',-1),row('d',0,Infinity,'gold','g1',9)]);
  assert.equal(s.n,3);assert.equal(s.total,-0.1);assert.equal(s.drawdown,2.1);
});
