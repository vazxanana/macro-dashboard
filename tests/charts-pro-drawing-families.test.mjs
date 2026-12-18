import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const BT=createRequire(import.meta.url)('../assets/backtest-engine.js');
const host=fs.readFileSync(new URL('../assets/charts-pro.js',import.meta.url),'utf8');
const DRAW=fs.readFileSync(new URL('../assets/ms-draw.js',import.meta.url),'utf8');
const familyBlock=host.slice(host.indexOf('  const DRAW_FAMILIES = ['));
const codes=[...familyBlock.slice(0,familyBlock.indexOf('];')).matchAll(/tools: \[([^\]]+)\]/g)].flatMap(m=>[...m[1].matchAll(/'([^']+)'/g)].map(t=>t[1]));
test('six real drawing families expose each of the 29 engine drawing types exactly once',()=>{
  assert.equal(codes.length,29);
  assert.equal(new Set(codes).size,29);
  assert.deepEqual([...codes].sort(),[...BT.DRAW_TYPES].sort());
  // Pick and star delegate to the same drawing and favourite state.
  assert.match(host,/buzz\(\); closePop\(\); src\.click\(\)/);
  assert.match(host,/window\.MSDraw\.toggleFavourite\(id\)/);
  assert.match(DRAW,/api\.toggleFavourite=.*toggleFav\(k\)/);
});

const geom=(d)=>BT.drawGeom(d,t=>t,p=>200-p,300,180);
const seed={t1:100,t2:150,p1:70,p2:80};
test('ray hits only from first anchor towards the second, extended line hits both ways',()=>{
  const ray=geom({type:'ray',...seed}),extended=geom({type:'extended',...seed});
  assert.deepEqual(ray.pts,[['a',100,130],['b',150,120]]);
  assert.deepEqual([ray.xe,ray.ye],[300,90]);
  assert.equal(BT.drawHit(ray,50,140),null);
  assert.equal(BT.drawHit(ray,220,106),'body');
  assert.deepEqual([extended.xs,extended.ys,extended.xe,extended.ye],[0,150,300,90]);
  assert.equal(BT.drawHit(extended,50,140),'body');
  assert.equal(BT.drawHit(extended,220,106),'body');
  const vertical=geom({type:'extended',...seed,t2:100});
  assert.deepEqual([vertical.xs,vertical.ys,vertical.xe,vertical.ye],[100,180,100,0]);
  assert.equal(BT.drawHit(vertical,101,20),'body');
  const left=geom({type:'ray',...seed,t1:150,t2:100});
  assert.equal(left.xe,0);assert.equal(BT.drawHit(left,220,144),null);
});
test('price and date measurements have distinct anchors, readouts and persistence',()=>{
  const date={type:'dr',...seed},price={type:'pr',...seed};
  const geo=geom(date);
  assert.deepEqual(geo.pts,[['a',100,130],['b',150,130]]);
  assert.deepEqual(BT.drawResize(date,'b',170,500),{...date,t2:170},'date end moves in time only');
  assert.deepEqual(BT.drawInfo({...date,t1:0,t2:3601},2,null),'2 bars · 1h 1s');
  assert.deepEqual(BT.drawInfo(price,99,null),'+10.00 (+14.29%)');
  assert.deepEqual(BT.drawResize(price,'b',170,100),{...price,t2:170,p2:100});
  assert.deepEqual(BT.drawNorm([date,price,{type:'pr',t1:1,p1:2}]),[date,price]);
});

test('Info Line reports true loaded bar spacing, calendar duration and separate opt-out metrics',()=>{
  const day=86400, first=Date.parse('2024-04-12T10:00Z')/1000;
  const bars=[0,60,3*day,3*day+60].map(t=>({time:first+t}));
  const d={type:'info',t1:first,t2:first+3*day+60,p1:125,p2:120};
  assert.deepEqual(BT.infoLine(d,bars,bars.length,60,d.t1,d.t2,-18.234),['Δ −5.00 · −4.00%','3 bars · 3d 1m','-18.2° on screen']);
  assert.deepEqual(BT.infoLine({...d,infoHidePrice:true,infoHideTime:true,infoHideAngle:true},bars,bars.length,60,d.t1,d.t2,-18.234),['−4.00%','3 bars']);
  assert.deepEqual(BT.infoLine({...d,p1:0},bars,bars.length,60,d.t1,d.t2+day,null),['Δ +120.00','Bars unavailable · 3d 1m']);
  assert.deepEqual(BT.drawNorm([{...d,infoHidePrice:true,infoHidePercent:'not a Boolean'}]),[{...d,infoHidePrice:true}]);
  const g=geom({type:'info',...seed});
  assert.equal(BT.drawHit(g,125,125),'body');
  assert.deepEqual(BT.drawResize({type:'info',...seed},'b',170,85),{type:'info',...seed,t2:170,p2:85});
});
