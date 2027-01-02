import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/saturn-market.js',import.meta.url),'utf8');
function scene(reduced=false){
 let ms=0,id=0,updates=0;
 const frames=new Map(),env={performance:{now:()=>ms},matchMedia:()=>({matches:reduced}),
   requestAnimationFrame:f=>{frames.set(++id,f);return id},cancelAnimationFrame:n=>frames.delete(n)};
 runInNewContext(source,env);
 const map=env.AureumSaturnMap;
 function tick(t){ms=t;const callbacks=[...frames.values()];frames.clear();for(const fn of callbacks)fn()}
 function show(g,kind,valid=true){
   let drawn=0,depth=0;
   const tips=[],lines=[],arcs=[];
   const c=new Proxy({save(){depth++},restore(){depth--},translate(...p){tips.push(p)},
     arc(...a){arcs.push(a)},lineTo(...p){lines.push(p)},createRadialGradient(){return {addColorStop(){}}}},
     {get:(obj,k)=>obj[k]??(()=>{})});
   map.trace(g,kind,c,z=>z,z=>z,{width:600,height:300},()=>{drawn++;return valid});
   assert.equal(depth,0);
   return {drawn,tips,lines,arcs};
 }
 return {map,frames,tick,show,start:(g,k)=>map.animate(g,()=>updates++,k),updates:()=>updates};
}
const zone=()=>({zones:{supply:{from:25,high:65,low:80},demand:{from:1,high:190,low:230}},
 sr:{from:1,high:60,low:200},fib:{from:50,matches:[{price:75}]}});
test('nested zone map has ordered starts on a single clock and no late callbacks after undo',()=>{
 const s=scene(),g=zone(),bundle={parts:[{geometry:g,request:{kind:'zoneMap'}}]};
 const stop=s.start(bundle,'presetBundle');
 assert.equal(s.frames.size,1);
 s.tick(350);
 assert.equal(s.show(g.zones,'zones').tips.length,4);
 assert.equal(s.show(g.sr,'sr').drawn,0);
 assert.equal(s.show(g.fib,'zoneFibMark').drawn,0);
 s.tick(900);assert.equal(s.show(g.sr,'sr').tips.length,2);
 s.tick(1520);assert.equal(s.show(g.fib,'zoneFibMark').tips.length,1);
 assert.equal(s.updates(),3);assert.equal(s.frames.size,1);
 stop();s.tick(2100);assert.equal(s.frames.size,0);assert.equal(s.updates(),3);
 assert.equal(s.show(g.fib,'zoneFibMark').tips.length,0);
 assert.equal(s.start(bundle,'presetBundle'),undefined);
});
test('directional trails stay on their own edges and clear after completion',()=>{
 const s=scene(),g=zone().zones;s.start(g,'zones');
 s.tick(500);s.show(g,'zones');s.tick(517);
 const f=s.show(g,'zones');
 assert.equal(f.tips.length,4);assert.equal(f.arcs.length,8);
 assert.ok(f.lines.length>=4&&f.lines.every(([x,y])=>x<0&&y===0));
 s.tick(1400);assert.deepEqual(s.show(g,'zones'),{drawn:1,tips:[],lines:[],arcs:[]});
});
test('reduced motion, removed parts and invalidated levels never get a glow',()=>{
 const g=zone(),s=scene(true);
 assert.equal(s.start(g,'zoneMap'),undefined);assert.equal(s.frames.size,0);
 const r=scene(),part={removed:true,request:{kind:'zones'},geometry:g.zones};
 assert.equal(r.start({parts:[part]},'tradeSketch'),undefined);
 const l={from:10,to:90,high:50,low:80};
 r.start(l,'levelAnchor');r.tick(700);
 assert.equal(r.show(l,'levelAnchor',false).tips.length,0);
});
for(const [kind,g,expected] of [
 ['regression',{from:5,to:105,start:60,end:120,width:10},[55,80]],
 ['swingChannel',{from:5,to:205,start:60,end:90},[105,75]],
 ['historicalRetest',{supply:{from:10,high:20,low:30},to:90},[50,20]],
 ['repeated',{support:{from:10,high:200,low:210}},[305,205]],
 ['levelAnchor',{from:10,to:90,points:[{price:10},{price:90}]},[50,50]],
 ['sessionLevels',{mode:'low',lowAt:20,low:200},[310,200]],
 ['opportunityBand',{bands:[{from:20,to:90,edge:110}]},[55,110]],
 ['timedWicks',{points:[{time:50},{time:70}],wickFib:{levels:[100]}},[60,100]]
])test(kind+' uses the visible chart coordinates for the tip',()=>{
 const s=scene();s.start(g,kind);s.tick(700);
 assert.deepEqual(s.show(g,kind==='timedWicks'?'wickFib':kind).tips[0],expected);
});
