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
async function studies(...formulas){
 const p=study(prices);p.bars[5].open=109.5;p.bars[8].open=90.5;p.bars[11].open=109.75;p.bars[14].open=90.75;
 for(const formula of formulas){await p.ok(formula);await p.ok(approve);}
 return p;
}
const envelope='use EMA 3 plus or minus 0.6 ATR 3 for the plan',pair='use EMA 2 minus EMA 3 on close for the plan',resume='resume zone plan',review='review zone plan';
async function saved(...formulas){
 const p=await studies(...formulas);const r=await p.ask(request);assert.equal(r.ok,false);assert.match(r.text,/Zone plan saved/);p.saved=r.text;return p;
}
const why='why did that fail?',overlap='check study overlap',repair='revise plan envelope multiplier to 0.65';
async function mismatch(first=band,second=ma){
 const p=await studies(first);append(p,110);await p.ok(second);await p.ok(approve);await p.ask(request);return p;
}
const bad='use EMA 1 ± 0 ATR 3 for the plan',duplicate='use EMA 3 minus EMA 3 on open for the plan';

test('casual corrections preserve the other invalid input until both are fixed',async()=>{
 const p=await saved();await p.ask(bad);
 assert.match(await p.ok('What did you keep?'),/EMA 1 plus or minus 0 times ATR 3 on close/);
 assert.match((await p.ask('No, I meant EMA 3')).text,/Multiplier 0/);
 assert.match(await p.ok('show retained settings'),/EMA 3 plus or minus 0 times ATR 3/);
 assert.match(await p.ok('Actually I meant the multiplier was 0.6'),/Envelope preview/);
 assert.equal(p.layers.length,0);
});
test('ambiguous pair correction requires a line and remembers the source',async()=>{
 const p=await saved(band);await p.ask(duplicate);
 assert.match((await p.ask('I meant EMA 2')).text,/Which moving average/);
 assert.match(await p.ok('What settings did you keep?'),/EMA 3 minus EMA 3 on open/);
 assert.match(await p.ok('sorry I meant first period 2'),/EMA 2 minus EMA 3 on open/);
 assert.equal(p.layers.length,1);
});
test('a later correction invalidates queued readback and cannot apply a compound instruction',async()=>{
 const p=await saved();await p.ask(bad);const old=p.plan('what did you keep');
 await p.ask('I meant ATR 4');
 assert.equal((await tasks.run(old,p.env)).ok,false);
 assert.equal((await p.ask('I meant EMA 3 and approve drawing')).ok,false);
 assert.match(await p.ok('what did you keep'),/EMA 1.*ATR 4/);
 assert.equal(p.layers.length,0);
});
