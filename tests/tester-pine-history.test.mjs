import {test} from 'node:test';
import assert from 'node:assert/strict';
import api from '../api/tester.js';
test('Pine versions stay private, preserve ordinary strategies, reject stale saves and retain bounded history',async()=>{
 const db=new Map([['owner',{strategies:[{id:'one'}]}]]);
 const store={get:async u=>db.get(u),put:async(u,v)=>db.set(u,v)};
 async function post(body,u='owner'){
  const res={setHeader(){},status(s){this.code=s;return this},json(v){this.body=v}};
  await api.handle({method:'POST',headers:{origin:'https://aureumdesk.co.uk',host:'aureumdesk.co.uk'},body},res,{store,deps:{},account:{u},env:{}});
  return res;
 }
 const create={action:'pineSave',name:'test',source:'plot(close)'};
 const made=await post(create);assert.equal(made.code,200);
 const id=made.body.id;
 assert.deepEqual(made.body.revisions[0].spec,{source:create.source});
 const selectable={...create,source:'clock=input.timeframe("240",options=["120","240"])\nplot(close)',timeframeInputs:{clock:'120'}};
 const selected=await post(selectable);assert.equal(selected.code,200);
 const selectableId=selected.body.id;
 const latest=await post({...selectable,id:selectableId,expectedRevision:1,timeframeInputs:{clock:'240'}});
 assert.equal(latest.code,200);
 const history=(await post({action:'pineHistory',id:selectableId})).body.revisions;
 assert.deepEqual(history.map(r=>r.spec.timeframeInputs),[{clock:'240'},{clock:'120'}]);
 assert.equal((await post({action:'pineHistory',id:selectableId},'macro')).code,404);
 assert.equal((await post({...selectable,id:selectableId,expectedRevision:2},'macro')).code,404);
 for(const choices of [{clock:'60'},{other:'120'},['120'],{clock:120},{...Object.fromEntries(Array.from({length:41},(_,i)=>['x'+i,'120']))}])
   assert.equal((await post({...selectable,timeframeInputs:choices})).code,400);
 assert.equal((await post({...selectable,source:selectable.source.replace('clock=','// clock=')})).code,400);
 const set=await post({...create,name:'with settings',inputs:{Fast:3,Longs:true,Kind:'EMA'}});assert.equal(set.code,200);assert.deepEqual(set.body.revisions[0].spec.inputs,{Fast:3,Longs:true,Kind:'EMA'});
 for(const inputs of [['a'],{a:null},{a:{}},{a:'x'.repeat(257)},'x'])assert.equal((await post({...create,inputs})).code,400);
 assert.equal((await post({...selectable,source:selectable.source+'\nclock := "120"'})).code,400);
 const atBudget='x'.repeat(96*1024-Buffer.byteLength(JSON.stringify({source:''})));
 const large=await post({...create,name:'large original',source:atBudget});assert.equal(large.code,200);
 assert.equal((await post({action:'pineHistory',id:large.body.id})).body.revisions[0].spec.source,atBudget);
 for(const source of [atBudget+'x','金'.repeat(34000),'\u0000'.repeat(17000)]){
  const result=await post({...create,source});
  assert.equal(result.code,400);assert.match(result.body.error,/96 KiB/);
 }
 assert.equal((await post({action:'pineHistory',id},'macro')).code,404);
 assert.equal((await post({action:'pineList'},'other')).code,404);
 for(let i=1;i<=11;i++)assert.equal((await post({...create,id,source:'plot('+i+')',expectedRevision:i})).code,200);
 assert.equal((await post({...create,id,expectedRevision:1})).code,409);
 const rows=(await post({action:'pineHistory',id})).body.revisions;
 assert.equal(rows.length,10);assert.equal(rows[0].revision,12);
 assert.equal(rows[1].spec.source,'plot(10)');
 assert.equal(db.get('owner').strategies[0].id,'one');
 assert.equal((await post({action:'pineList'})).body.scripts[0].spec,undefined);
});