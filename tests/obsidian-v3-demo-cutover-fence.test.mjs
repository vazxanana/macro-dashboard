import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {makeDemoCutoverFence} from '../council/obsidian-v3-demo-cutover-fence.mjs';

const account={accountId:'1234',key:'a'.repeat(43),kind:'demo',owned:true};
const other={...account,accountId:'5678'};
const ticket='test-attempt-00000000001';
function fixture(){
  const raw=new DatabaseSync(':memory:');
  const db={prepare(q){
    const s=raw.prepare(q);
    const bind=(...args)=>({run:()=>({meta:{changes:s.run(...args).changes}}),first:()=>s.get(...args)});
    return {bind,...bind()};
  }};
  let now=1_798_000_100_000,flat=true,ready=true,stale=false;
  const opts={db,clock:()=>now,readV3Ready:()=>ready,
    readFlat:(a,attempt)=>({...a,attempt,at:stale?now-9000:now,flat,pending:flat?0:1,uncertain:0})};
  return {opts,advance:()=>{now+=5000;},exposure:v=>{flat=!v;},readiness:v=>{ready=v;},stale:v=>{stale=v;}};
}
test('drains both writers and preserves unresolved claims across runner reconstruction',async()=>{
  const f=fixture(), original=await makeDemoCutoverFence(f.opts);
  assert.equal(await original.initialize(account),true);
  assert.equal(await original.initialize(other),true);
  assert.equal(await original.claim(account,'original',0,ticket),true);
  assert.equal(await original.claim(account,'original',0,ticket+'2'),false);
  assert.equal(await original.beginDrain(account,'original',0),true);
  f.advance();
  const restarted=await makeDemoCutoverFence(f.opts);
  assert.equal(await restarted.finishDrain(account,'v3',1),false);
  assert.equal(await restarted.claim(account,'original',0,ticket+'2'),false);
  assert.equal(await restarted.claim(other,'original',0,ticket),true);
  f.exposure(true);
  assert.equal(await restarted.resolveClaim(account,ticket),false);
  f.exposure(false);
  assert.equal(await restarted.resolveClaim(account,ticket),true);
  assert.equal(await restarted.finishDrain(account,'v3',1),true);
  assert.equal(await original.claim(account,'original',0,ticket+'2'),false);
  assert.equal(await restarted.claim(account,'v3',2,ticket+'3'),true);
});
test('refuses live and mismatched owners; rollback and cutover need fresh broker evidence',async()=>{
  const f=fixture(),g=await makeDemoCutoverFence(f.opts);
  assert.equal(await g.initialize({...account,kind:'live'}),false);
  assert.equal(await g.initialize(account),true);
  assert.equal(await g.beginDrain({...account,key:'b'.repeat(43)},'original',0),false);
  assert.equal(await g.beginDrain(account,'original',0),true);
  f.readiness(false);
  assert.equal(await g.finishDrain(account,'v3',1),false);
  f.stale(true);
  assert.equal(await g.finishDrain(account,'original',1),false);
  f.stale(false);
  assert.equal(await g.finishDrain(account,'original',1),true);
  assert.equal(await g.finishDrain(account,'v3',1),false);
});
