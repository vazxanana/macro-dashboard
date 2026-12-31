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

const confirm='confirm chart switch',resume='resume chart plan',cancel='cancel chart switch';
function source(){
 const p=page();Object.assign(p.state,{market:'xau',frame:'15m',layout:1,activeChart:1,indicators:[]});
 p.env.onDesk=()=>true;
 p.calls=[];
 const original=p.bars.map(b=>({...b,open:b.open+20,high:b.high+20,low:b.low+20,close:b.close+20}));
 p.cx.bars=()=>original;
 p.load=()=>{p.cx.bars=()=>p.bars;p.state.ready=true;};
 p.env.chart=async(k,tf)=>{p.calls.push([k,tf]);p.state.market=k;p.state.frame=tf;if(!p.wait)p.load();};
 return p;
}
test('verified switch prepares the full recipe without applying the drawing',async()=>{
 const p=source();assert.match(await p.ok(cmd),/from xau 15m to nas100 1h.*Drawing approval is separate/);
 assert.equal(p.calls.length,0);
 assert.match(await p.ok(confirm),/Previous UTC day high 125.*Latest demand/);
 assert.deepEqual(p.calls,[['nas100','1h']]);assert.equal(p.layers.length,0);
 await p.ok(approve);assert.equal(p.layers.length,1);await p.ok('undo Saturn drawing');assert.equal(p.layers.length,0);
});
test('a label change alone waits for verified prices and never dispatches twice',async()=>{
 const p=source();p.wait=true;await p.ok(cmd);
 assert.match((await p.ask(confirm)).text,/not verified/);
 assert.match((await p.ask(confirm)).text,/already requested/);assert.equal(p.calls.length,1);
 p.load();assert.match(await p.ok(resume),/Composite preview/);assert.equal(p.calls.length,1);
});
test('new data must land on the requested panel and interval',async()=>{
 for(const bad of [{market:'xau'},{frame:'5m'},{activeChart:2}]){
  const p=source(),load=p.env.chart;
  p.env.chart=async(...args)=>{await load(...args);Object.assign(p.state,bad)};
  await p.ok(cmd);assert.equal((await p.ask(confirm)).ok,false);
  assert.equal(p.layers.length,0);
 }
});
test('a cancelled plan rejects even a precomputed switch',async()=>{
 const p=source();await p.ok(cmd);const step=p.plan(confirm);
 await p.ok(cancel);assert.equal((await tasks.run(step,p.env)).ok,false);assert.equal(p.calls.length,0);
});
test('a changed source and timeout both disarm switching',async()=>{
 for(const change of [p=>p.state.indicators.push('EMA 7'),p=>p.env.now=()=>31001,p=>p.cx.replay=()=>true]){
  const p=source();await p.ok(cmd);change(p);
  assert.equal((await p.ask(confirm)).ok,false);assert.equal(p.calls.length,0);
 }
});
test('a question does not confirm a chart change',async()=>{
 const p=source();await p.ok(cmd);assert.equal((await p.ask(confirm+'?')).ok,false);assert.equal(p.calls.length,0);
});
test('duplicate clicks and cancellation during a late response cannot arm a drawing',async()=>{
 const p=source();let finish;
 const load=p.env.chart;
 p.env.chart=async(...args)=>{await load(...args);await new Promise(r=>{finish=r})};
 await p.ok(cmd);const switching=p.ask(confirm);await new Promise(r=>setImmediate(r));
 assert.equal((await p.ask(confirm)).ok,false);
 await p.ok(cancel);finish();assert.equal((await switching).ok,false);
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.calls.length,1);
});
test('closed threshold choice still required after chart navigation',async()=>{
 const p=source();await p.ok(cmd+' or 55');
 assert.match((await p.ask(confirm)).text,/Which RSI threshold/);
 assert.match(await p.ok('55'),/RSI 14 above 55/);
 assert.equal(p.layers.length,0);
});
test('a bad study never moves the user',async()=>{
 const p=source();assert.equal((await p.ask(cmd.replace('20/50','20/20'))).ok,false);assert.equal(p.calls.length,0);
});

test('a late candle on the original market invalidates a queued switch',async()=>{
 const p=source();await p.ok(cmd);p.cx.bars()[99].high++;
 assert.equal((await p.ask(confirm)).ok,false);assert.equal(p.calls.length,0);
});
test('a single correction or rollover on the old feed cannot pass as a loaded market',async()=>{
 const p=source();p.wait=true;await p.ok(cmd);await p.ask(confirm);
 const old=p.cx.bars();old[119].low--;assert.equal((await p.ask(resume)).ok,false);
 old.push({...old.at(-1),time:old.at(-1).time+3600});assert.equal((await p.ask(resume)).ok,false);
 p.load();assert.match(await p.ok(resume),/Latest demand 88/);
});
