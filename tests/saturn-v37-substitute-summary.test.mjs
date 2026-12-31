import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeSubstituteMarkets}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const option={market:'xag',frame:'30m',count:2,matches:1,private:'secret'};
test('Replacement summary preserves the ranking, limits results and distinguishes conversion from verification',()=>{
  const options=[option,...['eurusd','gbpusd','nas100','uk100'].map(market=>({...option,market,count:1,matches:2}))];
  const text=describeSubstituteMarkets('xau',options);
  assert.match(text,/haven’t checked their current studies.*Silver 30m, 2 convertible durations and 1 linked goal.*1 convertible duration and 2 linked goals/);
  assert.equal(text.match(/convertible duration/g).length,4);
  assert.match(text,/“replace gold with silver”/);
  assert.doesNotMatch(text,/FTSE|secret/);
});
test('Replacement examples use recognized names or canonical IDs',()=>{
  assert.match(describeSubstituteMarkets('nas100',[{...option,market:'wtico'}]),/“replace nas100 with oil”/);
});
test('Missing or invalid substitutes produce no offer',()=>{
  for(const value of [null,[],[null],...[{market:'constructor'},{market:'xau'},{frame:'toString'},{count:-1},{count:12},{matches:'1'},{matches:0}].map(p=>[{...option,...p}])]){
    assert.equal(describeSubstituteMarkets('xau',value),'');
  }
  assert.equal(describeSubstituteMarkets('private',[option]),'');
});
