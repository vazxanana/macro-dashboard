import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const I=require('../assets/saturn-indicators.js'),MS=require('../assets/ms-script.js');

async function study(t,formula='sma 2',gap=false){
  const old=globalThis.MS_SCRIPT,writes=[];
  globalThis.MS_SCRIPT=MS;
  t.after(()=>{globalThis.MS_SCRIPT=old;assert.deepEqual(writes,[]);});
  const bars=[2,4,6,8,10,12,999].map((close,i)=>({open:close,high:close+1,low:close-1,close,
    time:1700000000+60*i+(gap&&i>=5?60:0),volume:1}));
  const state={market:'xau',frame:'1m',activeChart:1,ready:true};
  let now=bars.at(-1).time*1000;
  const env={now:()=>now,chartState:()=>state,deskCan:()=>true,desk:async a=>writes.push(a),
    drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,sec:()=>60,replay:()=>false,raw:()=>bars})};
  const ask=async q=>{
    const turn=I.turn(q,env);
    assert.ok(turn,q);
    return (await turn.run()).text;
  };
  assert.match(await ask('make an indicator of '+formula),/Script/);
  return {ask,env,bars,state,advance:ms=>now+=ms};
}
test('review a spoken plot window and navigate its extrema without rerunning the interpreter',async t=>{
 const {ask,env}=await study(t);
 let calls=0;
 globalThis.MS_SCRIPT={run(...args){calls++;return MS.run(...args);}};
 assert.equal(I.ownsComparison('how did plot one move over the last four candles?',env),true);
 assert.match(await ask('how did plot one move over the last four candles?'),/4 available .*mean 8.*Low 5 .*High 11 .*3 up, 0 down, 0 flat/s);
 assert.match(await ask('biggest rise in that window'),/biggest rise .*7\..*Previous 5.*Tied readings/s);
 assert.match(await ask('what fed that stage?'),/close 8/);
 assert.match(await ask('next window candle'),/next .*9\./);
 assert.match(await ask('highest value in that window'),/highest value .*11\./);
 assert.match(await ask('next window candle'),/selection|selected candle is unchanged/);
 assert.equal(calls,1);
});
test('inspect an intermediate series on the same candle window and return to the output',async t=>{
 const {ask}=await study(t);
 await ask('smooth plot 1 with sma 3');
 assert.match(await ask('summarize plot one over three bars'),/Stage 2 .*mean 7/s);
 assert.match(await ask('what about stage one in the same window'),/Stage 1 .*mean 9/s);
 assert.match(await ask('show the output in that window'),/Stage 2 .*mean 7/s);
 assert.match(await ask('review that stage over four bars'),/Choose 1 to 3/);
 assert.match(await ask('lowest value in that window'),/lowest value .*5\./);
});
test('ignore the forming bar and never infer a rise across a recording gap',async t=>{
 const {ask}=await study(t,'sma 2',true);
 assert.match(await ask('review plot 1 for the last two candles'),/mean 10.*0 up, 0 down, 0 flat.*time gap/s);
 assert.match(await ask('biggest rise in that window'),/No such reading/);
 assert.match(await ask('last window candle'),/last .*11\./);
});
test('stale prices require explicit refresh and do not renew the focus lifetime',async t=>{
 const {ask,bars,advance}=await study(t);
 await ask('review plot 1 for four candles');
 Object.assign(bars.at(-2),{close:14,high:15});
 assert.match(await ask('first window candle'),/sample changed/);
 assert.match(await ask('refresh stage window'),/High 12 /);
 advance(120000);
 assert.match(await ask('first window candle'),/expired/);
});
