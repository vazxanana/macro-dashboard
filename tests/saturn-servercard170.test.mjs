import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { expectedKeysOk } = createRequire(import.meta.url)('../api/_chart-trade.js');
const a='a'.repeat(43), b='b'.repeat(43), keys=[a,b], lots={[b]:1,[a]:0.1};
for (const act of ['half','breakeven']) {
  test(act+' requires a positive numeric lot count per reviewed account',()=>{
    assert.equal(expectedKeysOk(keys,act,undefined,lots),true);
    for (const bad of [undefined, null, [], 'bad', 1, {}, {[a]:1}, {...lots,extra:1}, Object.create(lots),
      ...[null,NaN,Infinity,'1',0,-1,true,{},[]].map(v=>({...lots,[b]:v}))])
      assert.equal(expectedKeysOk(keys,act,undefined,bad),false);
    for (const bad of [undefined, [], [a,a], [a], [null,b]])
      assert.equal(expectedKeysOk(bad,act,undefined,lots),false);
    assert.equal(expectedKeysOk(keys,act,a,lots),false);
    assert.equal(expectedKeysOk(undefined,act,a),true);
  });
}
test('other operations cannot silently ignore reviewed volumes',()=>{
  for(const act of ['close','cancel','close-open','stop','edit','target','part']) {
    assert.equal(expectedKeysOk(keys,act,undefined,lots),false);
    assert.equal(expectedKeysOk(undefined,act,undefined,lots),false);
  }
});
