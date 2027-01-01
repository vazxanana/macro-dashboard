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
test('wick markup isolates the matching candles and undo preserves unrelated shapes',async t=>{
 const {rows,saved,writes,env,ask}=await page(t);
 assert.equal(I.ownsComparison('box the longest joint run',env),true);
 assert.match((await ask('box the longest joint run')).text,/Joint run 1.*Wick box.*99 to 107/);
 assert.equal((await ask('approve')).ok,false);
 assert.equal(writes.length,0);
 assert.equal((await ask('approve signal drawing')).ok,true);
 const box=JSON.parse(saved[0]);
 assert.deepEqual([box.type,box.t1,box.t2,box.p1,box.p2],['r',rows[6].time,rows[8].time,107,99]);
 const other=JSON.stringify({type:'h',price:105});saved.push(other);
 assert.equal((await ask('undo signal drawing')).ok,true);
 assert.deepEqual(saved,[other]);
});
test('rays use individual price anchors, requests can be cancelled or replaced',async t=>{
 const {ask,saved,rows}=await page(t);
 await ask('first joint run');
 assert.match((await ask('mark the first miss after that joint run')).text,/93 to 95/);
 assert.match((await ask('cancel drawing')).text,/Cancelled/);
 assert.match((await ask('connect closing prices of this joint run')).text,/106 → 100/);
 await ask('mark the high and low of that joint run');
 assert.equal((await ask('approve signal drawing')).ok,true);
 assert.deepEqual(saved.map(s=>JSON.parse(s)).map(x=>[x.type,x.t1,x.p1]),[['hr',rows[6].time,107],['hr',rows[7].time,99]]);
});
test('unconfirmed boundaries, stale candles and expired approvals cannot write',async t=>{
 const {ask,review,rows,writes,advance}=await page(t);
 assert.equal((await ask('mark the first miss after this joint run')).ok,false);
 assert.equal((await ask('connect the highs of that joint run')).ok,false);
 await ask('box the first joint run');
 rows[6].high++;
 assert.equal((await ask('approve signal drawing')).ok,false);
 await review();await ask('box the first joint run');advance(30000);
 assert.equal((await ask('approve signal drawing')).ok,false);
 assert.deepEqual(writes,[]);
});
