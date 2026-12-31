import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {studyCheckpoint}=createRequire(import.meta.url)('../assets/pet-tasks.js');
function fixture(){
  const reference={market:'xau',frame:'1h',families:{ema:[20],sma:[],wma:[],hma:[]},note:'private'};
  const stop={market:'xag',frame:'30m',note:'private'};
  return {reference,targets:[stop,{market:'wtico',frame:'1h'}],limit:2,tolerance:0,index:1,at:1000,spent:1,added:0,
    receipts:[{...stop,tolerance:5,added:1,kept:0}],inline:reference,
    ledger:[{...stop,before:'[1,1]["xag","30m",[]]',after:'[1,1]["xag","30m",["ema 40"]]',list:[{t:'ema',n:40,note:'private'}]}],
    deferred:[{market:'eurusd',frame:'30m',note:'private'}],survey:{selected:{}},job:{approval:true},lessonToken:Symbol(),training:'private'};
}
test('Study checkpoint keeps independent verified records and excludes approval and learning context',()=>{
  const route=fixture(),saved=studyCheckpoint(route,600999);
  assert.deepEqual(Object.keys(saved).sort(),['reference','targets','tolerance','limit','index','at','spent','added','receipts','ledger','deferred','inline','pausedAt'].sort());
  assert.equal(saved.pausedAt,600999);assert.equal(saved.at,1000);assert.equal(saved.inline,true);
  assert.doesNotMatch(JSON.stringify(saved),/private|approval|survey|training/);
  assert.deepEqual(saved.deferred,[{market:'eurusd',frame:'30m'}]);
  route.reference.families.ema.pop();route.ledger[0].list[0].n=42;route.receipts[0].kept=7;
  assert.deepEqual(saved.reference.families.ema,[20]);assert.deepEqual(saved.ledger[0].list,[{t:'ema',n:40}]);
  assert.equal(saved.receipts[0].kept,0);
});
test('Study checkpoint accepts an idle unstarted route without optional fields',()=>{
  const route=fixture();route.index=0;route.spent=0;route.receipts=[];
  delete route.ledger;delete route.inline;delete route.deferred;
  const saved=studyCheckpoint(route,1000);
  assert.deepEqual(saved.ledger,[]);assert.deepEqual(saved.deferred,[]);assert.equal(saved.inline,false);
});
test('Study checkpoint rejects expired, busy, incomplete receipt, partial, invalid or completed state',()=>{
  for(const time of [999,601000,NaN])assert.equal(studyCheckpoint(fixture(),time),null);
  for(const change of [
    r=>r.busy=true,r=>r.added=1,r=>r.index=2,r=>r.spent=3,r=>r.spent=0,r=>r.receipts=[],
    r=>r.receipts[0].market='xau',r=>r.targets.reverse(),r=>r.reference.families.ema=[501],
    r=>r.tolerance=26,r=>r.ledger[0].list[0].n=42,r=>r.deferred=[r.targets[1]]
  ]){
    const route=fixture();change(route);assert.equal(studyCheckpoint(route,1500),null,String(change));
  }
});
