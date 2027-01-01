import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

async function fixture(){
 const now=1800000000,st={activeChart:1,ready:true},reads=[],writes=[];
 const bars=step=>Array.from({length:90},(_,i)=>({time:now-(90-i)*step,open:100,low:99,high:101,close:100}));
 const env={now:()=>now*1000,chartState:()=>({...st}),engine:()=>({last:null}),
  drawingChart:()=>({market:()=> 'xau',interval:()=> '1h',bars:()=>bars(3600)}),
  candles:async(k,f)=>{reads.push([k,f]);return bars({'1d':86400,'4h':14400,'30m':1800,'15m':900,'5m':300}[f]);},
  desk:async a=>writes.push(a),deskCan:()=>false};
 const ask=q=>M.turn(q,env).run();
 await ask('analyse gold h4 h1 m15');
 reads.length=0;
 return {env,st,ask,reads,writes};
}
test('spoken replacements preserve untouched timeframes and the original market',async()=>{
 const {ask,reads,writes}=await fixture();
 assert.match((await ask('Sorry, I meant thirty minutes, not fifteen minutes')).text,/H4, H1, M30/);
 assert.deepEqual(reads,[['xau','4h'],['xau','30m']]);
 assert.match((await ask('not H4, I meant daily')).text,/Daily, H1, M30/);
 assert.match((await ask('replace the shortest timeframe with M5')).text,/Daily, H1, M5/);
 assert.deepEqual(writes,[]);
});
test('a correction preserves ranking or zone scope, never drawing it',async()=>{
 const {ask,writes}=await fixture();
 await ask('compare support on H4 and H1');
 await ask('which one has the most touches?');
 const support=await ask('replace H1 with M15');
 assert.match(support.text,/M15 support/);
 assert.doesNotMatch(support.text,/resistance/);
 await ask('compare demand zones on H4 and H1');
 assert.match((await ask('add M15 to that comparison')).text,/M15 demand/);
 assert.doesNotMatch((await ask('remove H4 from the reading')).text,/H4 demand|supply/);
 assert.deepEqual(writes,[]);
});
test('ambiguous, duplicate or absent replacements retain the comparison without fetching candles',async()=>{
 const {ask,reads}=await fixture();
 for(const q of ['I meant M5','replace H4 with H1','replace daily with M5'])assert.equal((await ask(q)).ok,false);
 assert.deepEqual(reads,[]);
 assert.match((await ask('replace H4 with daily')).text,/Daily, H1, M15/);
});
test('queued changes do not cross panels or outlive a newer reading',async()=>{
 const {env,st,reads,ask}=await fixture();
 const pending=M.turn('replace H1 with M5',env);
 st.activeChart=2;
 assert.equal((await pending.run()).ok,false);
 assert.deepEqual(reads,[]);
 st.activeChart=1;
 await ask('replace H4 with daily');
 assert.equal((await pending.run()).ok,false);
});
