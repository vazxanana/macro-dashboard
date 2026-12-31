import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const cmd='preview a custom SMA 2 minus SMA 3 on close with SMA 2 signal';
const marks='mark spread signal crossings';
function page(prices=[10,10,10,12,14,12,10,12,14]){
 const bars=[...prices,999].map((close,i)=>({time:1700000000+i*60,open:10,close,low:5,high:Math.max(20,close)}));
 const layers=[],state={market:'xau',frame:'1m',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 chart:{timeScale:()=>({timeToCoordinate:t=>(t-bars[0].time)/60})},
 series:{priceToCoordinate:p=>200-p,attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>{const steps=plan(q);assert.ok(steps,q);return tasks.run(steps,env)};
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text};
 return {bars,layers,state,cx,env,plan,ask,ok};
}
const pair='create a custom volatility envelope using EMA 3 plus or minus 1.5 times ATR 3 on close',approve='approve drawing';
function study(xs=[100,100,100,110,110,110]){
 const p=page(xs);
 for(const b of p.bars.slice(0,-1))Object.assign(b,{open:b.close,high:b.close+1,low:b.close-1});
 return p;
}
function paint(p){
 const ops=[],c={};for(const name of ['save','restore','beginPath','moveTo','lineTo','stroke','fillRect','fillText'])c[name]=(...a)=>ops.push([name,...a]);
 p.layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context:c,mediaSize:{width:400,height:300}})});
 return ops;
}

test('band position uses the last completed close without replacing the preview',async()=>{
 const p=study();await p.ok(pair);const queued=p.plan(approve);
 assert.match(await p.ok('which band is closer?'),/Completed close 110.*Upper 113.75.*3.75 below.*Lower 103.75.*6.25 above.*62.5%.*Upper band is closer/);
 assert.equal(p.layers.length,0);assert.ok((await tasks.run(queued,p.env)).ok);
});
test('outside close retains its distance past the edge',async()=>{
 const p=study();await p.ok(pair);await p.ok('set multiplier to 0.15');
 assert.match(await p.ok('where is the close in the envelope?'),/0.75 above.*175%/);
});
test('a midline tie and a zero width have distinct explanations',async()=>{
 const p=study([100,100,100,100]);await p.ok(pair);
 assert.match(await p.ok('how far from the bands'),/50%.*Equally far/);
 const f=study([100,100,100,100]);for(const b of f.bars.slice(0,-1))b.low=b.high=100;
 await f.ok(pair);assert.match(await f.ok('which band is closer'),/bands coincide.*No percentage/);
});
