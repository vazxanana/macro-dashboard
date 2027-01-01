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
test('separate outside closes, re-entry and later recovery of all conditions',async t=>{
 const {ask,env,writes}=await page(t);
 await ask('first joint run');
 assert.equal(I.ownsComparison('what happened after that joint run',env),true);
 const result=await ask('what happened after that joint run');
 assert.match(result.text,/wick range 99 to 107.*3 consecutive later closes.*First joint recovery.*after 2 missed closes.*close below.*close back inside/s);
 assert.match((await ask('show the first breakdown after that joint run')).text,/Event 1 of 1.*close 94/s);
 assert.match((await ask('show the next event after that joint run')).text,/close back inside.*close 100.*1 consecutive outside close/s);
 assert.match((await ask('show the next event after that joint run')).text,/all conditions recovered.*close 106/s);
 assert.match((await ask('which joint condition recovered last')).text,/Latest individual recovery • condition 1, 2/);
 assert.deepEqual(writes,[]);
});
test('event boxes require separate confirmation and isolate the event candle',async t=>{
 const {ask,saved,rows,writes}=await page(t);
 await ask('first joint run');
 assert.match((await ask('mark the first recovery after this joint run')).text,/Drawing preview.*all conditions recovered/s);
 assert.equal(writes.length,0);
 assert.equal((await ask('approve signal drawing')).ok,true);
 const box=JSON.parse(saved[0]);
 assert.deepEqual([box.t1,box.t2,box.p1,box.p2],[rows[10].time,rows[11].time,107,105]);
});
test('wick breach distinguishes both edges from a new close outside',async t=>{
 const {ask,review,rows}=await page(t);
 rows[9].low=90;rows[9].high=110;
 await review();await ask('first joint run');
 assert.match((await ask('show the first wick breach after that joint run')).text,/wick outside with body inside.*both edges, order unknown/s);
 assert.equal((await ask('show the first breakout after that joint run')).ok,false);
 rows[9].low=91;
 assert.equal((await ask('mark the first recovery after this joint run')).ok,false);
});
test('a gap stops post-run analysis before a possible recovery',async t=>{
 const {ask,review,rows,writes}=await page(t);
 for(let i=0;i<=8;i++)rows[i].time-=60;
 await review();await ask('first joint run');
 assert.match((await ask('mark the first recovery after this joint run')).text,/time gap.*No first recovery/s);
 assert.deepEqual(writes,[]);
});
