import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const I=require('../assets/saturn-indicators.js'),MS=require('../assets/ms-script.js');
const planner=require('../assets/saturn-planner.js');

async function page(t){
 const old=globalThis.MS_SCRIPT,prior=globalThis.AureumSaturnPlanner;
 t.after(()=>{globalThis.MS_SCRIPT=old;globalThis.AureumSaturnPlanner=prior;});
 globalThis.MS_SCRIPT=MS;globalThis.AureumSaturnPlanner=planner;
 const start=1700000000,writes=[],saved=[],memory={},state={market:'xau',frame:'1m',activeChart:1,ready:true};
 const rows=[100,100,100,100,100,100,106,100,94,100,106,1000].map((close,i)=>({
   time:start+i*60,open:close,high:close+1,low:close-1,close,volume:100
 }));
 let now=(start+11*60)*1000;
 const env={now:()=>now,chartState:()=>state,deskCan:()=>true,load:()=>memory,save:m=>Object.assign(memory,m),
   desk:async a=>{
     if(a.do==='saved')return saved.slice();
     assert.equal(a.do,'shapes');writes.push(a);
     for(const raw of a.drop){const i=saved.indexOf(raw);if(i>=0)saved.splice(i,1);}
     saved.push(...a.add.map(x=>JSON.stringify(x)));
   },
   drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,sec:()=>60,replay:()=>false,raw:()=>rows})};
 const ask=q=>I.turn(q,env).run();
 await ask('make an indicator of SMA 2 and SMA 3');
 const review=()=>ask('check plot one above 100 and plot two at least 100 over six candles');
 await review();
 return {rows,state,writes,saved,ask,review,env,advance:ms=>now+=ms};
}
test('carry the selected event into a high connector and require confirmation',async t=>{
 const {ask,env,writes,saved,rows}=await page(t);
 await ask('first joint run');
 await ask('show the first breakdown after that joint run');
 const cmd='draw a line from there to the next return using highs';
 assert.equal(I.ownsComparison(cmd,env),true);
 assert.match((await ask(cmd)).text,/Drawing preview.*high 95 → 101/s);
 assert.equal(writes.length,0);
 assert.equal((await ask('approve signal drawing')).ok,true);
 const line=JSON.parse(saved[0]);
 assert.deepEqual([line.type,line.t1,line.p1,line.t2,line.p2],['t',rows[8].time,95,rows[9].time,101]);
});
test('measure to recovery and preview an inclusive body box with separate approval',async t=>{
 const {ask,writes,saved,rows}=await page(t);
 await ask('first joint run');
 const m=await ask('measure from the end of this joint run to the first recovery');
 assert.match(m.text,/3 intervals.*close 100 → 106.*Start.*End/s);
 assert.equal(writes.length,0);
 const b=await ask('draw a box from the first breakdown to the next recovery after that joint run using bodies');
 assert.match(b.text,/Body range 94 to 106 across 3 candles/);
 assert.equal((await ask('approve signal drawing')).ok,true);
 const box=JSON.parse(saved[0]);
 assert.deepEqual([box.t1,box.t2,box.p1,box.p2],[rows[8].time,rows[11].time,106,94]);
});
test('failed selection and absent later endpoint never infer an intrabar sequence',async t=>{
 const {ask,writes}=await page(t);
 await ask('first joint run');
 assert.equal((await ask('draw a line from there to the next recovery')).ok,false);
 await ask('show the first recovery after that joint run');
 assert.match((await ask('connect that event to the latest candle')).text,/No strictly later/);
 assert.deepEqual(writes,[]);
});
test('reject stale connector before approval',async t=>{
 const {ask,writes,rows}=await page(t);
 await ask('first joint run');
 assert.match((await ask('connect the first breakdown to the next recovery using lows')).text,/low 93 → 105/);
 rows[9].high=102;
 assert.equal((await ask('approve signal drawing')).ok,false);
 assert.deepEqual(writes,[]);
});
