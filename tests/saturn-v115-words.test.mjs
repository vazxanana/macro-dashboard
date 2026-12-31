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
const pair='create a custom DEMA 2 vs TEMA 3 on close and mark exact crosses',approve='approve drawing';
function paint(p){
 const ops=[],c={};for(const name of ['save','restore','beginPath','moveTo','lineTo','stroke','fillRect','fillText'])c[name]=(...a)=>ops.push([name,...a]);
 p.layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context:c,mediaSize:{width:400,height:300}})});
 return ops;
}

test('spelled methods and spoken periods retain actual preview, never approve',async()=>{
 const p=page();
 assert.match(await p.ok('Could you please compare D E M A two versus T E M A three on close and mark exact crosses?'),/DEMA 2 minus TEMA 3.*0.028817301097/);
 assert.equal(p.layers.length,0);
 assert.match(await p.ok('change the first line to double E M A three'),/DEMA 3 minus TEMA 3/);
 assert.equal(p.layers.length,0);
});
test('hundred connector stays in the period, separate and divides two methods',async()=>{
 const p=page(Array.from({length:300},(_,i)=>100+i%13));
 assert.match(await p.ok('Saturn, draw double EMA one hundred and five and triple EMA twenty-one'),/DEMA 105 minus TEMA 21/);
});
test('alternative periods or a second command cannot attach layers',async()=>{
 for(const s of ['compare D E M A two or three versus T E M A three','compare D E M A two and T E M A three and approve drawing']){
  const p=page();const action=p.plan(s);
  if(action)assert.doesNotMatch((await tasks.run(action,p.env)).text,/Average overlay preview/);
  assert.equal(p.layers.length,0);
 }
});

import {talk35} from './helpers/talk.mjs';
test('Talk forwards a spelled indicator and explains the preview before any drawing',async t=>{
 const p=page(),heard=[],commands=[];
 const s=await talk35(false,{speechChart:()=>p.state,chartState:()=>p.state,frameSize:320,
 receipt:async q=>{commands.push(q);const plan=p.plan(q);return plan?tasks.run(plan,p.env):{text:'Not understood.'};},
 player:{quiet(){},aloud(text,done){heard.push(text);done(true);return true;}}});
 t.after(()=>s.live.dispose());
 await s.voice('Could you compare D E M A two versus T E M A three on close and mark exact crosses');
 assert.match(heard.join(' '),/average overlay preview/i,JSON.stringify({commands,heard}));
 assert.match(heard.join(' '),/double E M A 2 versus triple E M A 3.*1 cross, latest up.*approve drawing or cancel overlay/i);
 assert.ok(heard.join(' ').split(/\s+/).length<40);
 assert.equal(p.layers.length,0);
});
