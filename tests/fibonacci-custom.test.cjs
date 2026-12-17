'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),BT=require('../assets/backtest-engine.js');
test('custom Fibonacci settings survive normalisation and support negative and extension levels',()=>{
 const d=BT.drawNorm([{type:'f',t1:100,p1:200,t2:200,p2:100,fib:{levels:[{r:-.272,on:true,color:'#ff0000',label:'Target',width:3,style:'dot'},{r:.5,on:false},{r:2,on:true}],reverse:true,left:true,right:true,fill:false,opacity:.25,prices:false,labels:'custom',align:'right',font:16,trend:false,log:false}}])[0];
 assert.equal(d.fib.levels[0].label,'Target');
 assert.deepEqual(BT.fibLevels(d).map(q=>q.r),[-.272,2]);
 assert.equal(BT.fibPrice(d,0),200);
 assert.equal(BT.fibPrice(d,1),100);
 assert.deepEqual(BT.drawNorm(JSON.parse(JSON.stringify([d]))),[d]);
});
test('logarithmic Fibonacci interpolation and legacy defaults',()=>{
 const d={type:'f',p1:400,p2:100,fib:{log:true}};
 assert.ok(Math.abs(BT.fibPrice(d,.5)-200)<1e-9);
 assert.deepEqual(BT.fibLevels({type:'f'}).map(q=>q.r),BT.FIB_LEVELS);
});
test('invalid and duplicate ratios are rejected',()=>{
 const f=BT.fibSettings({levels:[{r:0},{r:0},{r:1001},{r:NaN},{r:1.25,style:'dot',width:5}]});
 assert.deepEqual(f.levels.map(q=>q.r),[0,1.25]);assert.equal(f.levels[1].width,5);
});
