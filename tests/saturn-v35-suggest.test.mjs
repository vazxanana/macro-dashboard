import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {suggestFrames,bridgeSnapshot}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const source=(frame='1h',period=20)=>bridgeSnapshot({ready:true,market:'gold',frame,indicators:['EMA '+period]});
const silver={market:'xag',frame:null};
test('Suggested intervals use relative duration, exact periods and the requested direction',()=>{
  for(const [mode,frame] of [['faster','30m'],['slower','4h'],['closest','1h']]){
    assert.deepEqual(suggestFrames(source(),[silver],mode),[{market:'xag',frame}]);
  }
  assert.equal(suggestFrames(source('1h',18),[silver],'slower'),null);
  assert.equal(suggestFrames(source('1h',251),[silver],'faster'),null);
  assert.equal(suggestFrames(source('1m'),[silver],'faster'),null);
  assert.equal(suggestFrames(source('1w'),[silver],'slower'),null);
});
test('Suggested intervals preserve explicit choices and reserve the source chart',()=>{
  const targets=[silver,{market:'xag',frame:'30m'},{market:'wtico',frame:'4h'}];
  assert.deepEqual(suggestFrames(source(),targets,'faster'),[
    {market:'xag',frame:'15m'},targets[1],targets[2]
  ]);
  assert.equal(silver.frame,null);
  assert.deepEqual(suggestFrames(source(),[{market:'xau',frame:null}],'closest'),[{market:'xau',frame:'30m'}]);
  assert.deepEqual(suggestFrames(source('15m'),[{market:'xau',frame:null}],'closest'),[{market:'xau',frame:'30m'}]);
});
test('Suggested intervals reject duplicate pairs, invalid charts and impossible exact transfers',()=>{
  for(const targets of [[silver,silver],[{market:'xau',frame:'1h'}],[{market:'unknown',frame:null}],
    [{market:'xag',frame:'3h'}],[],null])assert.equal(suggestFrames(source(),targets,'closest'),null);
  assert.equal(suggestFrames(source(),[silver],'unspecified'),null);
  assert.equal(suggestFrames(source('1h',18),[silver,{market:'wtico',frame:null}],'slower'),null);
});
