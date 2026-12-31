import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {rankRoutines,bridgeSnapshot}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const now=2000000;
const view=bridgeSnapshot({ready:true,market:'gold',frame:'1h',indicators:['EMA 21']});
function routine(market,frame,uses=[],targetFrame=frame,tolerance=0){
  return {at:now-1000,uses,pattern:{source:{market,frame},targets:[{market:'xag',frame:targetFrame}],limit:3,tolerance}};
}
test('Routine ranking prioritizes verified use on the current chart over source similarity',()=>{
  const hit={market:'xau',frame:'1h',at:now-100};
  const ignored=[{...hit,market:'xag'},{...hit,frame:'4h'},{...hit,at:now-1800000},{...hit,at:now+1}];
  const slots=new Map([[4,routine('wtico','30m',[hit])],[3,routine('xau','1h',ignored)],
    [2,routine('xau','30m')],[1,routine('wtico','1h')]]);
  const before=structuredClone(slots);
  const ranked=rankRoutines(slots,view,now);
  assert.deepEqual(ranked.map(x=>[x.slot,x.uses,x.affinity]),[[4,1,0],[3,0,2],[1,0,1],[2,0,1]]);
  assert.deepEqual(ranked[0].adapted,{targets:[{market:'xag',frame:'1h'}],limit:3,tolerance:0});
  assert.deepEqual(slots,before);
});
test('Routine ranking skips expired, future, unrepresentable and incompatible entries',()=>{
  const slots=new Map([
    [1,{...routine('xau','1h'),at:now-1800000}],
    [2,{...routine('xau','1h'),at:now+1}],
    [3,routine('xau','30m',[],'4h')],
    [4,routine('xau','1h',[],'4h')],
    [5,routine('xau','1h',[],'4h',5)]
  ]);
  assert.deepEqual(rankRoutines(slots,view,now).map(x=>x.slot),[5]);
  assert.equal(slots.size,5);
});
test('Routine ranking handles missing usage records and requires current studies',()=>{
  const entry=routine('xau','1h');delete entry.uses;
  const slots=new Map([[1,entry]]);
  assert.equal(rankRoutines(slots,view,now)[0].uses,0);
  assert.deepEqual(rankRoutines(slots,{...view,families:{...view.families,ema:[]}},now),[]);
  assert.deepEqual(rankRoutines(slots,null,now),[]);
});
