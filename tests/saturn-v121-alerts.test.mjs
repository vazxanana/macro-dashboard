import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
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
const approve='approve drawing';
function study(xs=[100,100,100,110,110,110]){
 const p=page(xs);
 for(const b of p.bars.slice(0,-1))Object.assign(b,{open:b.close,high:b.close+1,low:b.close-1});
 return p;
}
const band='plot EMA 3 ± 0.6 ATR 3',ma='plot EMA 2 minus EMA 3';
const prices=[100,100,100,110,110,110,90,90,90,110,110,110,90,90,90,110,110];
const rule='create a custom joint indicator for agreements';
function append(p,close){
 const b=p.bars.at(-1);Object.assign(b,{close,open:close,high:close+1,low:close-1});p.bars.push({...b,time:b.time+60,high:999,close:999});
}
const demand='mark demand from that joint marker',supply='preview supply at the selected marker';
async function zone(xs=prices.slice(0,12),choose='first up joint marker',change=()=>{}){
 const p=study(xs);p.bars[5].open=109.5;p.bars[8].open=90.5;change(p);
 for(const q of [band,approve,ma,approve,rule,approve,choose])await p.ok(q);
 return p;
}
function add(p,open,high,low,close){append(p,close);Object.assign(p.bars.at(-2),{open,high,low,close});}
const watch='watch demand marker zone',reviewZone='review marker zone watch',list='list marker zone watches';
const poll=p=>tasks.pollZoneWatch(p.env);
async function approved(){
 const p=await zone();await p.ok(demand);await p.ok(approve);return p;
}
async function watching(command=watch){
 const p=await approved();await p.ok(command);return p;
}

async function notice(){
 const p=await watching();append(p,90);const text=poll(p);
 const choices=()=>tasks.markerAlertChoices(p.env,text);
 return {p,text,choices};
}
test('a retest can be reviewed once by the correct numbered button',async()=>{
 const {p,choices}=await notice();
 const [review,pause]=choices();assert.equal(review.label,'Review demand #1');assert.equal(pause.label,'Pause demand #1');
 assert.equal(poll(p),'');assert.equal(choices()[0].token,review.token);
 assert.match(await p.ok(review.command),/First retest/);assert.deepEqual(choices(),[]);
});
test('pause silences the watch, resume checks missed closes and retires the old controls',async()=>{
 const {p,choices}=await notice();await p.ok(choices()[1].command);assert.deepEqual(choices(),[]);
 append(p,110);append(p,90);assert.equal(poll(p),'');
 assert.match(await p.ok('resume marker zone watch'),/Retest 2/);assert.deepEqual(choices(),[]);
});
test('ending close allows review only',async()=>{
 const p=await watching();append(p,85);const items=tasks.markerAlertChoices(p.env,poll(p));
 assert.equal(items.length,1);assert.match(await p.ok(items[0].command),/Watch ended/);
});
test('stale notification controls cannot transfer to different watches or samples',async()=>{
 for(const act of [p=>p.state.activeChart++,p=>p.bars[4].low--,p=>append(p,110),p=>p.ok('undo Saturn drawing'),async p=>{await p.ok('stop marker zone watch');await p.ok(watch)}]){
  const {p,choices}=await notice();assert.equal(choices().length,2);await act(p);assert.deepEqual(choices(),[]);
 }
});
