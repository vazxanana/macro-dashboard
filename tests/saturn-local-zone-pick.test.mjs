import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const P=require('../assets/saturn-planner.js'),M=require('../assets/saturn-mtf.js');
const now=1800000000;
function candles(sec,top){
 const bars=Array.from({length:80},(_,i)=>({time:now-(80-i)*sec,open:top,close:top,low:top-1,high:top+1}));
 Object.assign(bars[73],{close:top-1});
 Object.assign(bars[74],{open:top-1,low:top-2,high:111,close:110});
 for(const bar of bars.slice(75))Object.assign(bar,{open:110,close:110,low:109,high:111});
 return bars;
}
async function fixture(top=100){
 const st={ready:true,activeChart:1,layout:2,market:'xau',frame:'1h'};
 const data={'1h':candles(3600,102),'4h':candles(14400,top)},writes=[];
 const env={now:()=>now*1000,chartState:()=>({...st}),engine:()=>({last:null}),
  drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,bars:()=>data[st.frame]}),
  candles:async(k,f)=>data[f],deskCan:()=>false,desk:async a=>writes.push(a)};
 const ask=q=>M.turn(q,env).run();
 await ask('analyse gold h1 h4');
 await ask('compare demand zones on H4 and H1');
 return {env,st,data,writes,ask};
}
test('closest zone previews just the selected side and timeframe',async()=>{
 const {ask,writes}=await fixture();
 const r=await ask('draw the closest demand zone');
 assert.match(r.text,/H1 demand zone/);
 assert.doesNotMatch(r.text,/supply|invalidation|H4 demand/);
 assert.deepEqual(writes,[]);
});
test('a tie requires a named frame before preview',async()=>{
 const {ask,writes}=await fixture(102);
 assert.match((await ask('mark nearest demand')).text,/tied/);
 assert.match((await ask('mark H4 demand')).text,/H4 demand zone/);
 assert.deepEqual(writes,[]);
});
test('a different winner must be reviewed before preview',async()=>{
 const {ask,data,writes}=await fixture();
 data['4h']=candles(14400,105);
 assert.match((await ask('box the nearest demand zone')).text,/updated comparison/);
 assert.match((await ask('preview nearest demand')).text,/H4 demand zone/);
 assert.deepEqual(writes,[]);
});
test('panel changes and reset invalidate queued picks',async()=>{
 for(const reset of [false,true]){
  const {env,st,writes}=await fixture();
  const job=M.turn('mark H4 demand',env);
  if(reset)M.release(env);else st.activeChart=2;
  assert.equal((await job.run()).ok,false);
  assert.deepEqual(writes,[]);
 }
});
test('drawing solver never substitutes another box when the selected zone breaks',()=>{
 const bars=candles(3600,102),z=P.zones(bars,'demand')[0];
 const item={frame:'1h',kind:'mtf',name:'H1 demand',zone:{...z,market:'xau',frame:'1h'}};
 const opts={market:'xau',ref:now,fmt:String};
 assert.deepEqual(M.solve(item,bars,opts).shapes.map(x=>x.type),['r','x']);
 assert.ok(M.solve(item,bars,{...opts,market:'xag'}).blocked);
 Object.assign(bars.at(-1),{close:90,low:89});
 assert.ok(M.solve(item,bars,opts).blocked);
});
test('reset while fetching a comparison cannot restore a drawing follow-up',async()=>{
 const {env}=await fixture();
 let resolve;
 env.candles=()=>new Promise(done=>{resolve=done;});
 const job=M.turn('compare demand zones on H4 and H1',env).run();
 M.release(env);
 resolve(candles(14400,100));
 assert.equal((await job).ok,false);
 assert.equal(M.turn('draw it',env),null);
});
