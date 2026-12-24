'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const {Layer,forTime,paint}=require('../assets/cp-pine-draw.js');
const B=[{time:100,high:20,low:10},{time:160,high:22,low:12},{time:280,high:23,low:13}];
const axis={logicalToCoordinate:j=>10+30*j}, series={priceToCoordinate:y=>90-y*2};
function canvas(){
  const calls=[];const ctx=new Proxy({measureText:s=>({width:s.length*6})},{get:(t,k)=>t[k]??((...a)=>calls.push([k,...a]))});return {ctx,calls};
}
test('converts Pine millisecond times without introducing a fake time outside loaded chart data',()=>{
  assert.equal(forTime(B,100000),0);
  assert.equal(forTime(B,160000),1);
  assert.equal(forTime(B,220000),1.5);
  assert.equal(forTime(B,99999),null);
  assert.equal(forTime(B,280001),null);
});
test('uses actual chart coordinates and labels without evaluating text',()=>{
  const {ctx,calls}=canvas();
  paint(ctx,100,90,[
    {drawing:'line',xloc:'xloc.bar_index',x1:0,x2:2,y1:10,y2:15,color:'#123456',style:'line.style_dashed',width:2},
    {drawing:'box',xloc:'xloc.bar_time',left:100000,right:160000,top:20,bottom:10,bgcolor:'#654321'},
    {drawing:'label',xloc:'xloc.bar_index',x:1,y:9,yloc:'yloc.abovebar',style:'label.style_none',textcolor:'#aabbcc',text:'<script>literal</script>'},
    {drawing:'line',xloc:'xloc.bar_index',x1:0,x2:1,y1:null,y2:15,color:'#123456'}
  ],B,axis,series);
  assert.ok(calls.some(c=>c[0]==='setLineDash'&&c[1].join(',')==='6,4'));
  assert.ok(calls.some(c=>JSON.stringify(c)===JSON.stringify(['moveTo',10,70])));
  assert.ok(calls.some(c=>JSON.stringify(c)===JSON.stringify(['lineTo',70,60])));
  assert.ok(calls.some(c=>JSON.stringify(c)===JSON.stringify(['fillRect',10,50,30,20])));
  assert.ok(calls.some(c=>c[0]==='fillText'&&c[1]==='<script>literal</script>'&&c[2]===40&&c[3]<46));
  assert.equal(calls.filter(c=>c[0]==='stroke').length,1);
});
test('drawing-only panes get a scale; normal price chart does not autoscale off drawings',()=>{
  const normal=new Layer(), own=new Layer(true);
  const objects=[{drawing:'line',y1:1,y2:2},{drawing:'box',top:5,bottom:-3}];
  normal.set(objects,B);own.set(objects,B);
  assert.equal(normal.autoscaleInfo(),null);
  assert.deepEqual(own.autoscaleInfo(),{priceRange:{minValue:-3,maxValue:5}});
  let calls=0;own.attached({series,chart:{timeScale:()=>axis},requestUpdate:()=>calls++});
  own.set([],B);assert.equal(calls,1);assert.equal(own.autoscaleInfo(),null);
  own.detached();own.set(objects,B);assert.equal(calls,1);
});
test('unboxed text aligns around the actual chart anchor, including a right-ended tag',()=>{
 const {ctx,calls}=canvas();
 paint(ctx,100,90,[
  {drawing:'label',xloc:'xloc.bar_index',x:1,y:10,style:'label.style_none',textalign:'text.align_center',textcolor:'#123456',text:'Center'},
  {drawing:'label',xloc:'xloc.bar_index',x:2,y:10,style:'label.style_none',textalign:'text.align_right',textcolor:'#123456',text:'At end'}
 ],B,axis,series);
 assert.deepEqual(calls.filter(c=>c[0]==='fillText').map(c=>c.slice(1,4)),[['Center',40,70],['At end',70,70]]);
 assert.equal(ctx.textAlign,'right');
});
test('width 0 draws no line and no box border, and keeps the box fill',()=>{
  const {ctx,calls}=canvas();
  paint(ctx,100,90,[{drawing:'line',xloc:'xloc.bar_index',x1:0,x2:2,y1:10,y2:15,color:'#123456',width:0},{drawing:'box',xloc:'xloc.bar_index',left:0,right:1,top:20,bottom:10,bgcolor:'#654321',color:'#111111',width:0}],B,axis,series);
  assert.ok(!calls.some(c=>c[0]==='stroke'||c[0]==='strokeRect'));assert.ok(calls.some(c=>c[0]==='fillRect'));
});
