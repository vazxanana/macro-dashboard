import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {perform}=createRequire(import.meta.url)('../assets/saturn-control.js');
const auto={a:'auto'},panel={a:'panel',n:2};
function fixture(){
 const calls=[],state={n:2,act:0,k:'gold',tf:'1h'};
 const hands={state:()=>state};
 const page={hands,pet:{do:async x=>{state.act=x.n-1;calls.push('select');}}};
 const doc={querySelector:key=>key==='#cp-b-auto'?{click(){calls.push(state.act);}}:null};
 const env={page,doc,go:()=>calls.push('leave')};
 return {state,calls,env,run:(...steps)=>perform(steps,env)};
}
test('reject impossible or prohibited control sequences before touching the view',async()=>{
 for(const action of [{a:'panel',n:3},{a:'refuse'},{a:'page',k:'studio'}]){
  const f=fixture(),r=await f.run(auto,action,auto);
  assert.equal(r.ok,false);
  assert.match(r.text,/No steps ran/);
  assert.deepEqual(f.calls,[]);
 }
});
test('an intentional panel switch directs the following step',async()=>{
 const f=fixture();
 assert.equal((await f.run(panel,auto)).ok,true);
 assert.deepEqual(f.calls,['select',1]);
});
test('failed steps preserve previous feedback and report the skipped tail',async()=>{
 const f=fixture(),r=await f.run(auto,{a:'drawings',on:true},panel,auto);
 assert.equal(r.ok,false);
 assert.match(r.text,/Pressed Auto.*\nStep 2 of 4.*\nSkipped 2 remaining steps/);
 assert.deepEqual(f.calls,[0]);
});
test('a replacement feed cannot inherit outstanding controls',async()=>{
 const f=fixture();
 f.env.page.hands.navigationGuard=()=>()=>false;
 assert.equal((await f.run(auto,panel)).ok,false);
 assert.deepEqual(f.calls,[0]);
});
test('changing panel while the menu opens prevents the delayed choice',async()=>{
 const f=fixture();
 f.env.doc.querySelector=key=>key==='#cp-pop'?{hidden:false,classList:{contains:()=>true}}:
  {click(){f.calls.push(key);f.state.act=1;}};
 const result=await f.run({a:'sw',k:'vol',on:true},auto);
 assert.match(result.text,/chart changed/);
 assert.deepEqual(f.calls,['#cp-b-type']);
});
test('an interrupted request runs no further controls',async()=>{
 const f=fixture();
 f.env.cancelled=()=>f.calls.length>0;
 const r=await f.run(auto,panel);
 assert.equal(r.ok,false);
 assert.deepEqual(f.calls,[0]);
});
