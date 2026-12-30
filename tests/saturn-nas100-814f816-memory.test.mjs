import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const adapter=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8')
  .split('sessionDrawingBrain:')[1].split(',\n')[0];
const enable='enable session drawing memory',preview='preview my usual session drawing';
const explain='explain my usual session drawing',box='draw previous session box',approve='approve drawing';
function fixture(){
 const disk=new Map(),layers=[],store=()=>({getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)});
 let time=new Date(2026,2,10,12).getTime();
 const now=()=>time,brain=tasks.brain('owner',store,store,now);
 const ctx={identityReady:true,disposed:false,who:{u:'owner'},brain,coach:{isPaused:()=>false}};
 const end=Date.parse('2026-03-10T21:00:00Z')/1000;
 const bars=Array.from({length:300},(_,i)=>({time:end-(299-i)*1800,open:100,high:123,low:98,close:102}));
 const state={market:'nas100',frame:'30m',layout:1,activeChart:1,ready:true};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,bars:()=>bars,replay:()=>false,
  chart:{timeScale:()=>({timeToCoordinate:t=>t})},series:{priceToCoordinate:p=>p,
   attachPrimitive:x=>layers.push(x),detachPrimitive:x=>layers.splice(layers.indexOf(x),1)}};
 let env={now,chartState:()=>state,drawingChart:()=>cx,sessionDrawingBrain:runInNewContext(adapter,ctx)};
 async function ask(q){
  const steps=tasks.planContext(q,env);
  assert.ok(steps,q);
  const r=await tasks.run(steps,env);
  return {...r,hint:r.ok&&env.sessionDrawingBrain()?.observe(steps,r)};
 }
 async function ok(q){const r=await ask(q);assert.ok(r.ok,q+' / '+r.text);return r}
 const draw=async(q=box)=>{env={...env};layers.length=0;await ok(q);return ok(approve)};
 const next=(days=1)=>{const d=new Date(time);d.setDate(d.getDate()+days);time=d.getTime()};
 async function train(){
  await ok(enable);
  for(let i=0;i<3;i++){if(i)next();const r=await draw();if(i<2)assert.equal(r.hint,undefined);else assert.match(r.hint,/preview my usual/)}
 }
 brain.respond('learn my habits');
 return {ask,ok,draw,train,next,ctx,brain,bars,layers,state,cx,disk,get env(){return env},advance:n=>time+=n};
}
test('three local dates, silent hint only once, private explanation and fresh preview',async()=>{
 const p=fixture();
 await p.train();
 assert.equal((await p.draw()).hint,undefined);
 const why=await p.ok(explain);
 assert.equal(why.private,true);
 assert.match(why.text,/2026-03-10, 2026-03-11, 2026-03-12/);
 p.bars.forEach(b=>b.high=175);
 assert.match((await p.ok(preview)).text,/175/);
 assert.equal(p.layers.length,1);
 assert.equal((await p.ask('approve drawing?')).ok,false);
 assert.equal((await tasks.run([{do:'chartDrawing',kind:'approve'}],p.env)).ok,false);
 assert.equal(p.layers.length,1);
 await p.ok(approve);assert.equal(p.layers.length,2);
 assert.doesNotMatch([...p.disk.values()].join(''),/"high":175|sessionSpec|stamp/);
});
test('opt-in, same date repeats and different recipes never supply missing dates',async()=>{
 const p=fixture();
 await p.draw();p.next();await p.ok(enable);
 await p.draw();await p.draw();p.next();await p.draw('preview latest completed session box');
 p.next();await p.draw('preview previous session levels');p.next();await p.draw();
 assert.equal((await p.ask(preview)).ok,false);
});
test('failed attachment, stale approval, and cancelled previews teach nothing',async()=>{
 const p=fixture();await p.ok(enable);await p.draw();p.next();await p.draw();p.next();
 await p.ok(box);await p.ok('cancel session preview');
 await p.ok(box);p.advance(30000);assert.equal((await p.ask(approve)).ok,false);
 if(tasks.planContext('cancel session preview',p.env))await p.ask('cancel session preview');
 await p.ok(box);p.cx.series.attachPrimitive=()=>{throw Error()};
 assert.equal((await p.ask(approve)).ok,false);assert.equal((await p.ask(explain)).ok,false);
});
test('identity, pause, exclusions, correction, forgetting and expiry are checked on use',async()=>{
 const p=fixture();await p.train();
 for(const [key,value] of Object.entries({identityReady:false,disposed:true,who:{u:'guest'},coach:{isPaused:()=>true}})){
  const old=p.ctx[key];p.ctx[key]=value;assert.equal((await p.ask(explain)).ok,false);p.ctx[key]=old;
 }
 await p.ok('pause session drawing memory');assert.equal((await p.ask(preview)).ok,false);await p.ok('resume session drawing memory');
 p.brain.respond('exclude nas100 from chart learning');assert.equal((await p.ask(explain)).ok,false);
 p.brain.respond('include nas100 in chart learning');await p.ok(explain);
 await p.ok('correct my usual session drawing');assert.equal((await p.ask(explain)).ok,false);
 await p.train();p.next(28);assert.equal((await p.ask(preview)).ok,false);
 await p.ok('forget my usual session drawing');assert.doesNotMatch([...p.disk.values()].join(''),/sessionDrawings/);
});
test('pause during attachment rolls back a usual overlay and suppresses learning',async()=>{
 const p=fixture();await p.train();p.next();await p.ok(preview);
 const attach=p.cx.series.attachPrimitive;
 p.cx.series.attachPrimitive=x=>{attach(x);p.ctx.coach.isPaused=()=>true};
 assert.equal((await p.ask(approve)).ok,false);
 assert.equal(p.layers.length,1);
 p.ctx.coach.isPaused=()=>false;
 assert.doesNotMatch((await p.ok(explain)).text,/2026-03-13/);
});
test('global learning controls, forgotten market, wrong frame and failed reads',async()=>{
 const p=fixture();await p.train();
 p.state.frame='15m';assert.equal((await p.ask(preview)).ok,false);p.state.frame='30m';
 p.brain.respond('pause learning');assert.equal((await p.ask(explain)).ok,false);
 p.brain.respond('resume learning');await p.ok(explain);
 p.brain.respond('forget nas100 from chart learning');assert.equal((await p.ask(explain)).ok,false);
 await p.train();p.brain.respond('forget habits');assert.equal((await p.ask(explain)).ok,false);
 p.disk.set('aureum.saturn.learning.v2:owner','{');
 assert.equal((await p.ask(enable)).ok,false);
});
test('only the edited, approved recipe counts across local midnight and reload',async()=>{
 const p=fixture();await p.ok(enable);
 for(let i=0;i<3;i++){
  if(i)p.next();
  await p.ok(box);await p.ok('make it high');await p.ok(approve);
  await p.ok('undo Saturn drawing');
 }
 const store=()=>({getItem:k=>p.disk.get(k)??null});
 p.ctx.brain=tasks.brain('owner',store,store,p.env.now);
 assert.match((await p.ok(explain)).text,/high only/);
 assert.match((await p.ok(preview)).text,/high only/);
 assert.equal(p.layers.length,0);
});
test('two minutes around local midnight count separately, repeated approvals that afternoon do not',async()=>{
 const p=fixture();await p.ok(enable);p.advance(12*3600000-60000);await p.draw();
 p.advance(120000);await p.draw();p.advance(14*3600000);await p.draw();
 assert.equal((await p.ask(explain)).ok,false);
 p.next();assert.match((await p.draw()).hint,/three local dates/);
});
test('a paused or forgotten usual preview cannot be reviewed, edited or approved',async()=>{
 const p=fixture();await p.train();await p.ok(preview);
 await p.ok('forget my usual session drawing');
 for(const q of ['review session preview','make it high',approve])assert.equal((await p.ask(q)).ok,false);
 assert.equal(p.layers.length,1);
});
test('a normal drawing remains usable while paused and supplies no approval evidence',async()=>{
 const p=fixture();await p.ok(enable);await p.draw();p.next();await p.draw();p.next();
 p.ctx.coach.isPaused=()=>true;await p.draw();p.ctx.coach.isPaused=()=>false;
 assert.equal((await p.ask(explain)).ok,false);
 assert.match((await p.draw()).hint,/three local dates/);
});
