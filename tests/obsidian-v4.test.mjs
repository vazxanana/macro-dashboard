import test from 'node:test';
import assert from 'node:assert/strict';
import api from '../api/evolve.js';

async function request(u, method='GET') {
  const res = { setHeader(k,v){ this.cache=v; }, status(s){ this.code=s; return this; }, json(data){ this.data=data; } };
  await api.handle({method,query:{portfolio:'v4'}},res,{who:async()=>u && {u},sameOrigin:()=>true});
  assert.equal(res.cache,'private, no-store');
  return res;
}
test('V4 is owner-only and read-only',async()=>{
  assert.equal((await request(null)).code,401);
  assert.equal((await request('member')).code,404);
  assert.equal((await request('owner','POST')).code,405);
});
test('V4 daily results reproduce the selected portfolio',async()=>{
  const {data,code}=await request('owner');
  assert.equal(code,200);
  const months=Object.values(data.months);
  assert.equal(months.length,34);
  let equity=100, trades=0;
  for (const m of months) {
    let growth=1, count=0;
    for (const [n,r] of Object.values(m.days)) { count+=n; growth*=1+r/100; }
    assert.equal(count,Object.values(m.markets).reduce((a,b)=>a+b,0));
    assert.ok(Math.abs((growth-1)*100-m.net)<1e-7);
    equity*=growth;
    trades+=count;
  }
  assert.equal(trades,1456);
  assert.equal(equity.toFixed(3),'152.512');
  assert.equal(data.intradayDD.toFixed(3),'5.576');
});
test('the V4 tab has a script of its own, loaded when it is opened; the shared desk file reads the paper feeds only for an open Obsidian tab', async () => {
  const fs = await import('node:fs'), rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  const page = rd('market-structure.html'), js = rd('assets/ms-obsidian-v4.js'), dt = rd('assets/desk-trades.js');
  assert.ok(page.includes('<template id="ms-v4-src"><script src="/assets/ms-obsidian-v4.js"></script></template>'));
  assert.match(js, /root\.msObsidianV4 = async function/); assert.match(js, /\/api\/evolve\?portfolio=v4/); assert.doesNotMatch(dt, /portfolio=v4/);
  // since 24 Dec 2026 the shared file follows the paper feeds of Obsidian X and True Obsidian: the owner (X: also a member with its switch), and only while that tab is on the screen
  const sync = dt.slice(dt.indexOf('async function syncGold'), dt.indexOf('S.syncing=true')); assert.match(sync, /v\.hidden \|\| document\.hidden \|\| !mayReplay\(k\)\)return;/); assert.match(dt, /function mayReplay\(k\) \{ return k === 'obsidianx' \? mayX\(\) : document\.documentElement\.dataset\.role === 'owner'; \}/); assert.doesNotMatch(sync, /fetch\(/);
  assert.deepEqual([...dt.matchAll(/fetch\('([^'?]+)/g)].map((m) => m[1]), ['/api/evolve', '/md/bars']);
});
