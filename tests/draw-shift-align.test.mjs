import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { drawingHelpers } from './draw-test-helpers.mjs';
const js = fs.readFileSync(new URL('../assets/ms-draw.js', import.meta.url), 'utf8');
const pro = fs.readFileSync(new URL('../assets/charts-pro.js', import.meta.url), 'utf8');

test('Shift while placing a drawing keeps it level, upright or at 45 degrees; a box or ellipse becomes a square (15 Dec 2026)', () => {
  const {aligned}=drawingHelpers(js);
  const anchor={t1:10,p1:20}, scale={logicalToCoordinate:i=>i,coordinateToLogical:x=>Math.floor(x)};
  const bars=Array.from({length:100},(_,time)=>({time}));
  const cx={TZ:0,bars:()=>bars,sec:()=>1,chart:{timeScale:()=>scale},series:{priceToCoordinate:p=>p,coordinateToPrice:y=>y}};
  const snap=(type,x,y,shiftKey=true)=>({...aligned(cx,{...anchor,type},{x,y,t:x,p:y},{shiftKey})});
  assert.deepEqual(snap('t',50,30),{x:50,y:20,t:50,p:20});
  assert.deepEqual(snap('t',20,60),{x:10,y:60,t:10,p:60});
  assert.deepEqual(snap('t',40,40),{x:35,y:45,t:35,p:45});
  for(const type of ['r','o'])assert.deepEqual(snap(type,40,40),{x:40,y:50,t:40,p:50});
  assert.deepEqual(snap('t',50,30,false),{x:50,y:30,t:50,p:30});
  assert.match(js,/ev\.shiftKey && !\(TOOL && DRAFT\)/,'Shift click remains available for an in-progress drawing');
  assert.equal((js.match(/if \(!P3\(dd\.type\)\|\|\(special\(dd\.type\)&&DRAFT\.stage===1\)\) a = aligned\(cx, dd, a, ev\);/g)||[]).length,2,
    'both preview and commit use alignment, preserving free placement of later three-point anchors');
  assert.ok(pro.includes('<dt>Shift while drawing</dt>'), 'the Keys card says so');
});
