import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const line='draw a trend line from low 10 candles ago to close 5 candles ago to close 2 candles ago';
async function page(price=101){
 const bars=Array.from({length:21},(_,i)=>({time:1700000000+i*60,open:80+i,close:80+i,low:70+i,high:90+i,
   ...({20:{close:price,high:200,low:1}})[i]}));
 const layers=[],state={market:'xau',frame:'1h',ready:true,activeChart:1,layout:1};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
   series:{attachPrimitive:l=>layers.push(l),detachPrimitive:l=>layers.splice(layers.indexOf(l),1)}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>1000};
 const plan=q=>tasks.planContext(q,env)||tasks.plan(q);
 const ask=q=>tasks.run(plan(q),env);
 const ok=async q=>{const r=await ask(q);assert.ok(r.ok,q+' • '+r.text);return r.text;};
 const finish=(close,low=close,high=close)=>{
  const t=bars.at(-1).time;
  Object.assign(bars.at(-1),{open:close,close,low,high});
  bars.push({time:t+60,open:100,close:150,low:1,high:999});
 };
 await ok(line);await ok('approve drawing');
 const populate=()=>{finish(99,1,200);finish(101);finish(103,101,104);finish(105,102,106);finish(106);finish(105);finish(104);finish(100);};
 return {bars,layers,state,cx,env,ask,plan,ok,finish,populate};
}
test('projection uses the approved final segment, no pre-approval events',async()=>{
 const p=await page();
 assert.match(await p.ok('explain the trend line projection'),/Approval price 101 vs 100.*anchors 95.*98.*3 bars apart.*Slope 1.*2 bars after/);
 p.bars.at(-1).close=85;
 assert.match(await p.ok('where is price relative to my trend line'),/No completed close.*Forming price 85 vs 100/);
 assert.match(await p.ok('review my custom trend line'),/0 completed closes.*0 matching/);
});
test('approval candle counts for closing transition only',async()=>{
 const p=await page();p.finish(99,1,200);
 assert.match(await p.ok('show trend line touches'),/0 matching/);
 assert.match(await p.ok('show line crosses'),/1 matching.*cross below/);
 assert.match(await p.ok('inspect first line event'),/Approval price 101.*pre-approval prices.*close 99 vs projected 100/);
 assert.match(await p.ok('compare the forming candle'),/completed close 99 vs 100.*Forming price 150 vs 101/);
});
test('crosses skip equality, probes and touches remain distinct',async()=>{
 const p=await page();p.populate();
 assert.match(await p.ok('show trend line crosses'),/3 matching.*cross below.*cross above.*cross below/);
 assert.match(await p.ok('show line probes'),/1 matching.*probe back above/);
 assert.match(await p.ok('inspect latest line event'),/Previous close 103 vs 102.*low 102.*close 105 vs projected 103/);
 assert.match(await p.ok('show line touches'),/4 matching/);
 assert.match(await p.ok('show all line events'),/6 matching/);
});
test('count each qualifying run once and inspect the threshold candle',async()=>{
 const p=await page();p.populate();
 assert.match(await p.ok('count 2 consecutive closes above the trend line'),/1 matching/);
 assert.match(await p.ok('inspect first line event'),/Run began.*close 105 vs projected 103/);
 assert.match(await p.ok('review 10 candles after that line event'),/4\/10.*1 above, 2 below, 1 on/);
 assert.match(await p.ok('3 closes above the line'),/1 matching/);
 assert.match(await p.ok('4 closes above the line'),/0 matching/);
 assert.match(await p.ok('show 2 consecutive closes below my trend line'),/1 matching/);
});
test('navigate by occurrence and retain selection after appending closes',async()=>{
 const p=await page();p.populate();await p.ok('show trend line crosses');
 assert.match(await p.ok('inspect the second line event'),/event 2 of 3.*cross above/);
 assert.match(await p.ok('previous line event'),/event 1 of 3/);
 p.finish(120);
 assert.match(await p.ok('next line event'),/event 2 of 4/);
 await p.ok('inspect latest line event');
 assert.equal((await p.ask('show 3 bars after the line event')).ok,false);
});
test('price already below at approval does not create an immediate cross',async()=>{
 const p=await page(98);p.finish(99);assert.match(await p.ok('show trend line crosses'),/0 matching/);
});
test('review does not consume another drawing preview and can select a numbered line',async()=>{
 const p=await page();p.populate();await p.ok('draw a box around the last 10 candles');
 assert.match(await p.ok('review my trend line on drawing 1'),/Drawing 1/);
 await p.ok('approve drawing');assert.equal(p.layers.length,2);
 assert.equal((await p.ask('review my trend line on drawing 2')).ok,false);
});
for(const [name,change] of Object.entries({expired:p=>p.env.now=()=>61000,correction:p=>p.bars[20].low++,
 panel:p=>p.state.activeChart=2,replay:p=>p.cx.replay=()=>true,truncated:p=>p.bars.splice(0,21),
 unordered:p=>p.bars[22].time=p.bars[21].time,undo:p=>p.ok('undo Saturn drawing')}))
 test('reject stale line evidence after '+name,async()=>{
  const p=await page();p.populate();await p.ok('show trend line crosses');await p.ok('inspect first line event');
  const late=p.plan('next line event');await change(p);
  assert.equal((await tasks.run(late,p.env)).ok,false);
 });
test('a crossing after equality identifies the earlier side, not the equal close',async()=>{
 const p=await page();p.populate();await p.ok('show trend line crosses');
 assert.match(await p.ok('inspect line event 2'),/Equality skipped.*close 99 vs 100.*Previous close 101 vs 101/);
});
test('forming price alone cannot finish a requested run',async()=>{
 const p=await page();p.finish(102);
 assert.match(await p.ok('show 2 consecutive closes above the trend line'),/0 matching/);
 p.finish(103);
 assert.match(await p.ok('2 closes above the line'),/1 matching/);
});
