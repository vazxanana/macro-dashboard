import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {historyPage} from './helpers/setupHistory55.mjs';
import tasks from '../assets/pet-tasks.js';
import map from '../assets/saturn-market.js';

function chart(t){
 const prev=globalThis.AureumSaturnMap;globalThis.AureumSaturnMap=map;
 t.after(()=>{globalThis.AureumSaturnMap=prev;});
 const p=historyPage();p.state.market='btc';
 return {...p,send:q=>tasks.run(tasks.directDrawing(q,p.env),p.env)};
}
for(const q of ['mark supply','draw demand','mark supply and demand','mark liquidity','do TA on BTC',
 'mark support','draw resistance','draw a box','draw fibonacci','mark highs and lows','Can you draw the key levels?',
 'draw a trend line through the last two swing highs over 50 candles','mark support and resistance']){
 test(q+' draws once by default and can be undone',async t=>{
   const p=chart(t),r=await p.send(q);
   assert.equal(r.ok,true,r.text);assert.equal(p.layers.length,1);
   assert.doesNotMatch(r.text,/approve drawing/i);
   assert.ok((await p.send('undo Saturn drawing')).ok);assert.equal(p.layers.length,0);
 });
}
test('trend lines leave the full chart map available',async t=>{
 const p=chart(t);assert.ok((await p.send('draw trend lines')).ok);
 p.paint();assert.equal(p.ops.some(r=>r[0]==='fillText'),false);
 assert.ok((await p.send('do TA on BTC')).ok);assert.equal(p.layers.length,2);
});
test('only direct commands draw and chart changes invalidate them',async t=>{
 const p=chart(t);
 for(const q of ['what is supply','do not draw fibonacci','mark the key levels?','mark liquidity then buy','explain trend lines'])
   assert.equal(tasks.directDrawing(q,p.env),undefined,q);
 const steps=tasks.directDrawing('mark liquidity',p.env);p.state.market='eth';
 assert.equal((await tasks.run(steps,p.env)).ok,false);assert.equal(p.layers.length,0);
});
const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
test('a failed planner and hanging local backup return control and clear the stop handle',async()=>{
 const timers=new Map(),state={AbortController,disposed:false,identityReady:true,localOnly:{checked:false},
   extra:{fallback:()=>new Promise(()=>{})},stale:()=>false,stop:{hidden:true},status:{},planning:null,planReady:false,
   setTimeout(fn,ms){timers.set(ms,fn);return ms;},clearTimeout(ms){timers.delete(ms);}};
 const start=source.indexOf("   let own='';\n   if(!planReady");
 const end=source.indexOf('   if(own){clearRecovery()',start);
 assert.ok(start>0&&end>start);
 const done=vm.runInNewContext('(async(q)=>{'+source.slice(start,end)+'return own})("hello")',state);
 assert.equal(state.stop.hidden,false);timers.get(3500)();
 assert.equal(await done,'');assert.equal(state.planning,null);assert.equal(state.stop.hidden,true);
 assert.equal(timers.size,0);
});
test('Stop interrupts a private chat load even if storage never responds',async()=>{
 const ctx={AbortController,disposed:false,identityReady:true,stop:{hidden:true},planning:null,
   vault:{begin(){return new Promise(()=>{});}},setTimeout,clearTimeout};
 const run=vm.runInNewContext(source.slice(source.indexOf(' async function prepareTalk('),source.indexOf(' async function getPlan('))+';prepareTalk',ctx);
 const pending=run('hello',false);ctx.planning.abort();
 assert.equal(await pending,null);assert.equal(ctx.planning,null);assert.equal(ctx.stop.hidden,true);
});
