'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const BT=require('../assets/backtest-engine.js');
const vertices=[[0,30],[30,30],[50,40]];
const geom=d=>BT.drawGeom(d,x=>x,p=>100-p,300,200);
test('brush and highlighter have independent visible stroke styles and width-aware hit tests',()=>{
 const brush={type:'brush',vertices},hi={type:'highlighter',vertices};
 assert.deepEqual(BT.strokeAppearance(brush),{width:2,opacity:1,color:null});
 assert.deepEqual(BT.strokeAppearance(hi),{width:16,opacity:.26,color:'#e8ba3d'});
 assert.equal(BT.drawHit(geom(brush),15,79,1),null);
 assert.equal(BT.drawHit(geom(hi),15,78,1),'body');
 assert.equal(BT.drawHit(geom(hi),15,82,1),null);
 const patch={shapeStyle:{width:5,opacity:35,lineColor:'#f2f212'},hideOnIntervals:['1h']};
 assert.deepEqual(BT.drawNorm([{...hi,...patch}]),[{...hi,...patch}]);
 assert.deepEqual(BT.strokeAppearance({...hi,...patch}),{width:20,opacity:.35,color:'#f2f212'});
 assert.deepEqual(BT.drawMove(brush,t=>t+5,p=>p-2).vertices,[[5,28],[35,28],[55,38]]);
});
test('bounded stroke normalization rejects oversized, malformed and zero-length paths',()=>{
 const many=Array.from({length:BT.STROKE_LIMIT},(_,i)=>[i,i+.2]);
 const d={type:'brush',vertices:many};
 assert.equal(BT.drawNorm([d])[0].vertices.length,192);
 assert.deepEqual(BT.drawNorm([{...d,vertices:[...many,[298,201]]},{...d,vertices:[[2,3],[2,3]]},{...d,vertices:[[2,3],[4,Infinity]]}]),[]);
 assert.equal(BT.drawNorm([{...d,type:'path'}]).length,0);
});
