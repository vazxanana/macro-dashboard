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
test('Wilder RSI and SMA calculated from completed changes only',async()=>{
 const p=page();assert.match(await p.ok(cmd),/panel 2 .*SMA 2 of Wilder RSI 2 on close .*6 completed.*RSI 68.75, average 53.125, difference 15.625/);
 assert.equal(p.layers.length,0);
});
test('EMA seeded with SMA then updated recursively',async()=>{
 const p=page();assert.match(await p.ok('EMA 2 of RSI 2'),/average 61.111111/);
 assert.match(await p.ok('explain smoothed rsi'),/simple mean.*2\/3/);
});
test('weighted smoothing emphasizes newest reading',async()=>{
 const p=page();await p.ok(cmd);
 assert.match(await p.ok('switch to WMA'),/WMA 2 .*average 58.333333/);
});
test('independent smoothing and RSI period corrections',async()=>{
 const p=page();await p.ok(cmd);
 assert.match(await p.ok('change smoothing period to 3'),/SMA 3 of Wilder RSI 2.*average 60.416667/);
 assert.match(await p.ok('make the RSI period 3'),/SMA 3 of Wilder RSI 3/);
 assert.match((await p.ask('change the period to 4')).text,/Specify one RSI/);
});
test('source revisions accept named composite prices and flat input',async()=>{
 const p=page();await p.ok(cmd);
 assert.match(await p.ok('use open instead'),/on open.*RSI 50, average 50/);
 assert.match(await p.ok('set RSI source to typical price'),/on hlc3.*RSI 68.75/);
 assert.match(await p.ok('switch to median price'),/on hl2.*RSI 50/);
});
test('compare edits on identical sample and undo twice',async()=>{
 const p=page();await p.ok(cmd);await p.ok('use EMA 2');await p.ok('use open');
 assert.match(await p.ok('compare RSI settings'),/Previous EMA 2 .*on close.*Average changed by -11.111111/);
 assert.match(await p.ok('undo RSI edit'),/EMA 2 .*on close/);
 assert.match(await p.ok('undo RSI edit'),/SMA 2 .*on close/);
});
test('readings preserve timestamps and warm-up boundary',async()=>{
 const p=page();await p.ok(cmd);
 assert.match(await p.ok('show last 3 RSI readings'),/RSI 75, average 62.5.*\n.*RSI 37.5, average 56.25.*\n.*RSI 68.75/);
 assert.match(await p.ok('previous RSI reading'),/RSI 37.5/);
 assert.equal((await p.ask('show last 4 rsi readings')).ok,false);
});
test('historical crossings exclude initial side and flat ties',async()=>{
 const p=page();await p.ok(cmd);
 assert.match(await p.ok('when did RSI cross its average?'),/2 side changes across 3.*above.*68.75/);
 await p.ok('use open');assert.match(await p.ok('last rsi crossover'),/0 side changes/);
});
test('insufficient sample and unsupported source preserve settings',async()=>{
 const p=page();await p.ok(cmd);
 assert.match((await p.ask('change the smoothing period to 5')).text,/Need 7 completed/);
 for(const q of ['set RSI period to 1','use EMA 301','set source to volume'])assert.equal((await p.ask(q)).ok,false);
 assert.match(await p.ok('show rsi settings'),/SMA 2 of Wilder RSI 2 on close/);
});
test('forming updates ignored and revised closes require explicit refresh',async()=>{
 const p=page();await p.ok(cmd);p.bars.at(-1).close=500;
 assert.match(await p.ok('show RSI settings'),/average 53.125/);
 p.bars.at(-2).close=10;assert.equal((await p.ask('use EMA')).ok,false);
 assert.match(await p.ok('refresh smoothed RSI'),/RSI 37.5, average 37.5/);
});
test('queued edits cannot target revised settings, expired sessions or switched panels',async()=>{
 const p=page();await p.ok(cmd);const old=p.plan('use EMA');await p.ok('use high');
 assert.equal((await tasks.run(old,p.env)).ok,false);
 p.state.activeChart=1;assert.equal((await p.ask('use low')).ok,false);
 p.state.activeChart=2;p.env.now=()=>61000;assert.equal((await p.ask('use close')).ok,false);
});
test('malformed candles and duplicate timestamps fail closed',async()=>{
 const p=page();p.bars[1].high=8;assert.equal((await p.ask(cmd)).ok,false);
 p.bars[1].high=20;p.bars[2].time=p.bars[1].time;assert.equal((await p.ask(cmd)).ok,false);
});
test('defaults and bounded chart sample are explicit, separate overlay is untouched',async()=>{
 const p=page(Array.from({length:1300},(_,i)=>10+i%3));await p.ok('add a custom EMA 20 on high');
 assert.match(await p.ok('show smoothed RSI'),/SMA 9 of Wilder RSI 14 on close .*1200 completed/);
 assert.equal(p.layers.length,0);await p.ok('approve drawing');assert.equal(p.layers.length,1);
});
test('short corrections belong to a pending overlay edit, named RSI changes stay read-only',async()=>{
 const p=page(Array.from({length:100},(_,i)=>10+i%3));
 await p.ok('add a custom EMA 20 on close');await p.ok('approve drawing');
 await p.ok('change the 20-period EMA to 15');await p.ok(cmd);
 assert.match(await p.ok('switch RSI smoothing to WMA 3'),/WMA 3 of Wilder RSI 2/);
 await p.ok('use high');
 assert.match(await p.ok('review the study edit'),/EMA 15 on HIGH/);
 assert.equal(p.layers.length,1);
});
