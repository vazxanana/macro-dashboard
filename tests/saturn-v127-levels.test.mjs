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
 const ops=[],c={};for(const name of ['save','restore','beginPath','moveTo','lineTo','stroke','strokeRect','fillRect','fillText'])c[name]=(...a)=>ops.push([name,...a]);
 p.layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context:c,mediaSize:{width:400,height:300}})});
 return ops;
}


function data(day='2026-03-10',offset=0){
 const p=page();p.state.frame='30m';p.cx.TZ=offset;
 const live=Date.parse(day+'T21:00:00Z')/1000+offset;
 p.bars.forEach((b,i)=>b.time=live-(120-i)*1800);
 for(let i=121;i<300;i++)p.bars.unshift({time:live-i*1800,open:100,close:100,high:101,low:99});
 return p;
}

const levels='mark the previous Nasdaq session high and low',box='draw a box around the previous regular session';
test('standalone preview and approval draw two horizontal levels without indicators',async()=>{
 const p=data();p.layers.push('mine');
 assert.match(await p.ok(levels),/Session preview.*2026-03-09.*high.*low/);assert.equal(p.layers.length,1);
 await p.ok(approve);assert.equal(p.layers.length,2);
 const ops=paint(p),labels=ops.filter(a=>a[0]==='fillText').map(a=>a[1]);
 assert.equal(ops.filter(a=>a[0]==='lineTo').length,2);
 assert.match(labels[0],/Nasdaq high/);assert.match(labels[1],/Nasdaq low/);
 await p.ok('undo Saturn drawing');assert.deepEqual(p.layers,['mine']);
});
test('session box uses only completed cash bars and preserves chart offset',async()=>{
 const p=data('2026-11-30',19800);assert.match(await p.ok(box),/early close.*7 bars/);
 await p.ok(approve);const ops=paint(p);
 const rect=ops.find(a=>a[0]==='strokeRect');assert.equal(rect[3],3.5);
 assert.equal(ops.filter(a=>a[0]==='lineTo').length,0);
});
test('session preview edit history and single-edge drawing',async()=>{
 const p=data();await p.ok(levels);const queued=p.plan(approve);
 await p.ok('make it a box');await p.ok('switch to latest completed session');
 assert.match(await p.ok('review session preview'),/2026-03-10.*Session box/);
 assert.match(await p.ok('undo session edit'),/2026-03-09.*Session box/);
 await p.ok('show just the low');
 assert.equal((await tasks.run(queued,p.env)).ok,false);
 await p.ok(approve);const labels=paint(p).filter(a=>a[0]==='fillText');
 assert.equal(labels.length,1);assert.match(labels[0][1],/Nasdaq low/);
});
test('question is read only',async()=>{
 const p=data();assert.match(await p.ok('what were the previous session highs and lows?'),/No change made/);
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
});
test('approval question never authorizes a session',async()=>{
 const p=data();await p.ok(levels);assert.equal((await p.ask(approve+'?')).ok,false);assert.equal(p.layers.length,0);
});
test('cancel invalidates captured approval',async()=>{
 const p=data();await p.ok(box);const plan=p.plan(approve);await p.ok('cancel session preview');
 assert.equal((await tasks.run(plan,p.env)).ok,false);assert.equal(p.layers.length,0);
});
for(const [what,change] of Object.entries({
 time:p=>p.env.now=()=>31000,clock:p=>p.env.now=()=>0,correction:p=>p.bars.at(-60).high++,
 offset:p=>p.cx.TZ=3600,replay:p=>p.cx.replay=()=>true,hidden:p=>p.cx.visible=()=>false,
 panel:p=>p.state.activeChart=1,market:p=>p.state.market='xau',interval:p=>p.state.frame='15m'
}))test('reject stale session approval after '+what,async()=>{
 const p=data();await p.ok(levels);change(p);
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
});
test('session redraw checks historical corrections',async()=>{
 const p=data();await p.ok(box);await p.ok(approve);
 assert.ok(paint(p).length);p.bars.at(-60).high++;
 assert.equal(paint(p).filter(a=>a[0]==='strokeRect').length,0);
});
test('rollback after synchronous correction on attach',async()=>{
 const p=data();await p.ok(levels);p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars.at(-60).high++};
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,0);
});

function grid(){
 const p=data(),other=data(),calls=[];
 other.state.market='xau';other.state.frame='1h';p.cx.market=()=> 'nas100';p.cx.interval=()=> '30m';
 Object.assign(p.state,{market:'xau',frame:'1h',activeChart:1});
 p.env.drawingChart=s=>s.activeChart===1?other.cx:p.cx;
 p.env.focusDayPanel=(n,cx)=>{calls.push(n);Object.assign(p.state,{activeChart:n,market:cx.market(),frame:cx.interval()});return true};
 return {...p,calls,other};
}
test('targeting a named 30m panel preserves other panels',async()=>{
 const p=grid();assert.match(await p.ok('On NAS100 30m, '+box),/on panel 2/);
 assert.deepEqual(p.calls,[]);assert.match(await p.ok('confirm panel focus'),/Session box/);
 assert.deepEqual(p.calls,[2]);assert.equal(p.layers.length,0);await p.ok(approve);
 assert.equal(p.layers.length,1);await p.ok('return to original chart panel');assert.deepEqual(p.calls,[2,1]);
 assert.equal(p.other.layers.length,0);
});
test('a session on another panel needs fresh evidence',async()=>{
 const p=grid();await p.ok(levels+' on NAS100 30m');p.bars.at(-60).high++;
 assert.equal((await p.ask('confirm panel focus')).ok,false);assert.deepEqual(p.calls,[]);
});
test('an unavailable target cannot silently draw on the active chart',async()=>{
 const p=data();p.state.layout=1;p.state.activeChart=1;
 assert.equal((await p.ask('on nas100 15m, '+levels)).ok,false);assert.equal(p.layers.length,0);
});

const follow='what happened after the session?';
function aftermath(){
 const p=data('2026-03-10',19800);
 const i=p.bars.findIndex(b=>b.time===Date.parse('2026-03-09T20:00:00Z')/1000+19800);
 for(const b of p.bars.slice(i-13,i))Object.assign(b,{high:120,low:80});
 for(const b of p.bars.slice(i))Object.assign(b,{open:100,high:120,low:80,close:100});
 Object.assign(p.bars[i],{high:135,low:70});
 Object.assign(p.bars[i+1],{high:140,close:125});
 Object.assign(p.bars[i+2],{open:125,high:130});
 Object.assign(p.bars[i+3],{low:65,close:65});
 Object.assign(p.bars.at(-1),{high:999,close:999});
 return {p,i};
}
test('session follow-up separates wick excursions, equality and closes on each side',async()=>{
 const {p}=aftermath();await p.ok(levels);
 const report=await p.ok(follow);
 assert.match(report,/Above 120: 1 close, first observed 125 on 2026-03-09 20:30:00 UTC, 1 wick-only/);
 assert.match(report,/Below 80: 1 close, first observed 65 on 2026-03-09 21:30:00 UTC, 1 wick-only/);
 assert.match(report,/Last close 100 was inside/);assert.doesNotMatch(report,/999/);
 assert.equal(p.layers.length,0);await p.ok(approve);assert.equal(await p.ok(follow),report);
});
test('session review reports gaps without filling missing bars',async()=>{
 const {p,i}=aftermath();p.bars.splice(i+5,3);await p.ok(box);await p.ok(approve);
 assert.match(await p.ok(follow),/gap between candles.*observed bars only/);
});
test('session review cannot follow an undone source or changed candle sample',async()=>{
 const {p,i}=aftermath();await p.ok(levels);await p.ok(approve);
 const old=p.plan(follow);p.bars[i+1].high++;
 assert.equal((await tasks.run(old,p.env)).ok,false);
 await p.ok('undo Saturn drawing');assert.equal((await p.ask(follow)).ok,false);
});
test('an unfinished candle never provides evidence of a breakout',async()=>{
 const p=data();p.bars.pop();p.bars.pop();
 await p.ok('mark latest completed session levels');
 assert.match(await p.ok(follow),/No completed bars/);
});
test('failed session edit blocks old approvals until explicit review',async()=>{
 const p=data();p.bars.splice(-8,1);await p.ok(levels);
 const queued=p.plan(approve);assert.equal((await p.ask('switch to latest completed session')).ok,false);
 assert.equal((await tasks.run(queued,p.env)).ok,false);
 assert.equal((await p.ask(approve)).ok,false);
 await p.ok('review session preview');await p.ok(approve);assert.equal(p.layers.length,1);
});

test('right-edge levels stay separate and fit the chart when prices overlap on screen',async()=>{
 const p=data();p.cx.chart.timeScale=()=>({timeToCoordinate:t=>398});
 p.cx.series.priceToCoordinate=()=>2;
 await p.ok(levels);await p.ok(approve);
 const labels=paint(p).filter(a=>a[0]==='fillText');
 assert.equal(labels.length,2);
 for(const [,text,x,y] of labels){assert.ok(x>=4&&x+text.length*7<=396);assert.ok(y>=12&&y<=296)}
 assert.ok(Math.abs(labels[0][3]-labels[1][3])>=15);
});
test('off-screen session boxes do not leave a floating date at the viewport edge',async()=>{
 const p=data();p.cx.chart.timeScale=()=>({timeToCoordinate:t=>-500});
 await p.ok(box);await p.ok(approve);
 assert.equal(paint(p).filter(a=>a[0]==='fillText').length,0);
});
