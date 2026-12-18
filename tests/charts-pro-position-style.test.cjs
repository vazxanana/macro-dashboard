'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const BT=require('../assets/backtest-engine.js');
const lp={type:'lp',t1:7200,t2:14400,p1:50,p2:60,sl:45};
const sp={type:'sp',t1:7200,t2:14400,p1:50,p2:40,sl:55};
test('position-specific style sanitizes colors, bounds, flags and canonical timeframe order',()=>{
 const mixed={targetColor:'#1A2B3C',stopColor:'bad',textColor:'#cccccc',targetOpacity:0,stopOpacity:160,fontSize:24,stats:'active',priceLabels:'always',compact:true,hideSize:1,hideRatio:true,visibility:['months','minutes','hours','hours','other']};
 const expected={targetColor:'#1a2b3c',textColor:'#cccccc',targetOpacity:0,fontSize:24,stats:'active',priceLabels:'always',compact:true,hideRatio:true,visibility:['minutes','hours','months']};
 assert.deepEqual(BT.drawNorm([{...lp,posStyle:mixed},{...sp,posStyle:mixed},{type:'h',price:51,posStyle:mixed}]),[{...lp,posStyle:expected},{...sp,posStyle:expected},{type:'h',price:51}]);
 assert.deepEqual(BT.drawNorm([lp,sp]),[lp,sp]);
 assert.deepEqual(BT.positionStyle({visibility:[],hideReward:true}),{visibility:[],hideReward:true});
});
test('position visibility uses chart timeframe groups and permits a fully hidden drawing',()=>{
 const sec=[5,60,900,3600,14400,86400,604800,2592000];
 assert.deepEqual(sec.map(x=>BT.positionVisible({visibility:['minutes','hours']},x)),[false,true,true,true,true,false,false,false]);
 assert.deepEqual(sec.map(x=>BT.positionVisible({visibility:[]},x)),Array(8).fill(false));
 assert.deepEqual(sec.map(x=>BT.positionVisible(undefined,x)),Array(8).fill(true));
});
test('long and short retain independent entry, stop, target and duration handles',()=>{
 const geom=d=>BT.drawGeom(d,t=>t/100,p=>150-p,400,180);
 for(const d of [lp,sp]){
   const g=geom(d),points=Object.fromEntries(g.pts.map(([k,x,y])=>[k,[x,y]]));
   assert.deepEqual([...Object.keys(points)].sort(),['a','e','sl','tp']);
   for(const [part,[x,y]] of Object.entries(points))assert.equal(BT.drawHit(g,x,y),part);
   const changed=BT.drawResize(d,'tp',14400,d.p2+(d.type==='lp'?4:-4));assert.equal(changed.p1,d.p1);assert.equal(changed.sl,d.sl);
   assert.notEqual(changed.p2,d.p2);
 }
});
