import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {routeRunCheck}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const reference={market:'xau'},steps=[
 {market:'xag',frame:'1h',before:'first',list:[{t:'ema',n:20}]},
 {market:'wtico',frame:'4h',before:'second',list:[]}
];
const route={reference,index:1,limit:3,spent:2,survey:{at:1000}};
const job={reference,index:1,steps,at:100000,sourceKey:'source'};
const view={market:'xag',frame:'1h',key:'first',state:{ready:true,layout:1,activeChart:1}};
const check=(changes={},edits={},shown=view,now=101000)=>routeRunCheck({...route,...changes},{...job,...edits},{now:()=>now},shown);
test('Route run check accepts an exact remaining budget and zero-cost later stops',()=>{
 assert.equal(check(),null);
 assert.equal(check({index:2,spent:3},{},{...view,key:'second',market:'wtico',frame:'4h'}),null);
 assert.match(check({spent:3}),/budget/i);
});
test('Route run check independently expires approval and survey without accepting clock reversal',()=>{
 assert.equal(check({survey:{at:99999}},{},view,129999),null);
 for(const now of [99999,130000,NaN])assert.match(check({survey:{at:99999}},{},view,now),/approval expired/i);
 assert.equal(check({},{},view,120999),null);
 assert.match(check({},{},view,121000),/survey expired/i);
 assert.match(check({survey:{at:101001}}),/survey expired/i);
});
test('Route run check binds reference identity and the approved range of stops',()=>{
 assert.match(check({reference:{...reference}}),/reference changed/i);
 for(const index of [0,1.5,3])assert.match(check({index}),/position/i);
});
test('Route run check refuses stale keys, switched destinations and multiple panels',()=>{
 for(const patch of [{key:'private key'},{market:'xau'},{frame:'4h'},{state:{layout:2,activeChart:1}}]){
  const reason=check({},{},{...view,...patch});
  assert.ok(reason);assert.doesNotMatch(reason,/private key|xau|4h/i);
 }
 assert.ok(check({},{},null));
});
