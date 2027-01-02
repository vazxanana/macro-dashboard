import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { expectedKeysOk } = createRequire(import.meta.url)('../api/_chart-trade.js');
const a='a'.repeat(43), b='b'.repeat(43), keys=[a,b];
const first={state:'open',lots:0.25,price:101,stop:99,target:104};
const copies={[a]:first,[b]:{...first,lots:0.5,target:null}};
const ok=(snapshot,ks=keys)=>expectedKeysOk(ks,'edit',undefined,undefined,snapshot);

test('reviewed edit requires the exact key set and one complete snapshot per copy',()=>{
  assert.equal(ok(copies),true);
  assert.equal(ok({[a]:{...first,state:'resting'}},[a]),true);
  for(const ks of [[],[a],[b,b],[a,null],[a,b,'c'.repeat(43)]])assert.equal(ok(copies,ks),false);
  for(const v of [undefined,null,[],{},Object.create(copies),{[a]:first},{...copies,other:first},
      {...copies,[a]:null},{...copies,[b]:{...first,state:'resting'}}])
    assert.equal(ok(v),false);
  assert.equal(expectedKeysOk(undefined,'edit',undefined,undefined,copies),false);
  assert.equal(expectedKeysOk(keys,'edit',a,undefined,copies),false);
  assert.equal(expectedKeysOk(keys,'edit',undefined,{[a]:1,[b]:1},copies),false);
});

test('invalid states, missing levels and non-numeric fields cannot be reviewed',()=>{
  for(const field of Object.keys(first)){
    const absent={...first};
    delete absent[field];
    assert.equal(ok({...copies,[a]:absent}),false,field);
    const bad=field==='state'?['closed','unconfirmed','',1,null]:[0,-1,'1',NaN,Infinity,true,{},[],undefined];
    if(field!=='target')bad.push(null);
    for(const value of bad)assert.equal(ok({...copies,[a]:{...first,[field]:value}}),false,field+' '+String(value));
  }
  assert.equal(ok({...copies,[a]:{...first,other:1}}),false);
});

test('other actions refuse edit snapshots and ordinary manual edits remain available',()=>{
  for(const act of ['cancel','close','close-open','half','breakeven','stop']){
    assert.equal(expectedKeysOk(keys,act,undefined,undefined,copies),false);
    assert.equal(expectedKeysOk(undefined,act,undefined,undefined,copies),false);
  }
  assert.equal(expectedKeysOk(undefined,'edit',a),true);
  assert.equal(expectedKeysOk(undefined,'edit',undefined),true);
});
