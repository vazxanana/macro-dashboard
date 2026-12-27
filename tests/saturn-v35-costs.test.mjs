import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {omittedCosts,studyFit,bridgeSnapshot}=createRequire(import.meta.url)('../assets/pet-tasks.js');
function chart(market,frame,...indicators){
  const state={ready:true,market,frame,indicators};
  return {...bridgeSnapshot(state),state};
}
const source=chart('gold','1h','EMA 20','EMA 21','SMA 10');
const required={t:'ema',n:20};
test('Omitted costs price each upgrade separately including additions reserved by the fit',()=>{
  const views=[chart('oil','1h'),chart('silver','30m')];
  const fit=studyFit(source,views,3,required);
  const before=JSON.stringify([fit,views]);
  assert.deepEqual(omittedCosts(fit,views,3),[
    {t:'ema',n:21,extra:2,shortfall:1,space:[],incompatible:[]},
    {t:'sma',n:10,extra:2,shortfall:1,space:[],incompatible:[]}
  ]);
  assert.equal(JSON.stringify([fit,views]),before);
});
test('Omitted costs identify capacity after planned edits and reuse exact periods on full charts',()=>{
  const occupied=Array(9).fill('RSI 14');
  const views=[chart('oil','1h','EMA 21',...occupied),chart('silver','30m','SMA 20',...occupied)];
  const fit=studyFit(source,views,3,required);
  assert.deepEqual(omittedCosts(fit,views,3),[
    {t:'ema',n:21,extra:1,shortfall:0,space:[1],incompatible:[]},
    {t:'sma',n:10,extra:1,shortfall:0,space:[0],incompatible:[]}
  ]);
});
test('Omitted costs distinguish fractional periods from extra spending and return no items for a complete fit',()=>{
  const views=[chart('silver','4h'),chart('oil','1h','EMA 21')];
  assert.deepEqual(omittedCosts(studyFit(source,views,2,required),views,2),[
    {t:'ema',n:21,extra:0,shortfall:0,space:[],incompatible:[0]},
    {t:'sma',n:10,extra:1,shortfall:1,space:[],incompatible:[0]}
  ]);
  const exact=[chart('oil','1h')];
  assert.deepEqual(omittedCosts(studyFit(source,exact,3),exact,3),[]);
});
