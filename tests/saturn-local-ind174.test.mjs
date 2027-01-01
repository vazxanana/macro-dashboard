import test from 'node:test';
import assert from 'node:assert/strict';
import I from '../assets/saturn-indicators.js';

async function page(t,request='make an indicator of SMA 20 and EMA 40'){
 const now=1800000000000,state={ready:true,market:'xau',frame:'1h',activeChart:1};
 const rows=Array.from({length:31},(_,i)=>({time:now/1000-(30-i)*3600,open:10,close:11,low:9,high:12,volume:100}));
 const cx={market:()=>state.market,interval:()=>state.frame,sec:()=>3600,replay:()=>false,bars:()=>rows};
 let writes=0;
 const env={now:()=>now,chartState:()=>state,drawingChart:()=>cx,desk:()=>writes++};
 const queue=q=>I.turn(q,env);
 const ask=async q=>(await queue(q).run()).text;
 t.after(()=>assert.equal(writes,0));
 await ask(request);
 return {ask,queue,state,rows,env};
}
test('identify the longest dependency and isolate short windows without using a forming candle',async t=>{
 const p=await page(t);
 assert.equal(I.ownsComparison('show formula dependencies',p.env),true);
 assert.match(await p.ask('show formula dependencies'),/30 local closed candles.*set by Plot 2.*Plot 1 .*window available.*Plot 2 .*short by 10/s);
 const blocked=await p.ask('which plots are blocked?');
 assert.doesNotMatch(blocked,/Plot 1/);
 assert.match(await p.ask('check inputs for plot one'),/Plot 1 .*close.*20 candles/);
 assert.match(await p.ask('which plots use volume?'),/No part uses volume/);
});
test('a missing volume reading affects the relevant condition',async t=>{
 const p=await page(t,'make an indicator that marks price above the 20 ema and volume above 400');
 p.rows.at(-2).volume=null;
 assert.match(await p.ask('what depends on volume?'),/Rule 2 .*invalid volume.*Every rule/s);
 assert.match(await p.ask('show inputs for condition one'),/Rule 1 .*window available/);
 p.rows.at(-2).volume=0;
 assert.match(await p.ask('show signal data gaps'),/no positive volume/);
});
test('reject stale chart context and nonexistent rule numbers',async t=>{
 const p=await page(t);
 assert.equal((await p.queue('trace dependencies for rule two').run()).ok,false);
 const pending=p.queue('check indicator readiness');
 p.state.activeChart=2;
 assert.equal((await pending.run()).ok,false);
});
test('report the preview limit separately from loadable history',async t=>{
 const p=await page(t,'make an indicator of SMA 600 and EMA 20');
 assert.match(await p.ask('which plot sets the warmup?'),/Plot 1 .*exceeds the 500 candle preview limit/);
});
