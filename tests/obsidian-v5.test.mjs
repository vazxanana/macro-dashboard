import test from 'node:test';
import assert from 'node:assert/strict';
import api from '../api/evolve.js';

const archive = {intradayDD: 9,records:[{id:'v5-1'}],charts:{'v5-1':'bars','v4-1':'other'}};
async function call(u,chart,method='GET') {
  const res = {setHeader(k,v){this.cache=v},status(s){this.code=s;return this},json(data){this.data=data}};
  await api.handle({method,query:{portfolio:'v5',chart}},res,{who:async()=>u && {u},sameOrigin:()=>true,archive});
  assert.equal(res.cache,'private, no-store');
  return res;
}
test('V5 remains private, read only and isolated from V4',async()=>{
  assert.equal((await call(null)).code,401);
  assert.equal((await call('member','v5-1')).code,404);
  assert.equal((await call('owner',null,'POST')).code,405);
  assert.equal((await call('owner','v4-1')).code,404);
  assert.equal((await call('owner','v5-2')).code,404);
  assert.deepEqual((await call('owner')).data,{intradayDD:9,records:archive.records});
  assert.deepEqual((await call('owner','v5-1')).data,{candles:'bars'});
});
