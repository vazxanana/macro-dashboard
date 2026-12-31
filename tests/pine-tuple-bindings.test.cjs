'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),MS=require('../assets/ms-script');
const bars=Array.from({length:8},(_,i)=>({time:i*60,open:100+i,high:102+i,low:99+i,close:101+i}));
for(const version of [5,6])for(const openScripts of [false,true]){
 const suffix=' v'+version+' editor='+openScripts;
 const run=body=>MS.run('pine','//@version='+version+'\nindicator("Tuple bindings")\npair() => [3,7]\n'+body+'\nplot(close)',bars,{baseSec:60,openScripts});
 test('tuple identifiers are new within their own scope'+suffix,()=>{
  for(const body of ['[a,a]=pair()','a=1\n[a,b]=pair()','[a,b]=pair()\na=2','[a,b]=pair()\n[c,b]=pair()',
    'a=1\n[a,b]=if true\n    pair()\nelse\n    pair()','[a,a]=switch\n    => pair()',
    'if false\n    [a,a]=pair()','bad(int a) =>\n    [a,b]=pair()\n    b',
    'for i=0 to 1\n    [i,b]=pair()']){
   assert.throws(()=>run(body),/already declared.*line [456]/,body);
  }
 });
 test('tuple declaration grammar rejects invalid separators and typed elements'+suffix,()=>{
  for(const lhs of ['[a b]','[a,b,]','[a,,b]','[int a,b]','[a.b]','[]']){
   assert.throws(()=>run(lhs+'=pair()'),/tuple declaration.*line 4/i,lhs);
   assert.throws(()=>run(lhs+'=if true\n    pair()'),/tuple declaration.*line 4/i,lhs);
  }
 });
 test('local shadowing, sibling scopes, repeated discards and reassignment'+suffix,()=>{
  const body=['a=11','b=0','if bar_index%2==0','    [a,_]=pair()','    b:=a','else','    [_,a]=pair()','    b:=a',
    '[_,_]=pair()','[c,d]=pair()','d:=c+1','plot(a)','plot(b)','plot(d)'].join('\n');
  assert.deepEqual(run(body).plots.slice(0,3).map(p=>p.v),[Array(8).fill(11),[3,7,3,7,3,7,3,7],Array(8).fill(4)]);
 });
}
