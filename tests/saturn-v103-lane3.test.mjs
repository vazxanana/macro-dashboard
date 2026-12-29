import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const cmd='show a custom 2-period moving average of RSI 2 on close';
function page(prices=[10,12,10,12,10,12]){
 const bars=[...prices,999].map((close,i)=>({time:1700000000+i*60,open:10,close,low:5,high:Math.max(20,close)}));
 const layers=[],state={market:'xau',frame:'1m',ready:true,activeChart:2,layout:2};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
 series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>{const steps=plan(q);assert.ok(steps,q);return tasks.run(steps,env)};
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text};
 return {bars,layers,state,cx,env,plan,ask,ok};
}
async function saved(){
 const p=page();await p.ok(cmd);await p.ok('save smoothed RSI as Morning Fast');return p;
}
test('saved settings omit chart data and keep display case',async()=>{
 const p=await saved();
 const info=await p.ok('inspect RSI preset morning fast');
 assert.match(info,/Morning Fast .*SMA 2 of Wilder RSI 2 on close.*Page session/);
 assert.doesNotMatch(info,/xau|68.75|2023|panel 2/);
});
test('detached recipe survives changes and stopping the discussion',async()=>{
 const p=await saved();await p.ok('use EMA 3');await p.ok('use high');await p.ok('stop smoothed RSI');
 assert.match(await p.ok('apply smoothed RSI preset MORNING FAST'),/SMA 2 of Wilder RSI 2 on close.*average 53.125/);
 assert.equal(p.layers.length,0);
});
test('apply recomputes on current panel with fresh completed prices',async()=>{
 const p=await saved();p.state.activeChart=1;p.state.market='eur';p.bars.at(-2).close=10;
 p.env.now=()=>120000;
 assert.match(await p.ok('load RSI preset Morning Fast'),/eur 1m .*panel 1.*average 37.5/);
});
test('named save supports weighted smoothing and composite source',async()=>{
 const p=page();await p.ok('WMA 3 of RSI 2 on typical price');
 await p.ok('save RSI preset Mid-3');
 assert.match(await p.ok('show RSI preset Mid-3'),/WMA 3 of Wilder RSI 2 on hlc3/);
});
test('case-insensitive collision cannot overwrite existing settings',async()=>{
 const p=await saved();await p.ok('use EMA 3');
 assert.equal((await p.ask('save RSI as morning   fast')).ok,false);
 assert.match(await p.ok('list RSI presets'),/1\/5.*Morning Fast .*SMA 2/);
});
test('rename preserves settings and rejects collisions',async()=>{
 const p=await saved();await p.ok('save RSI as Slow');await p.ok('rename RSI preset Slow to Afternoon');
 assert.equal((await p.ask('inspect RSI preset Slow')).ok,false);
 assert.equal((await p.ask('rename RSI preset Afternoon to MORNING FAST')).ok,false);
 assert.match(await p.ok('list my RSI presets'),/2\/5.*Morning Fast.*Afternoon.*SMA 2/);
});
test('delete affects only one saved name and leaves active study intact',async()=>{
 const p=await saved();await p.ok('save RSI as Other');await p.ok('delete RSI preset morning fast');
 assert.equal((await p.ask('apply RSI preset Morning Fast')).ok,false);
 assert.match(await p.ok('list RSI presets'),/1\/5.*Other/);
 assert.match(await p.ok('show RSI settings'),/average 53.125/);
});
test('limit is five, deletion frees a slot',async()=>{
 const p=await saved();
 for(const n of ['A','B','C','D'])await p.ok('save RSI as '+n);
 assert.equal((await p.ask('save RSI as E')).ok,false);
 await p.ok('forget RSI preset D');await p.ok('save RSI as E');assert.match(await p.ok('list RSI presets'),/5\/5/);
});
test('reject script-like, compound, wildcard, reserved and long names',async()=>{
 const p=await saved();
 for(const name of ['x();','__proto__','*','All','A then delete RSI preset Morning Fast','a'.repeat(33)])
  assert.equal((await p.ask('save RSI as '+name)).ok,false,name);
 assert.match(await p.ok('list RSI presets'),/1\/5/);
});
test('queued rename and apply cannot retarget replaced recipes',async()=>{
 const p=await saved();const rename=p.plan('rename RSI preset Morning Fast to New'),apply=p.plan('apply RSI preset Morning Fast');
 await p.ok('delete RSI preset Morning Fast');await p.ok('use EMA 2');await p.ok('save RSI as Morning Fast');
 for(const s of [rename,apply])assert.equal((await tasks.run(s,p.env)).ok,false);
 assert.match(await p.ok('show RSI preset Morning Fast'),/EMA 2/);
});
test('queued application stays tied to its intended chart and page',async()=>{
 const p=await saved(),other=await saved(),step=p.plan('apply RSI preset Morning Fast');
 assert.equal((await tasks.run(step,other.env)).ok,false);
 p.state.activeChart=1;assert.equal((await tasks.run(step,p.env)).ok,false);
});
test('page isolation and chart cleanup clear recipes, discussion and stale commands',async()=>{
 const p=await saved(),other=page(),queued=p.plan('apply RSI preset Morning Fast');
 assert.match(await other.ok('list RSI presets'),/No named/);
 tasks.clearDrawings(p.env);
 assert.match(await p.ok('list RSI presets'),/No named/);
 assert.equal((await tasks.run(queued,p.env)).ok,false);assert.equal((await p.ask('save RSI as Ghost')).ok,false);
});
test('missing, stale and changed discussions cannot be saved',async()=>{
 const p=page();assert.equal((await p.ask('save RSI as First')).ok,false);
 await p.ok(cmd);const step=p.plan('save RSI as First');await p.ok('use EMA 2');
 assert.equal((await tasks.run(step,p.env)).ok,false);
 p.bars[1].close=11;assert.equal((await p.ask('save RSI as First')).ok,false);
 await p.ok('refresh smoothed RSI');p.env.now=()=>61000;assert.equal((await p.ask('save RSI as First')).ok,false);
});
test('short sample rejects application without displacing current analysis',async()=>{
 const p=page(Array.from({length:40},(_,i)=>10+i%3));await p.ok('show smoothed RSI');await p.ok('save RSI as Long');
 p.bars.splice(0,34);await p.ok(cmd);
 assert.match((await p.ask('apply RSI preset Long')).text,/Need 23 completed/);
 assert.match(await p.ok('show RSI settings'),/SMA 2 of Wilder RSI 2/);
});
test('preset application leaves an unrelated chart approval intact',async()=>{
 const p=page(Array.from({length:45},(_,i)=>10+i%3));
 await p.ok(cmd);await p.ok('save RSI as A Fast Study');
 await p.ok('add a custom EMA 20 on high');await p.ok('use RSI preset A Fast Study');
 assert.equal(p.layers.length,0);await p.ok('approve drawing');assert.equal(p.layers.length,1);
});
