const {test} = require('node:test');
const assert = require('node:assert/strict');
const {handle} = require('../api/profile');
const S = require('../api/_session');
const env={SESSION_SECRET:'local profile tests only'};
const hash='a'.repeat(64);
const deps={ownerHash:async()=>({hash}),users:{macro:{name:'Macro',hash,role:'viewer'},fred:{name:'Fred',hash,role:'reviewer'},gone:{disabled:true}}};
const photo='data:image/jpeg;base64,/9j/2Q==';
test('only the primary owner can update an active member portrait',async()=>{
  const records={macro:{name:'Existing',banner:'kept'},fred:{name:'Fred'}};
  const store={get:async k=>records[k],put:async(k,v)=>{records[k]=v;}};
  async function call(u,body,method='POST'){
    const cookie=u ? S.COOKIE+'='+S.issue(env,u,hash,{name:u,role:u==='owner'?'owner':'reviewer'}) : '';
    const res={setHeader(){},status(n){this.code=n;return this;},json(data){this.data=data;}};
    await handle({headers:{cookie},method,body,query:body},res,{env,deps,store});
    return res;
  }
  const body={memberPhoto:'macro',photo};
  assert.equal((await call(null,body)).code,401);
  for (const u of ['macro','fred']) for (const method of ['GET','POST'])
    assert.equal((await call(u,{memberPhoto:'fred',photo},method)).code,403);
  for (const memberPhoto of ['unknown','owner','gone','../other'])
    assert.equal((await call('owner',{memberPhoto,photo})).code,404);
  assert.equal((await call('owner',{...body,name:'Changed'})).code,400);
  assert.equal((await call('owner',{...body,photo:'bad'})).code,400);
  assert.equal((await call('owner',body)).code,200);
  assert.deepEqual((await call('owner',{memberPhoto:'macro'},'GET')).data,{photo});
  assert.equal(records.macro.name,'Existing');
  assert.equal(records.macro.banner,'kept');
  assert.deepEqual(records.fred,{name:'Fred'});
  assert.equal((await call('fred',{photo})).code,200);
});
