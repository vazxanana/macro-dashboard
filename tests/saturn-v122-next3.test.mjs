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
const request='find the last agreement then propose a matching supply or demand zone and watch it for retests';
const list='list marker zone watches';
async function studies(change=()=>{}){
 const p=study(prices);p.bars[5].open=109.5;p.bars[8].open=90.5;p.bars[11].open=109.75;p.bars[14].open=90.75;change(p);
 for(const q of [band,approve,ma,approve])await p.ok(q);
 return p;
}
const plain='find last agreement and mark the matching zone';
const choose='select alternative 1',preview='preview selected alternative';
async function rejected(cmd=request){
 const p=await studies(p=>p.bars[14].open=90);
 const r=await p.ask(cmd);assert.equal(r.ok,false);p.reason=r.text;return p;
}
test('failed displacement shows earlier close and reviewed bounds without drawing',async()=>{
 const p=await rejected();assert.match(p.reason,/22:28:20 UTC.*earlier close already cleared 91.*22:22:20 UTC/);
 assert.match(p.reason,/Alternative 1 • Agreement 2.*22:25:20 UTC.*supply 109.75 to 111.*revisited/);assert.equal(p.layers.length,2);
});
test('rejection explanation distinguishes flat bodies and first close',async()=>{
 const p=await rejected();assert.match(await p.ok('why was that rejected?'),/first close beyond.*eight bars.*Flat bodies.*invalidation/);
});
test('inspection provides origin candle, displacement and return without selecting',async()=>{
 const p=await rejected();assert.match(await p.ok('inspect alternative 1'),/open 109.75.*first close 90 below 109.*First return.*22:28:20/);
 assert.equal((await p.ask(preview)).ok,false);
});
test('selecting cannot approve a drawing',async()=>{
 const p=await rejected();assert.match(await p.ok(choose),/Selected alternative 1.*preview selected alternative/);
 assert.equal((await p.ask(approve)).ok,false);assert.equal(p.layers.length,2);
});
test('preview restores original rank and approved watch targets only the choice',async()=>{
 const p=await rejected();await p.ok(choose);
 assert.match(await p.ok(preview),/Agreement 2 of 4.*down cross and lower break.*Watch proposed for retests/);
 assert.equal(p.layers.length,2);assert.match(await p.ok(approve),/Start the proposed watch/);
 assert.equal(p.layers.length,3);assert.match(await p.ok(list),/No marker/);
 assert.match(await p.ok('confirm watch'),/Watching supply 109.75 to 111.*retests/);
});
test('switch selection and omit watch when not requested',async()=>{
 const p=await rejected(plain);await p.ok(choose);await p.ok('choose alternative 2');
 assert.match(await p.ok(preview),/Agreement 3 of 4.*demand marker zone.*No watch planned/);
 assert.doesNotMatch(await p.ok(approve),/confirm watch/);
});
test('direction constraint survives recovery even when listing all',async()=>{
 const p=await rejected('find last up agreement then propose a demand zone');
 const s=await p.ok('show all alternatives');assert.match(s,/Alternative 1.*demand 89 to 90.5/);assert.doesNotMatch(s,/supply/);
});
test('filter respects stable IDs and clears selection',async()=>{
 const p=await rejected();await p.ok(choose);const s=await p.ok('show demand alternatives');
 assert.match(s,/Alternative 2 .*demand/);assert.doesNotMatch(s,/Alternative 1/);
 assert.equal((await p.ask(preview)).ok,false);assert.equal((await p.ask(choose)).ok,false);
 await p.ok('select alternative 2');
});
test('missing rank offers verified candidates and pages',async()=>{
 const p=await studies();const r=await p.ask('find 99 agreement and mark a zone');
 assert.match(r.text,/No such agreement.*4 matching.*\n[\s\S]*show more alternatives/);
 assert.equal((await p.ask('select alternative 4')).ok,false);
 assert.match(await p.ok('show more alternatives'),/Alternative 4.*22:19:20/);
 await p.ok('select alternative 4');await p.ok('show previous alternatives');assert.equal((await p.ask(preview)).ok,false);
});
test('no opposing candles yields no fabricated choice',async()=>{
 const p=await studies(p=>p.bars.slice(0,-1).forEach(b=>b.open=b.close));const r=await p.ask(request);
 assert.match(r.text,/No opposing candle.*No eligible alternatives/s);assert.equal((await p.ask(choose)).ok,false);
 assert.match(await p.ok('why not agreement 2'),/No opposing candle/);
});
test('invalidated candidates excluded when monitoring requested',async()=>{
 const p=await studies();append(p,88);const r=await p.ask('find last up agreement then mark a demand zone and watch it');
 assert.match(r.text,/Already invalidated.*close 88.*beyond 89/);assert.match(r.text,/No eligible alternatives/);
});
test('existing drawing excluded from alternatives',async()=>{
 const p=await studies();await p.ok(plain);await p.ok(approve);const r=await p.ask(plain);
 assert.match(r.text,/already drawn/);assert.doesNotMatch(r.text,/Alternative .*Agreement 1 at/);assert.equal(p.layers.length,3);
});
test('invalid choice does not discard selection',async()=>{
 const p=await rejected();await p.ok(choose);assert.equal((await p.ask('choose alternative 99')).ok,false);
 assert.match(await p.ok(preview),/Agreement 2 of 4/);
});
test('queued preview cannot replace a subsequent selection',async()=>{
 const p=await rejected();await p.ok(choose);const steps=p.plan(preview);await p.ok('select alternative 2');
 assert.equal((await tasks.run(steps,p.env)).ok,false);assert.match(await p.ok(preview),/Agreement 3 of 4/);
});
test('changed completed sample, panel and expiry invalidate review',async()=>{
 for(const change of [p=>append(p,90),p=>p.bars[5].open++,p=>p.state.activeChart++,p=>p.env.now=()=>32000]){
 const p=await rejected();await p.ok(choose);change(p);assert.equal((await p.ask(preview)).ok,false);assert.equal(p.layers.length,2);}
});
test('hidden source invalidates an otherwise current choice',async()=>{
 const p=await rejected();await p.ok(choose);await p.ok('isolate drawing 1');assert.equal((await p.ask(preview)).ok,false);
});
test('cancel after failed correction preserves original preview',async()=>{
 const p=await studies(p=>p.bars[14].open=90);await p.ok('find last down agreement then preview a supply zone');
 assert.equal((await p.ask('use up instead')).ok,false);await p.ok(choose);await p.ok('cancel alternatives');
 assert.match(await p.ok('show plan'),/supply marker zone 109.75 to 111/);
});
