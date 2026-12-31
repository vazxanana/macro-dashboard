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
function grid(duplicate=false){
 const p=page(),focus=[],origin=page(),list=[origin.cx,p.cx];
 origin.state.market=duplicate?'nas100':'xau';
 Object.assign(p.state,{market:origin.state.market,activeChart:1});
 p.cx.market=()=> 'nas100';
 p.env.drawingChart=s=>list[s.activeChart-1];
 p.env.focusDayPanel=(n,cx,from,layout)=>{
  assert.equal(from,p.state.activeChart);assert.equal(layout,2);assert.equal(cx,list[n-1]);
  focus.push(n);Object.assign(p.state,{activeChart:n,market:cx.market(),frame:cx.interval()});return true;
 };
 return {...p,origin,focus,list};
}
const confirm='confirm panel focus',back='return to original chart panel';
test('focus, drawing and return are independent actions',async()=>{
 const p=grid();p.origin.layers.push('mine');
 assert.match(await p.ok(cmd),/on panel 2/);
 assert.match(await p.ok('review panel choice'),/confirm panel focus/);
 assert.deepEqual(p.focus,[]);
 assert.match(await p.ok(confirm),/Previous UTC day high 125/);
 assert.deepEqual(p.focus,[2]);assert.equal(p.layers.length,0);
 assert.equal((await p.ask(back)).ok,false);
 await p.ok(approve);assert.equal(p.layers.length,1);
 await p.ok(back);assert.deepEqual(p.focus,[2,1]);assert.equal(p.layers.length,1);
 assert.deepEqual(p.origin.layers,['mine']);
});
test('duplicate targets require explicit choice and confirmation',async()=>{
 const p=grid(true);assert.match(await p.ok(cmd),/panels 1, 2/);
 await p.ok(confirm);assert.equal((await p.ask('choose panel 3')).ok,false);
 await p.ok('choose panel 2');assert.deepEqual(p.focus,[]);
 await p.ok(confirm);assert.deepEqual(p.focus,[2]);assert.equal(p.layers.length,0);
});
test('choosing current panel does not refocus',async()=>{
 const p=grid(true);await p.ok(cmd);await p.ok('choose panel 1');
 await p.ok(confirm);await p.ok(approve);assert.deepEqual(p.focus,[]);assert.equal(p.origin.layers.length,1);
});
for(const [what,change] of Object.entries({
 expired:p=>p.env.now=()=>31000,clock:p=>p.env.now=()=>0,
 replay:p=>p.cx.replay=()=>true,hidden:p=>p.cx.visible=()=>false,
 replaced:p=>p.list[1]={...p.cx},source:p=>p.origin.bars[40].high++,
 destination:p=>p.bars[40].low--,timezone:p=>p.cx.TZ++,layout:p=>p.state.layout=3,
 market:p=>p.cx.market=()=>'gbp',focus:p=>p.state.activeChart=2,
 unverified:p=>p.env.focusDayPanel=()=>true,refused:p=>p.env.focusDayPanel=()=>false
}))test('stop on '+what,async()=>{
 const p=grid();await p.ok(cmd);change(p);
 assert.equal((await p.ask(confirm)).ok,false);assert.deepEqual(p.focus,[]);assert.equal(p.layers.length,0);
});
test('an expired queued approval cannot follow cancellation',async()=>{
 const p=grid();await p.ok(cmd);const steps=p.plan(confirm);
 await p.ok('cancel panel choice');assert.equal((await tasks.run(steps,p.env)).ok,false);assert.deepEqual(p.focus,[]);
});
test('question cannot authorize focus',async()=>{
 const p=grid();await p.ok(cmd);assert.equal((await p.ask(confirm+'?')).ok,false);assert.deepEqual(p.focus,[]);
});
test('missing target never reconfigures another chart',async()=>{
 const p=grid();p.cx.visible=()=>false;p.env.chart=()=>assert.fail();
 assert.equal((await p.ask(cmd)).ok,false);assert.deepEqual(p.focus,[]);
});
test('return expires independently',async()=>{
 const p=grid();await p.ok(cmd);await p.ok(confirm);await p.ok(approve);p.env.now=()=>301000;
 assert.equal((await p.ask(back)).ok,false);assert.deepEqual(p.focus,[2]);
});

test('queued focus cannot be redirected to a later selection',async()=>{
 const p=grid(true);await p.ok(cmd);await p.ok('choose panel 2');const steps=p.plan(confirm);
 await p.ok('choose panel 1');assert.equal((await tasks.run(steps,p.env)).ok,false);
 assert.deepEqual(p.focus,[]);await p.ok(confirm);assert.deepEqual(p.focus,[]);
});
test('a change during focus prevents the preview',async()=>{
 const p=grid(),move=p.env.focusDayPanel;
 p.env.focusDayPanel=(...a)=>{move(...a);p.bars[40].low--;return true};
 await p.ok(cmd);assert.equal((await p.ask(confirm)).ok,false);
 assert.deepEqual(p.focus,[2]);assert.equal(p.layers.length,0);await p.ok(back);
});
test('return cannot select a replacement panel',async()=>{
 const p=grid();await p.ok(cmd);await p.ok(confirm);await p.ok(approve);
 p.list[0]={...p.origin.cx};assert.equal((await p.ask(back)).ok,false);assert.deepEqual(p.focus,[2]);
});
test('threshold choice follows panel confirmation and stays bound to target',async()=>{
 const p=grid(true);await p.ok(cmd.replace('above 50','above 40 or 55'));
 await p.ok('choose panel 2');const choice=await p.ask(confirm);assert.equal(choice.ok,false);assert.match(choice.text,/Which RSI threshold, 40 or 55/);
 assert.match(await p.ok('55'),/RSI 14 above 55/);await p.ok(approve);
 assert.equal(p.layers.length,1);assert.equal(p.origin.layers.length,0);
});
