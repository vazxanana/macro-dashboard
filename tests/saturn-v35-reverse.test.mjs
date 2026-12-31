import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {reverseRouteSteps,bridgeSnapshot}=createRequire(import.meta.url)('../assets/pet-tasks.js');
function stop(market='xau',frame='1h',panel='[1,1]',labels=['ema 20','rsi 14','rsi 14'],list=[{t:'sma',n:2},{t:'hma',n:500}]){
  const key=indicators=>panel+bridgeSnapshot({ready:true,market,frame,indicators}).fingerprint;
  return {market,frame,before:key(labels),after:key([...labels,...list.map(x=>x.t+' '+x.n)]),list};
}
test('Reverse steps invert verified stop order and fingerprints without aliasing records',()=>{
  const ledger=[stop(),stop('xag','30m','[null,null]'),stop('xau','4h','[1,null]')];
  const original=structuredClone(ledger),steps=reverseRouteSteps(ledger);
  assert.deepEqual(steps,original.toReversed().map(s=>({...s,before:s.after,after:s.before})));
  steps[0].list[0].n=40;assert.deepEqual(ledger,original);
});
test('Reverse steps require a complete exact addition delta and retain all prior copies',()=>{
  const entry=stop(),lost=stop('xau','1h','[1,1]',['ema 20','rsi 14']);
  for(const invalid of [
    {...entry,after:lost.after},{...entry,after:entry.before},{...entry,list:entry.list.slice(1)},
    stop('xau','1h','[1,1]',['sma 2']),stop('xau','1h','[1,1]',[],[{t:'ema',n:3},{t:'ema',n:3}]),
    stop('xau','1h','[1,1]',[],[{t:'rsi',n:14}]),{...entry,list:[]},{...entry,list:[{t:'ema',n:501}]}
  ])assert.equal(reverseRouteSteps([invalid]),null);
});
test('Reverse steps reject changed destinations, extra panels, duplicate stops and malformed records',()=>{
  const entry=stop();
  for(const invalid of [null,[],[entry,entry],[null],[{...entry,market:'xag'}],[{...entry,frame:'30m'}],
    [stop('xau','1h','[2,1]')],[{...entry,after:entry.after.replace('[1,1]','[1,null]')}],
    [{...entry,before:'[1,1]nonsense'}],[{...entry,after:entry.after+' '}]
  ])assert.equal(reverseRouteSteps(invalid),null);
});
