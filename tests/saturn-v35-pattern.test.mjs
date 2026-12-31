import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {routePattern}=createRequire(import.meta.url)('../assets/pet-tasks.js');
function completed(){
  const targets=[{market:'xag',frame:'30m'},{market:'wtico',frame:'1h'}];
  return {
    reference:{market:'xau',frame:'1h',families:{ema:[20],sma:[10],wma:[],hma:[]}},
    targets,receipts:targets.map((target,i)=>({...target,tolerance:i?5:2,added:i,kept:2-i})),
    limit:3,tolerance:2,index:2,spent:1
  };
}
test('Route pattern captures only the requested settings in an independent template',()=>{
  const route=completed();
  const expected={source:{market:'xau',frame:'1h'},targets:structuredClone(route.targets),limit:3,tolerance:2};
  route.targets[0].note='not part of a learned template';
  const pattern=routePattern(route);
  route.targets[0].frame='1h';route.reference.market='xag';
  assert.deepEqual(pattern,{...expected,key:JSON.stringify(expected)});
});
test('Route pattern ignores observed costs, study periods and relaxed tolerances but distinguishes order and limits',()=>{
  const route=completed(),key=routePattern(route).key;
  route.reference.families.ema=[50];route.receipts[0].tolerance=25;
  route.receipts[0].added=2;route.receipts[0].kept=0;route.spent=3;
  assert.equal(routePattern(route).key,key);
  route.targets.reverse();route.receipts.reverse();
  assert.notEqual(routePattern(route).key,key);
  route.targets.reverse();route.receipts.reverse();route.limit=4;
  assert.notEqual(routePattern(route).key,key);
});
test('Route pattern rejects incomplete, reordered, duplicated and invalid route records',()=>{
  for(const mutate of [
    r=>r.index--,r=>r.receipts.pop(),r=>r.receipts.reverse(),
    r=>{r.targets[1]=r.targets[0];r.receipts[1]={...r.receipts[1],...r.targets[0]};},
    r=>r.reference.frame='3h',r=>r.reference.market='unknown',r=>r.targets[0].market='unknown',
    r=>r.limit=9,r=>r.limit=0,r=>r.tolerance=NaN,r=>r.spent=2,r=>r.receipts[0].tolerance=26,
    r=>r.receipts[0].kept=-1,r=>r.receipts[1].kept=11,r=>r.receipts[0].added=0.5
  ]){
    const route=completed();mutate(route);assert.equal(routePattern(route),null,String(mutate));
  }
  assert.equal(routePattern(null),null);
});
