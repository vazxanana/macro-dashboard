import test from 'node:test';
import assert from 'node:assert/strict';
import map from '../assets/saturn-market.js';
import BT from '../assets/backtest-engine.js';
const g={to:7200,style:{width:3},lines:[{time:3900,price:100,label:'BSL',color:'#abcdef'}],
  rails:[{from:3900,start:101,end:98,color:'#112233'}],
  bands:[{from:4500,high:110,low:105,side:'supply'}],
  extra:{boxes:[{from:4800,high:95,low:90,label:'Demand OB',color:'#119955'}],
    paths:[{points:[[4200,98],[5400,105],[6300,101]],label:'Pattern',color:'#abc123'}],
    scenarios:[{next:123456}]}};
test('editable chart conversion uses the native schema and UTC with no future projections',()=>{
  const original=structuredClone(g);
  const raw=map.nativeShapes(g,3600),stored=BT.drawNorm(raw);
  assert.equal(stored.length,9);
  assert.equal(stored[0].t1,300);
  assert.equal(stored[0].cc,'#abcdef');
  assert.equal(stored[0].w,3);
  assert.equal(stored.find(d=>d.type==='t').t2,3600);
  assert.deepEqual(stored.find(d=>d.type==='polyline').vertices,[[600,98],[1800,105],[2700,101]]);
  assert.equal(stored.filter(d=>d.type==='r').length,2);
  assert.equal(stored.filter(d=>d.type==='x').length,4);
  assert.equal(stored.some(d=>d.p1===123456||d.p2===123456),false);
  assert.deepEqual(g,original);
});
test('hidden labels do not reappear during conversion',()=>{
  const data=map.nativeShapes({...g,style:{labels:'none'}},0);
  assert.equal(data.length,5);
  assert.ok(data.every(d=>d.type!=='x'));
});
