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
 assert.equal((await post({...create,source:'x'.repeat(20001)})).code,400);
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