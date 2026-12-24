'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const BT=require('../assets/backtest-engine.js'),CP=require('../assets/cp-core.js');
test('every non-position tool persists explicit interval keys through normalized sets',()=>{
 const ids=CP.TFS.map(t=>t.id);assert.ok(ids.includes('1m')&&ids.includes('1M')&&ids.includes('1Y'));
 const all=BT.DRAW_TYPES.filter(type=>!['lp','sp'].includes(type));
 const drawings=all.map(type=>({type,vertices:Array.from({length:BT.patternPivots(type).length||2},(_,i)=>[1+2*i,2+2*i]),price:1,hw:2,t1:1,p1:2,t2:3,p2:4,t3:5,p3:6,t4:7,p4:8,text:'fixture',src:'data:image/png;base64,iVBORw0KGgo=',hideOnIntervals:['1m','1m','2h','1M','1Y',false,'2H','<svg>','__proto__']}));
 const restored=BT.drawNorm(drawings);
 assert.equal(restored.length,59);
 for(const draw of restored){
  assert.deepEqual(draw.hideOnIntervals,['1m','2h','1M','1Y']);
  assert.deepEqual(ids.filter(id=>!BT.drawingVisible(draw,id)),['1m','2h','1M','1Y']);
  assert.equal(BT.drawingVisible(draw,undefined),true);
 }
});
test('interval masks neither overwrite position settings nor alter legacy shapes',()=>{
 const legacy={type:'h',price:1};
 assert.deepEqual(BT.drawNorm([legacy,{...legacy,hideOnIntervals:[]}]),[legacy,legacy]);
 const long={type:'lp',t1:7,p1:8,t2:11,p2:12,sl:5,posStyle:{visibility:['days']}};
 assert.deepEqual(BT.drawNorm([{...long,hideOnIntervals:['1h']}]),[long]);
 assert.equal(BT.positionVisible(long.posStyle,3600),false);
 assert.equal(BT.positionVisible(long.posStyle,86400),true);
 assert.deepEqual(BT.drawingIntervals(Array.from({length:100},(_,i)=>(i+1)+'m')).length,64);
});
