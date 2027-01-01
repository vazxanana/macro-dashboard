import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';
import P from '../assets/saturn-planner.js';
const now=1800000000;
function bars(sec,low,count){
 return Array.from({length:90},(_,i)=>({time:now-(90-i)*sec,open:100,close:100,
  high:i===30||i===60?105:101,low:i>=10&&i<=count*10&&i%10===0?low:99}));
}
async function fixture(tied=false){
 const data={'1h':bars(3600,97,2),'4h':bars(14400,tied?97:95,4)};
 const st={activeChart:1,layout:2,market:'xau',frame:'1h',ready:true};
 const writes=[];
 const env={chartState:()=>({...st}),now:()=>now*1000,engine:()=>({last:null}),
  drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,bars:()=>data['1h']}),
  deskCan:()=>false,desk:async a=>writes.push(a),candles:async(k,f)=>data[f]};
 const ask=q=>(M.turn(q,env)||P.turn(q,env)).run();
 await ask('analyse gold h1 h4');
 await ask('compare support on H4 and H1');
 return {env,data,st,writes,ask};
}
test('nearest and most touched select different individual lines',async()=>{
 for(const [cmd,expected] of [['mark nearest support',97],['mark the most touched support',95]]){
  const {ask,writes}=await fixture();
  const r=await ask(cmd);
  assert.match(r.text,new RegExp('support at '+expected));
  assert.doesNotMatch(r.text,/resistance|invalidation/);
  assert.deepEqual(writes,[]);
 }
});
test('price ties require a named timeframe and retain the preview target',async()=>{
 const {ask,env,st,writes}=await fixture(true);
 assert.match((await ask('preview closest support')).text,/tied/);
 assert.match((await ask('mark H4 support')).text,/4 turns/);
 assert.match(P.pendingTarget(env),/panel 1/);
 st.activeChart=2;
 assert.match(P.pendingTarget(env),/chart changed/);
 assert.deepEqual(writes,[]);
});
test('changed winner must be reviewed before creating a preview',async()=>{
 const {ask,data,writes}=await fixture();
 data['4h']=bars(14400,98,4);
 assert.match((await ask('draw the nearest support')).text,/chosen level changed/);
 assert.deepEqual(writes,[]);
});
test('approval cannot silently replace a level after another frame overtakes it',async()=>{
 const {ask,data,writes}=await fixture();
 await ask('preview the nearest support');
 data['4h']=bars(14400,98,4);
 assert.equal((await ask('approve')).ok,false);
 assert.deepEqual(writes,[]);
});
test('a comparison does not imply permission to pick the opposite side',async()=>{
 const {ask,writes}=await fixture();
 assert.match((await ask('mark nearest resistance')).text,/Compare resistance first/);
 assert.deepEqual(writes,[]);
});
