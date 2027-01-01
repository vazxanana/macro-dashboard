import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import map from '../assets/saturn-market.js';
import {historyPage} from './helpers/setupHistory55.mjs';

test('a smooth curve keeps every anchor and never overshoots prices',async()=>{
 const p=historyPage();
 const q='draw a smooth curve from 12 ten candles ago to 7 five candles ago to the last close';
 const steps=tasks.directDrawing(q,p.env);
 assert.equal(steps?.[0].smooth,true);
 assert.ok((await tasks.run(steps,p.env)).ok);
 p.cx.chart.timeScale().timeToCoordinate=t=>(t-1700000000)/360;
 p.paint();
 const points=p.ops.filter(o=>o[0]==='lineTo'||o[0]==='moveTo');
 assert.deepEqual(points[0],['moveTo',1900,88]);
 assert.ok(points.some(([,x,y])=>x===1950&&y===93));
 assert.deepEqual(points.at(-1),['lineTo',1990,90]);
 assert.ok(points.length>20&&points.every(([,x,y])=>y>=88&&y<=93));
 assert.ok(points[1][2]<88.1);
});
for(const kind of ['pinCandle','freePath'])test(kind+' animates and cancels the remaining frame',t=>{
 let tick,removed,now=0,tip;
 t.mock.method(performance,'now',()=>now);
 globalThis.requestAnimationFrame=fn=>{tick=fn;return 42};
 globalThis.cancelAnimationFrame=id=>{removed=id};
 t.after(()=>{delete globalThis.requestAnimationFrame;delete globalThis.cancelAnimationFrame});
 const g={},cancel=map.animate(g,()=>{},kind);
 const c=new Proxy({createRadialGradient(){return {addColorStop(){}}},translate(x,y){tip=[x,y]}},{get:(obj,k)=>obj[k]??(()=>{})});
 now=525;tick();
 map.trace(g,kind,c,null,null,{},p=>[100*p,10]);
 assert.deepEqual(tip,[37.5,10]);
 now=700;tick();
 map.trace(g,kind,c,null,null,{},p=>[100*p,10]);
 assert.deepEqual(tip,[50,10]);cancel();assert.equal(removed,42);
});
