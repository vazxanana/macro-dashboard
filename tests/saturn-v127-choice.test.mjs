import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const cmd="On NAS100 one hour, mark yesterday’s high and low, draw the latest demand zone, add EMA 20/50 and highlight crosses only when RSI 14 is above 50";
const approve='approve drawing';
function page(){
 const prices=Array.from({length:120},(_,i)=>100+Math.round(9*Math.sin(i/6)));
 const bars=[...prices,999].map((close,i)=>({time:Date.UTC(2026,1,1)/1000+i*3600,open:close,close,high:close+1,low:close-1}));
 bars[109].low=78;bars[115].high=125;
 bars[110].close=108;bars[110].high=109;
 bars[116].close=89;bars[116].low=88;
 const layers=[],state={market:'nas100',frame:'1h',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 chart:{timeScale:()=>({timeToCoordinate:t=>(t-bars[0].time)/3600})},
 series:{priceToCoordinate:p=>200-p,attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>{const steps=plan(q);assert.ok(steps,q);return tasks.run(steps,env)};
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text};
 return {bars,layers,state,cx,env,plan,ask,ok};
}
function paint(p){
 const ops=[],c={};for(const name of ['save','restore','beginPath','moveTo','lineTo','stroke','fillRect','fillText'])c[name]=(...a)=>ops.push([name,...a]);
 p.layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context:c,mediaSize:{width:400,height:300}})});
 return ops;
}

const either=cmd+' or 55';
test('alternate phrasing keeps all four parts of the drawing request',async()=>{
 for(const q of [
 "Please put yesterday’s high and low on this, draw demand, and only flag the 9 and 21 EMA cross if the 7 RSI is over 40.",
 "On the Nasdaq hourly, give me prior-day extremes, the newest zone of demand and 9/21 EMA crosses filtered by RSI(7) > 40.",
 "Could you show yesterday's range and the newest demand zone with EMA 9 and EMA 21 crossing while RSI 7 is above 40?"
 ]){
  const p=page();assert.match(await p.ok(q),/EMA 9 crosses either way vs EMA 21 AND Wilder RSI 7 above 40.*Previous UTC day high 125.*Latest demand 88/s);
  assert.equal(p.layers.length,0);
 }
});
test('retains the rest of the plan through threshold clarification and a wrong answer',async()=>{
 const p=page();
 assert.match((await p.ask(either)).text,/Which RSI threshold, 50 or 55/);
 assert.match(await p.ok('what did you keep?'),/demand, EMA 20.50, RSI 14 above/);
 assert.match((await p.ask('use 57')).text,/Choose 50 or 55/);
 assert.match(await p.ok('use the second threshold'),/RSI 14 above 55.*Latest demand 88/s);
 assert.equal(p.layers.length,0);await p.ok(approve);assert.equal(p.layers.length,1);
});
test('cancel and changed contexts retire the choice even if the original chart returns',async()=>{
 for(const op of ['cancel','panel','data','time','replay']){
  const p=page();await p.ask(either);const selected=p.plan('50');
  if(op==='cancel')await p.ok('cancel day plan');
  if(op==='panel')p.state.activeChart=1;
  if(op==='data')p.bars[112].high++;
  if(op==='time')p.env.now=()=>31000;
  if(op==='replay')p.cx.replay=()=>true;
  assert.equal((await tasks.run(selected,p.env)).ok,false,op);
  p.state.activeChart=2;p.cx.replay=()=>false;p.env.now=()=>1000;if(op==='data')p.bars[112].high--;
  assert.equal((await tasks.run(selected,p.env)).ok,false,op);
  assert.equal(p.layers.length,0);
 }
});
test('choosing a threshold cannot approve a drawing or replace a newer decision',async()=>{
 const p=page();await p.ask(either);const prior=p.plan('use 55');
 await p.ask(cmd+' or 62');assert.equal((await tasks.run(prior,p.env)).ok,false);
 assert.match(await p.ok('use 62'),/RSI 14 above 62/);
 assert.equal(p.layers.length,0);
});
test('compound approval and invalid thresholds cannot create an actionable choice',async()=>{
 for(const q of [either+' and approve drawing',cmd+' or 101',cmd+' or 50']){
  const p=page();assert.equal((await p.ask(q)).ok,false);
  assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
 }
});
