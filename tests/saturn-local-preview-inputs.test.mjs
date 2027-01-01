import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const I=createRequire(import.meta.url)('../assets/saturn-indicators.js');

async function fixture(request){
 let now=10000;
 const actions=[];
 const env={now:()=>now,desk:async x=>actions.push(x)};
 const ask=q=>I.turn(q,env).run();
 assert.ok((await ask('make an indicator of '+request)).ok);
 return {env,actions,ask,expire:()=>{now+=16*60000;}};
}
test('individual plots use their own data windows while the complete preview needs the longest',async()=>{
 const {ask,actions}=await fixture('EMA 20 and SMA 50');
 assert.match((await ask('explain the first plot')).text,/20 complete candles/);
 assert.match((await ask('what data does it use?')).text,/close.*\nAllow 50 complete candles/);
 assert.match((await ask('how many bars for plot 2?')).text,/50 complete candles/);
 assert.equal((await ask('explain plot 8')).ok,false);
 assert.deepEqual(actions,[]);
});
test('the RSI seed and both smoothing windows count toward full Stochastic RSI history',async()=>{
 const {ask}=await fixture('stochastic RSI 14 12 3 2');
 assert.match((await ask('explain plot one')).text,/28 complete candles/);
 assert.match((await ask('how many candles do I need?')).text,/29 complete candles/);
 assert.match((await ask('what are the limitations?')).text,/flat range/);
});
test('volume and session limits are clear without applying anything',async()=>{
 const {ask,actions}=await fixture('VWAP');
 const reply=await ask('does it repaint?');
 assert.match(reply.text,/volume/);
 assert.match(reply.text,/session day/);
 assert.match(reply.text,/open candle/);
 assert.deepEqual(actions,[]);
});
test('queued replies cannot describe a discarded, expired or superseded draft',async()=>{
 for(const mode of ['release','expire','edit']){
  const {ask,env,expire}=await fixture('EMA 20 and SMA 50');
  const old=I.turn('explain the formula',env);
  if(mode==='release')I.release(env);
  if(mode==='expire')expire();
  if(mode==='edit')await ask('remove plot 1');
  assert.equal((await old.run()).ok,false);
 }
});
