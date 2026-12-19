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

test('position lines and independently disabled stats round-trip with strict keys and booleans',()=>{
 const BT=require('../assets/backtest-engine.js');
 const info=Object.fromEntries(BT.POS_STAT_FIELDS.map((k,i)=>[k,i%2===0]));
 const input={type:'sp',t1:1,p1:200,t2:2,p2:190,sl:210,posStyle:{lineColor:'#ABCDEF',info:{...info,hidden:false}}};
 assert.deepEqual(BT.drawNorm([input])[0].posStyle,{lineColor:'#abcdef',info});
 assert.deepEqual(BT.positionStyle({lineColor:'red',info:{openPL:'true'}}),{});
 assert.equal(BT.positionOutcome(input,[{time:1,open:220,high:225,low:215,close:219}]),null);
});

test('position visibility mirrors each native group cap and discards bad ranges or unrelated keys',()=>{
 assert.deepEqual(BT.POS_VISIBILITY_MAX,{seconds:59,minutes:59,hours:24,days:366,weeks:52,months:12});
 const raw={visibility:['minutes','hours','months'],visibilityBounds:{hours:[2,4],seconds:[1,59],minutes:[40,2],days:[2,367],weeks:['2',4],months:[2,12],junk:[1,3]},visibilitySpecial:['ranges','ranges','unused']};
 const style=BT.positionStyle(raw);
 assert.deepEqual(style,{visibility:['minutes','hours','months'],visibilityBounds:{hours:[2,4],months:[2,12]},visibilitySpecial:['ranges']});
 assert.deepEqual(BT.positionStyle({visibilitySpecial:[]}),{visibilitySpecial:[]});
 assert.deepEqual(BT.drawNorm([{...lp,posStyle:raw},{...sp,posStyle:raw}]).map(d=>d.posStyle),[style,style]);
});
test('position filters use actual interval IDs and keep legacy group-only presets',()=>{
 const bounds={visibilityBounds:{hours:[2,4],minutes:[2,5],days:[20,35],months:[2,12]}};
 const cases=[[3600,'1h',false],[7200,'2h',true],[14400,'4h',true],[21600,'6h',false],[60,'1m',false],[120,'2m',true],[86400*31,'31d',true],[86400*31,'1M',false],[86400*365,'1Y',true],[86400,'24h',false],[86400,'1d',false]];
 for(const [sec,id,want] of cases)assert.equal(BT.positionVisible(bounds,sec,id),want,id);
 assert.equal(BT.positionVisible({visibility:['hours']},3600,'1h'),true);
 assert.equal(BT.positionVisible({visibility:['hours']},7200),true);
 assert.equal(BT.positionVisible({visibility:['hours']},86400,'1d'),false);
 assert.equal(BT.positionVisible({visibilitySpecial:[]},3600,'1h'),true,'unavailable chart types do not affect time bars');
});

test('Long and Short no-fill price reference uses only closes loaded by the right edge',()=>{
 const bars=[{time:100,close:102},{time:120,close:107},{time:140,close:90}];
 const d={type:'lp',t1:110,t2:119,p1:100};
 assert.deepEqual(BT.positionRightEdgeReference(d,bars),{offset:2,time:100});
 assert.deepEqual(BT.positionRightEdgeReference({...d,type:'sp',t2:120},bars),{offset:-7,time:120});
 assert.deepEqual(BT.positionRightEdgeReference({...d,t1:150,t2:170},bars),{offset:-10,time:140});
 assert.deepEqual(BT.positionRightEdgeReference({...d,type:'sp',t1:150,t2:170},bars),{offset:10,time:140});
 assert.deepEqual(BT.positionRightEdgeReference(d,bars.map(b=>({...b,time:b.time+3600})),3600),{offset:2,time:100});
 assert.equal(BT.positionRightEdgeReference({...d,t1:80,t2:99},bars),null);
 assert.equal(BT.positionRightEdgeReference({...d,t2:120},[...bars.slice(0,1),{time:120,close:NaN}]),null);
});
