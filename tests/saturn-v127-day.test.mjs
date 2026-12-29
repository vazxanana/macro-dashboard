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

test('one preview combines the prior UTC day, most recent demand and EMA/RSI rule',async()=>{
 const p=page(),s=await p.ok(cmd);
 assert.match(s,/EMA 20 .*EMA 50.*RSI 14 above 50/);
 assert.match(s,/Previous UTC day high 125 .*low 78.*Latest demand 88 to 89 .*confirmed by close 107/);
 assert.equal(p.layers.length,0);
});
test('single approval draws all pieces and undo preserves a user layer',async()=>{
 const p=page(),original={};p.layers.push(original);
 await p.ok(cmd);await p.ok(approve);assert.equal(p.layers.length,2);
 const ops=paint(p),labels=ops.filter(a=>a[0]==='fillText').map(a=>a[1]);
 for(const token of ['Prior UTC high 125','Prior UTC low 78','demand'])assert.ok(labels.includes(token),labels.join(','));
 assert.ok(labels.some(x=>x.includes('RSI')));
 await p.ok('undo Saturn drawing');assert.deepEqual(p.layers,[original]);
});
test('change the slower average without losing zone, then revise only zone side',async()=>{
 const p=page();await p.ok(cmd);
 assert.match(await p.ok('just change the slow one to 55'),/EMA 20 .*EMA 55.*latest demand/i);
 assert.match(await p.ok('use supply instead'),/EMA 55.*Latest supply.*125/s);
 assert.match(await p.ok('undo composite edit'),/EMA 55.*latest demand/i);
});
test('changing panels or correcting prior extremes disarms the queued plan',async()=>{
 for(const change of [p=>p.state.activeChart=1,p=>p.bars[115].high++]){
  const p=page();await p.ok(cmd);const queued=p.plan(approve);change(p);
  assert.equal((await tasks.run(queued,p.env)).ok,false);assert.equal(p.layers.length,0);
 }
});
test('market mismatch and trailing action cannot become a partial chart command',async()=>{
 for(const q of [cmd.replace('NAS100','XAU'),cmd+' then buy',cmd.replace('one hour','4h')]){
  const p=page();assert.equal((await p.ask(q)).ok,false);assert.equal(p.layers.length,0);
 }
});
test('the forming wick cannot replace yesterday and an incomplete day cannot be substituted',async()=>{
 const p=page();p.bars.at(-1).high=5000;
 assert.match(await p.ok(cmd),/Previous UTC day high 125/);
 const b=page();b.bars.at(-1).time+=3600;
 assert.match((await b.ask(cmd)).text,/complete previous UTC day/);
});

test('question cannot apply the preview',async()=>{
 const p=page();await p.ok(cmd);
 assert.equal((await p.ask('approve drawing?')).ok,false);assert.equal(p.layers.length,0);
});
test('failed revision blocks even previously queued approval until recovered',async()=>{
 const p=page();await p.ok(cmd);const queued=p.plan(approve);
 assert.equal((await p.ask('change the slow one to 20')).ok,false);
 assert.equal((await tasks.run(queued,p.env)).ok,false);
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
 await p.ok('discard composite correction');await p.ok(approve);assert.equal(p.layers.length,1);
});

test('a shorthand multi-study request cannot degrade into a single high/low action',async()=>{
 const p=page(),s=await p.ok('Show prior day extremes, newest demand and EMA20 versus EMA50 crossings where RSI14 exceeds 50');
 assert.match(s,/EMA 20 .*EMA 50 .*RSI 14 above 50.*Latest demand 88/s);
 assert.equal(p.layers.length,0);
});
test('spoken threshold and named index bind to the same chart',async()=>{
 const p=page(),s=await p.ok("On Nasdaq 100 hourly, draw yesterday's levels and demand, add the 20 and 50 EMAs, flag crosses with RSI 14 over fifty");
 assert.match(s,/RSI 14 above 50.*nas100 1h/s);
 assert.equal(p.layers.length,0);
});
test('ambiguous threshold blocks the whole compound request',async()=>{
 const p=page(),r=await p.ask(cmd+' or 60');
 assert.equal(r.ok,false);assert.equal(p.layers.length,0);
 assert.equal((await p.ask(approve)).ok,false);
});

for(const offset of [-5*3600,19800,14*3600,-12600])test('display offset '+offset+' keeps UTC evidence and drawing coordinates stable',async()=>{
 const p=page(),utc=page();
 p.cx.TZ=offset;for(const b of p.bars)b.time+=offset;
 const baseline=await utc.ok(cmd),shifted=await p.ok(cmd);
 assert.equal(shifted,baseline);
 assert.match(shifted,/high 125 at 2026-02-05 19:00:00 UTC, low 78 at 2026-02-05 13:00:00 UTC/);
 for(const q of ['explain composite bar latest','compare composite with threshold 65'])
  assert.equal(await p.ok(q),await utc.ok(q));
 await p.ok(approve);await utc.ok(approve);
 assert.equal(await p.ok('explain composite bar latest'),await utc.ok('explain composite bar latest'));
 assert.deepEqual(paint(p),paint(utc));
});
test('timezone changes invalidate an existing drawing approval',async()=>{
 const p=page();await p.ok(cmd);p.cx.TZ=3600;
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
});
