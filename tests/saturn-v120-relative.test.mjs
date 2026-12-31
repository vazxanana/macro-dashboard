import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const cmd='preview a custom SMA 2 minus SMA 3 on close with SMA 2 signal';
const marks='mark spread signal crossings';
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
const pair='create a custom volatility envelope using EMA 3 plus or minus 1.5 times ATR 3 on close',approve='approve drawing';
function study(xs=[100,100,100,110,110,110]){
 const p=page(xs);
 for(const b of p.bars.slice(0,-1))Object.assign(b,{open:b.close,high:b.close+1,low:b.close-1});
 return p;
}
const compare='compare ATR envelope with moving average crosses',band='plot EMA 3 ± 0.6 ATR 3',ma='plot EMA 2 minus EMA 3';
const prices=[100,100,100,110,110,110,90,90,90,110,110,110,90,90,90,110,110];
async function ready(xs=prices,approvePair=true,formula=ma,channel=band){
 const p=study(xs);await p.ok(channel);await p.ok(approve);await p.ok(formula);if(approvePair)await p.ok(approve);return p;
}
const lag='band breaks within 4 bars after each moving average cross',mark='mark that joint event';
async function selected(...args){const p=await ready(...args);await p.ok(compare);return p;}
function paint(p){
 const ops=[],c={};for(const name of ['save','restore','beginPath','moveTo','lineTo','stroke','fillRect','fillText','fill'])c[name]=(...a)=>ops.push([name,...a]);
 p.layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context:c,mediaSize:{width:400,height:300}})});
 return ops;
}
function labels(p){return paint(p).filter(o=>o[0]==='fillText').map(o=>o[1]);}
const rule='create a custom joint indicator for agreements',review='inspect joint indicator';
const points=p=>paint(p).filter(o=>o[0]==='moveTo');
function append(p,close){
 const b=p.bars.at(-1);Object.assign(b,{close,open:close,high:close+1,low:close-1});p.bars.push({...b,time:b.time+60,high:999,close:999});
}
const changes="what changed since creation",revise='change joint indicator to up starts';
async function live(){
 const p=await ready();await p.ok(rule);await p.ok(approve);return p;
}
const box='support box from 22:16 to 22:23',anchor='draw resistance from that marker for 4 bars';
async function picked(){const p=await live();await p.ok('first up joint marker');return p;}

test('a trailing box excludes the forming candle and finds the lowest wick',async()=>{
 const p=study(prices);assert.match(await p.ok('draw a support box over the last 5 closed candles'),/22:25:20 to .*22:29:20 UTC.*5 completed.*89 to 90/);
 assert.equal(p.layers.length,0);
});
test('earlier window, move, resize and undo preserve the intended timestamps',async()=>{
 const p=study(prices);assert.match(await p.ok('resistance line across the last 4 bars ending 3 bars ago'),/22:23:20 to .*22:26:20 UTC.*111 to 91/);
 const old=p.plan(approve);assert.match(await p.ok('shift it back 2 bars'),/22:21:20 to .*22:24:20 UTC/);
 assert.equal((await tasks.run(old,p.env)).ok,false);
 assert.match(await p.ok('move it forward 1 candle'),/22:22:20 to .*22:25:20 UTC/);
 assert.match(await p.ok('shorten it by 1 bar'),/3 completed.*111 to 111/);
 assert.match(await p.ok('extend it by 2 candles'),/5 completed.*111 to 91/);
 assert.match(await p.ok('undo level edit'),/3 completed.*111 to 111/);
 await p.ok(approve);assert.equal(p.layers.length,1);
});
test('moving beyond visible history never wraps, truncates or attaches',async()=>{
 const p=study(prices);
 for(const q of ['last 0 bars','last 1 candles','last 18 bars','last 3 bars ending 15 bars ago'])
  assert.equal((await p.ask('support box for '+q)).ok,false);
 await p.ok('support box for last 4 bars');
 for(const q of ['move it forward 1 candle','shorten it by 3 bars','shift it back 90 candles'])assert.equal((await p.ask(q)).ok,false);
 assert.equal(p.layers.length,0);
});
test('marker stays anchored when changing duration',async()=>{
 const p=await picked();await p.ok(anchor);
 assert.equal((await p.ask('shift it back 1 bar')).ok,false);
 assert.match(await p.ok('extend it by 1 candle'),/22:22:20 to .*22:26:20 UTC/);
});
