import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const js = readFileSync(new URL('../assets/ms-tj.js',import.meta.url),'utf8');
const range = (start,end) => {
  const pos = js.indexOf(start), stop = js.indexOf(end,pos);
  assert.ok(pos >= 0 && stop > pos);
  return js.slice(pos,stop);
};

// Exercise the real read and stream handlers with a deliberately late network response.
function fixture() {
  const requests = [], session = new Map([['account','first']]);
  const root = new EventTarget();
  const context = {
    root, D:{addEventListener() {},visibilityState:'hidden'}, $:()=>null,
    signedIn:()=>true, ONLINE:true, sessKey:()=>'account', J:{shown:false},
    ls:(k,v)=>v===undefined ? session.get(k) : session.set(k,v),
    fetch:(_url,options)=>new Promise(resolve=>requests.push({resolve,options})),
    drawChips(){}, drawAccs(){}, drawPop(){}, setTimeout:()=>0, clearTimeout(){},
    TextDecoder, AbortController, CustomEvent
  };
  const handlers = runInNewContext(
    range('  async function ct(body','  // 1 ── the account chips')+
    range('  async function loadBalances','  // Home is two layouts:')+
    '({loadBalances,liveOpen,liveClose,applyBal,resetBalances,BAL,NUM})', context);
  return {...handlers,requests,session};
}
test('a late fallback cannot replace newer account figures',async()=>{
  const f=fixture(), read=f.loadBalances(true);
  f.applyBal({accounts:[{id:'one',balance:42}]});
  assert.equal(f.requests[0].options.signal.aborted,true);
  f.requests[0].resolve(Response.json({accounts:[{id:'one',balance:1}]}));
  await read;
  assert.equal(f.BAL.data.accounts[0].balance,42);
  assert.equal(f.BAL.busy,false);
});
test('a revoked connection cannot clear the replacement session',async()=>{
  const f=fixture(), old=f.liveOpen();
  f.session.set('account','second');
  f.resetBalances();
  f.applyBal({accounts:[{id:'new',balance:77}]});
  f.requests[0].resolve(Response.json({},{status:401}));
  await old;
  assert.equal(f.session.get('account'),'second');
  assert.equal(f.BAL.data.accounts[0].balance,77);
  f.NUM.set('new|b',{v:77});
  f.resetBalances();
  assert.equal(f.NUM.size,0);
  assert.equal(f.BAL.data,null);
});
