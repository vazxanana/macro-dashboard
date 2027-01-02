import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const src=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const renderer=src.slice(src.indexOf('  function chartLayer('),src.indexOf('  const DRAW_VIEW='));
function sample(kind,path,progress,width=100,height=100){
  let tip;
  const strokes=[],points=[],project=x=>x;
  const c={save(){},restore(){},beginPath(){points.length=0},moveTo(...p){points.push(['M',...p])},lineTo(...p){points.push(['L',...p])},
    stroke(){strokes.push({color:this.strokeStyle,points:points.slice()})}};
  const cx={bars:()=>[],series:{priceToCoordinate:project},chart:{timeScale:()=>({timeToCoordinate:project})}};
  const data=()=>path;
  const layer=runInNewContext(renderer+';chartLayer',{
    midpointPath:data,sourceAveragePath:data,adaptivePath:data,closedChannelPath:data,blendPath:data,deviationPath:data,
    AureumSaturnMap:{trace(g,k,ctx,x,y,size,render){tip=render(progress)}}
  })(cx,{kind,count:20},{},()=>true);
  layer.paneViews()[0].renderer().draw({useMediaCoordinateSpace:draw=>draw({context:c,mediaSize:{width,height}})});
  return {tip:tip&&Array.from(tip),strokes};
}
for(const kind of ['mid','sourceMA','blend','adaptive']){
  test(kind+' follows projected length and ignores hidden history',()=>{
    const path=[[-200,20],[1,20],[3,20],[125,20]];
    const frame=sample(kind,path,.5);
    assert.deepEqual(frame.tip,[50,20]);
    assert.deepEqual(frame.strokes[0].points,[['M',0,20],['L',1,20],['L',3,20],['L',50,20]]);
    assert.deepEqual(sample(kind,path,1).strokes[0].points,path.map(([x,y],i)=>[i?'L':'M',x,y]));
  });
}
test('the tip lifts over invalid samples without inventing a price',()=>{
  const path=[[0,40],[20,40],null,[80,40],[100,40]];
  const half=sample('mid',path,.5);
  assert.deepEqual(half.tip,[50,40]);
  assert.deepEqual(half.strokes.map(s=>s.points),[[['M',0,40],['L',20,40]]]);
  const end=sample('mid',path,.95);
  assert.deepEqual(end.strokes[1].points,[['M',80,40],['L',95,40]]);
});
test('clip steep crossing, invisible path and zero-length samples',()=>{
  assert.deepEqual(sample('mid',[[0,-50],[100,150]],.5).tip,[50,50]);
  assert.equal(sample('mid',[[0,110],[100,120]],.5).tip,undefined);
  assert.deepEqual(sample('mid',[[17,0],[17,0],[17,100]],.5).tip,[17,50]);
});
test('channel glides between rails without painting a connector',()=>{
  const path=[[0,50,20,80],[100,50,20,80]];
  const half=sample('channel',path,.5);
  assert.deepEqual(half.tip,[100,50]);
  assert.equal(half.strokes.length,1);
  assert.deepEqual(sample('channel',path,.75).tip,[65,80]);
  assert.deepEqual(sample('channel',path,1).strokes[0].points,[['M',0,20],['L',100,20],['M',0,80],['L',100,80]]);
});
for(const kind of ['closedChannel','deviation']){
  test(kind+' keeps all three rail colors and exact final vertices',()=>{
    const path=[[0,50,20,80],[100,50,20,80]];
    const frame=sample(kind,path,.9);
    assert.deepEqual(frame.strokes.map(s=>s.color),['#ce9131','#21bbaa','#21bbaa']);
    assert.deepEqual(frame.tip,[61,80]);
    const complete=sample(kind,path,1);
    assert.deepEqual(complete.strokes.map(s=>s.points),[50,20,80].map(y=>[['M',0,y],['L',100,y]]));
  });
}
