import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/saturn-market.js',import.meta.url),'utf8');
const tasks=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
function film(){
 let frame,tip;
 const env={performance:{now:()=>0},requestAnimationFrame:fn=>{frame=fn;return 1},cancelAnimationFrame(){frame=null}};
 runInNewContext(source,env);
 const map=env.AureumSaturnMap;
 const c=new Proxy({translate(x,y){tip=[x,y]},createRadialGradient:()=>({addColorStop(){}})},{get:(obj,k)=>obj[k]??(()=>{})});
 const g={extra:{swings:[{time:60,price:30},{time:64,price:32},{time:820,price:410}]},
   lines:[{time:250,price:150,color:'blue'},{time:50,price:490,color:'red'}],
   rails:[{from:-100,start:58,end:400,color:'green'}],to:1200};
 map.animate(g,()=>{},'keyMap');
 return t=>{
   tip=null;
   if(frame){const f=frame;frame=null;f(t)}
   map.reveal(c,g,x=>x,y=>y,{width:1000,height:600},{},()=>{});
   return tip;
 };
}
for(const rate of [30,60,120,144]){
 test('continuous tip across swings, separate levels and rails at '+rate+' Hz',()=>{
  const tick=film();
  let prev=tick(0),max=0;
  for(let i=1;i<2.9*rate;i++){
   const tip=tick(i*1000/rate);
   assert.ok(tip && tip.every(Number.isFinite));
   max=Math.max(max,Math.hypot(tip[0]-prev[0],tip[1]-prev[1]));
   prev=tip;
  }
  assert.ok(max<2500/rate,'tip jumped '+max);
  assert.equal(tick(2950),null);
 });
}
test('a missed frame or repeated display timestamp does not teleport the pen',()=>{
 const tick=film();
 let last;
 for(let t=0;t<=600;t+=15)last=tick(t);
 const next=tick(850);
 assert.ok(Math.hypot(last[0]-next[0],last[1]-next[1])<80);
 assert.deepEqual(tick(850),next);
 assert.deepEqual(tick(840),next);
 assert.equal(tick(4000),null);
});
test('freehand travel uses distance instead of vertex count and keeps its anchors',()=>{
 const draw=runInNewContext(tasks.slice(tasks.indexOf('  function paintSketch('),tasks.indexOf('  function chartLayer('))+';paintSketch');
 const g={kind:'freePath',points:[0,0,2,500].map(time=>({time,price:9}))};
 const c={moveTo(){},lineTo(){},stroke(){}};
 for(const f of [0,.1,.25,.5,.8,1])assert.deepEqual([...draw(c,g,x=>x,y=>y,f)],[500*f,9]);
});
