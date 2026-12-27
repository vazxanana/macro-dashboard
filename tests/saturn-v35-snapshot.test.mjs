import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const Tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const chart={ready:true,market:'XAU/USD',frame:'H1',indicators:['EMA 100','ema 9','EMA 9','SMA 2','HMA 500','WMA 14','RSI 14']};
const read=changes=>Tasks.bridgeSnapshot({...chart,...changes});

test('Bridge snapshot separates moving average families, sorts numerically and preserves input',()=>{
 const original=structuredClone(chart),snapshot=read();
 assert.deepEqual(snapshot.families,{ema:[9,100],sma:[2],wma:[14],hma:[500]});
 assert.equal(snapshot.market,'xau');assert.equal(snapshot.frame,'1h');assert.deepEqual(chart,original);
 assert.deepEqual(read({indicators:[]}).families,{ema:[],sma:[],wma:[],hma:[]});
});
test('Bridge snapshot canonical markets and intervals round trip through the task planner',()=>{
 for(const market of ['Gold','Silver','Oil','EURUSD','GBPUSD']){
  const snapshot=read({market,frame:'15 minutes'});
  const [add]=Tasks.plan('add EMA 20 on '+snapshot.market+' '+snapshot.frame);
  assert.equal(add.market,snapshot.market);assert.equal(add.frame,'15m');assert.equal(add.do,'ind');
 }
});
test('Bridge snapshot retains duplicate counts and non-average labels in a stable fingerprint',()=>{
 const before=read().fingerprint;
 assert.equal(before,read({market:'gold',frame:'1h',indicators:[...chart.indicators].reverse()}).fingerprint);
 for(const changes of [{market:'silver'},{frame:'4h'},{indicators:chart.indicators.filter((_,i)=>i!==2)},
  {indicators:[...chart.indicators,'MACD']},{indicators:[...chart.indicators.slice(0,-1),'RSI 15']}]){
  assert.notEqual(read(changes).fingerprint,before);
 }
});
test('Bridge snapshot rejects partial, unreadable, ambiguous and truncated data',()=>{
 for(const invalid of [null,undefined,{}, {get ready(){throw new Error('not loaded')}}])assert.equal(Tasks.bridgeSnapshot(invalid),null);
 for(const changes of [{ready:false},{ready:1},{market:'gold and oil'},{market:['gold']},{frame:'1h 4h'},{frame:10},
  {indicators:null},{indicators:[null]},{indicators:['']},{indicators:Array(2)},{indicators:Array(12).fill('EMA 2')},
  {indicators:['X'.repeat(25)]}])assert.equal(read(changes),null);
});
test('Bridge snapshot rejects missing, fractional, duplicated-token and out-of-range periods',()=>{
 for(const name of ['EMA','SMA','WMA','HMA'])for(const ending of ['','20',' -5',' 0',' 1',' 501',' 999',' 020',' 20.5',' 20 30',' 20x',' 20\n']){
  assert.equal(read({indicators:[name+ending]}),null,name+ending);
 }
});
