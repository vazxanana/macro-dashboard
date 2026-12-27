import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {studyFit,bridgeSnapshot}=createRequire(import.meta.url)('../assets/pet-tasks.js');
function chart(market,frame,...indicators){
  const state={ready:true,market,frame,indicators};
  return {...bridgeSnapshot(state),state};
}
const source=chart('gold','1h','EMA 20','EMA 21','SMA 10');
const first={t:'ema',n:20},second={t:'ema',n:21},third={t:'sma',n:10};
test('Study fit maximizes exact periods across all charts with individual capacity limits',()=>{
  const occupied=Array(9).fill('RSI 14');
  const views=[chart('oil','1h','EMA 21',...occupied),chart('silver','30m','SMA 20',...occupied)];
  const original=JSON.stringify([source,views]);
  assert.deepEqual(studyFit(source,views,4),{
    reference:{market:'xau',frame:'1h',families:{ema:[21],sma:[10],wma:[],hma:[]}},
    kept:[second,third],omitted:[first],cost:2
  });
  assert.deepEqual(studyFit(source,views,2,first).kept,[first]);
  assert.equal(studyFit(source,views,1,first),null);
  assert.equal(JSON.stringify([source,views]),original);
});
test('Study fit prefers lower cost before source order and enforces a required study',()=>{
  const views=[chart('silver','1h','SMA 10'),chart('oil','1h','SMA 10')];
  assert.deepEqual(studyFit(source,views,2).kept,[first,third]);
  assert.deepEqual(studyFit(source,views,2,second).kept,[second,third]);
  assert.deepEqual(studyFit(source,views,0).kept,[third]);
  assert.equal(studyFit(source,views,4,{t:'wma',n:10}),null);
});
test('Study fit omits fractional targets and refuses invalid input sizes or an empty fit',()=>{
  const slow=chart('silver','4h');
  assert.deepEqual(studyFit(source,[slow],1).kept,[first]);
  assert.equal(studyFit(source,[slow],3,second),null);
  assert.equal(studyFit(source,[slow],0),null);
  assert.equal(studyFit(source,[],1),null);
  assert.equal(studyFit(source,Array(5).fill(slow),8),null);
  const oversized={...source,families:{...source.families,ema:Array.from({length:11},(_,i)=>i+2)}};
  assert.equal(studyFit(oversized,[slow],8),null);
});
