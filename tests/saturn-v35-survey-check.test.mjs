import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {surveyCheck}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const targets=[{market:'xau',frame:'1h'},{market:'xag',frame:'15m'}];
const views=targets.map((target,i)=>({...target,key:'private-'+i}));
const route={targets,index:1,survey:{views,at:1000}};
test('Survey check accepts only the active stop inside the two-minute window',()=>{
 const before=structuredClone(route);
 for(const now of [1000,120999])assert.equal(surveyCheck(route,{...views[1]},now),null);
 for(const now of [999,121000,NaN,Infinity])assert.match(surveyCheck(route,views[1],now),/expired/i);
 assert.deepEqual(route,before);
});
test('Survey check validates saved and current destinations against the target even with matching keys',()=>{
 for(const view of [null,views[0],{...views[1],market:'xau'},{...views[1],frame:'1h'}]){
  assert.match(surveyCheck(route,view,1000),/destination/i);
  assert.match(surveyCheck({...route,survey:{at:1000,views:[views[0],view]}},views[1],1000),/destination/i);
 }
 assert.match(surveyCheck({...route,index:2},views[1],1000),/destination/i);
});
test('Survey check rejects changed or missing settings without leaking chart details',()=>{
 for(const key of ['secret settings','',undefined]){
  const reason=surveyCheck(route,{...views[1],key},1000);
  assert.match(reason,/settings changed/i);assert.doesNotMatch(reason,/private|secret|xag|15m/i);
 }
 const missing={...route,survey:{at:1000,views:targets}};
 assert.match(surveyCheck(missing,targets[1],1000),/settings changed/i);
});
