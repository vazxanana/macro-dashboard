import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/saturn-market.js',import.meta.url),'utf8');
function clock(reduced=false){
 let t=0,frame,updates=0;
 const ctx={performance:{now:()=>t},requestAnimationFrame:f=>{frame=f;return 1;},cancelAnimationFrame:()=>frame=null,matchMedia:()=>({matches:reduced})};
 runInNewContext(source,ctx);
 const map=ctx.AureumSaturnMap,cx={},env={drawingChart:()=>cx,chartState:()=>({ready:true})};
 const start=(kind,panel=cx)=>map.animate({extra:{}},()=>updates++,kind,panel);
 const advance=ms=>{t+=ms;const f=frame;frame=null;f();return !!frame;};
 return {start,advance,map,env,cx,updates:()=>updates};
}
test('first frame starts immediately and the last frame settles at the requested speed',()=>{
 for(const [phrase,tool,levels] of [['',1400,2900],['draw slower',1900,3900],['draw faster',1050,2200],['set drawing speed to steady',1400,2900]]){
  for(const kind of ['fib','box','zones','freePath','keyMap','liquidityMap']){
   const c=clock(),duration=kind.endsWith('Map')?levels:tool;
   if(phrase)c.map.turn(phrase,c.env);
   assert.equal(typeof c.start(kind),'function');
   assert.ok(c.advance(16));assert.equal(c.updates(),1);
   assert.ok(c.advance(duration-17));
   assert.equal(c.advance(1),false);
   assert.equal(c.updates(),3);
  }
 }
});
test('animation settings stay on one panel and respect reduced motion',()=>{
 const c=clock();
 c.map.turn('turn off drawing animation',c.env);
 assert.equal(c.start('fib'),undefined);
 c.start('fib',{});
 assert.ok(c.advance(1399));assert.equal(c.advance(1),false);
 c.map.turn('turn on drawing animation',c.env);
 assert.equal(typeof c.start('keyMap'),'function');
 const r=clock(true);r.map.turn('draw slower',r.env);
 assert.equal(r.start('keyMap'),undefined);
});
test('changing pace does not affect an existing mark or parse mixed requests',()=>{
 const c=clock();
 c.start('keyMap');c.map.turn('draw faster',c.env);
 assert.ok(c.advance(2200));assert.equal(c.advance(700),false);
 c.map.turn('draw slower and cancel all orders',c.env);
 assert.equal(c.map.preferences(c.cx).pace,'quick');
});
