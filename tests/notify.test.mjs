// node --test tests/notify.test.mjs — desk notifications (api/notify.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { handle } = createRequire(import.meta.url)('../api/notify.js');
const mk = () => { let db = []; return { get: async () => db, put: async (v) => { db = v; }, peek: () => db }; };
const call = async (store, method, who, body, extra = {}) => { const out = {}; const res = { setHeader() {}, status: (c) => { out.code = c; return res; }, json: (b) => { out.body = b; return out; } };
  await handle({ method, body }, res, { env: {}, store, who: async () => who, sameOrigin: () => true, ...extra }); return out; };
const OWNER = { u: 'owner' }, FRED = { u: 'fred' };
test('only the owner sends; members read; guests get nothing', async () => {
  const s = mk();
  assert.equal((await call(s, 'GET', null)).code, 401);
  assert.equal((await call(s, 'POST', FRED, { title: 'hi' })).code, 403);
  assert.equal((await call(s, 'POST', OWNER, {})).code, 400);
  const p = await call(s, 'POST', OWNER, { title: 'Market closed early', body: 'No trades after 17:00 <b>today</b>' }); assert.equal(p.code, 200);
  await call(s, 'POST', OWNER, { body: 'second' });
  const g = await call(s, 'GET', FRED); assert.equal(g.body.items.length, 2); assert.equal(g.body.items[0].body, 'second', 'newest first'); assert.equal(g.body.items[0].title, 'Message from the desk');
  assert.equal((await call(s, 'POST', OWNER, { remove: p.body.item.id })).body.removed, 1); assert.equal(s.peek().length, 1);
  assert.equal((await call(s, 'POST', OWNER, { title: 'x' }, { sameOrigin: () => false })).code, 403, 'cross-site refused');
});

// ── page wiring, quality pass (11 Nov 2026) ──
test('page: a notification that could not be sent or deleted says why; a delete no longer fails without a word', async () => {
  const fs = await import('node:fs'); const html = fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');
  assert.match(html, /function post\(body\) \{ return fetch\(API, \{ method: 'POST'[^\n]*\.catch\(function \(\) \{ return \{ ok: false, st: 0, j: \{\} \}; \}\); \}/, 'offline is an answer, not an unhandled rejection');
  assert.match(html, /function why\(x\) \{ return x\.st === 401 \|\| x\.st === 403 \? 'your owner session has ended\./);
  assert.match(html, /m\.textContent = 'Not sent: ' \+ why\(x\) \+ ' Your text is kept\.'/);
  assert.match(html, /post\(\{ remove: b\.dataset\.del \}\)\.then\(function \(x\) \{ if \(!x\.ok\) \{ b\.disabled = false; b\.textContent = 'Delete'; m\.textContent = 'Not deleted: ' \+ why\(x\);/);
  assert.doesNotMatch(html, /JSON\.stringify\(\{ remove: b\.dataset\.del \}\) \}\)\.then\(load\)/);
});
test('page: the slide-in card does not take the keyboard from someone typing, hands focus back, and "Mark all read" clears it', async () => {
  const fs = await import('node:fs'); const html = fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');
  assert.match(html, /typing = prev && \(\/\^\(INPUT\|TEXTAREA\|SELECT\)\$\/\.test\(prev\.tagName\) \|\| prev\.isContentEditable \|\| document\.querySelector\('dialog\[open\]'\)\);/);
  assert.match(html, /if \(!typing\) setTimeout\(function \(\) \{ var b = c\.querySelector\('\[data-ok\]'\); if \(b\) b\.focus\(\); \}, 60\);/);
  assert.match(html, /var t = prev && prev !== document\.body && document\.contains\(prev\) && prev\.getClientRects\(\)\.length \? prev : bell;/);
  assert.match(html, /badge\(\); var c = document\.querySelector\('\.nt-in'\); if \(c\) c\.remove\(\); \};/);
});

test('the installed app icon shows the unread count (19 Nov 2026): set with the bell badge, cleared at zero and on sign-out', () => {
  const page = fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');
  const b = page.slice(page.indexOf('function badge() {'), page.indexOf('function closePop()'));
  assert.match(b, /navigator\.setAppBadge\(n\)/); assert.match(b, /navigator\.clearAppBadge\(\)/);
  assert.match(page, /window\.msSignOut = function \(\) \{ try \{ if \(navigator\.clearAppBadge\) navigator\.clearAppBadge\(\)/);
});

test('notify: email:true mails the owner and every enabled member once, counts only, a failing sender keeps the notice', async () => {
  const notify = (await import('../api/notify.js')).default || (await import('../api/notify.js'));
  const sent = []; let list = [];
  const store = { get: async () => list, put: async (x) => { list = x; } };
  const users = { a: { email: 'A@x.com' }, b: { email: 'a@x.com' }, c: { email: 'c@x.com', disabled: true }, d: {}, e: { email: 'e@x.com' } };
  const run = (body, send) => new Promise((resolve) => { const res = { h: {}, setHeader() {}, status(c) { this.c = c; return this; }, json(j) { resolve({ c: this.c, j }); } };
    (notify.handle || notify)({ method: 'POST', body, headers: {} }, res, { store, who: async () => ({ u: 'owner' }), sameOrigin: () => true, env: { OWNER_EMAIL: 'o@x.com' }, users, send }); });
  const r = await run({ title: 'T', body: 'Hello', email: true }, async (to, subj) => { sent.push([to, subj]); });
  assert.equal(r.c, 200); assert.deepEqual(sent.map((x) => x[0]).sort(), ['a@x.com', 'e@x.com', 'o@x.com']); assert.equal(JSON.stringify(r.j).includes('@'), false); assert.equal(r.j.email.ok, 3);
  const r2 = await run({ title: 'T2', body: 'Hi', email: true }, async () => { throw new Error('smtp'); });
  assert.equal(r2.c, 200); assert.equal(r2.j.email.failed, 3); assert.equal(list.length, 2);
  const r3 = await run({ title: 'T3', body: 'No mail' }, async () => { sent.push('x'); }); assert.equal(r3.j.email, undefined);
});

test('targeted notices are in-app only, exact, active, and never reach other accounts', async () => {
  const s = mk();
  const users = Object.assign(Object.create({ stranger: { hash: 'c'.repeat(64) } }), {
    fred: { hash: 'a'.repeat(64), email: 'fred@example.invalid' },
    offline: { hash: 'b'.repeat(64), disabled: true }
  });
  let sends = 0;
  const deps = { users, send: async () => { sends++; } };
  const publish = body => call(s,'POST',OWNER,{title:'Private fixture', ...body},deps);
  for (const recipient of ['', null, 'Fred',' fred','stranger','offline','owner','fred@example.invalid'])
    assert.equal((await publish({recipient})).code,400);
  assert.equal((await publish({recipient:'fred',email:true})).code,400);
  assert.equal((await call(s,'POST',FRED,{title:'Not allowed',recipient:'fred'},deps)).code,403);
  assert.deepEqual(s.peek(),[]);
  const p = await publish({recipient:'fred',body:'Personal message'});
  assert.equal(p.code,200);
  assert.deepEqual(Object.keys(p.body.item).sort(),['at','body','id','title']);
  const b = await call(s,'POST',OWNER,{title:'Broadcast fixture'},deps);
  for (const acct of [OWNER,{u:'unrelated'}]) assert.deepEqual((await call(s,'GET',acct,null,deps)).body.items,[b.body.item]);
  const inbox = (await call(s,'GET',FRED,null,deps)).body.items;
  assert.deepEqual(inbox,[b.body.item,p.body.item]);
  assert.equal(sends,0);
  assert.deepEqual((await call(s,'GET',FRED,null,{userList:async()=>{throw new Error('offline');}})).body.items,[b.body.item]);
  users.fred.hash = 'f'.repeat(64);
  assert.deepEqual((await call(s,'GET',FRED,null,deps)).body.items,[b.body.item]);
});

test('targeted notice volume does not evict broadcasts and broadcast volume does not evict private notices', () => {
  const { append } = createRequire(import.meta.url)('../api/notify.js');
  let list = [{id:'broadcast'}];
  for(let i=0;i<101;i++) list=append(list,{id:'personal'+i,recipient:'fred'});
  assert.equal(list.length,101);
  assert.equal(list[0].id,'broadcast');
  for(let i=0;i<101;i++) list=append(list,{id:'broadcast'+i});
  assert.equal(list.length,200);
  assert.equal(list[0].id,'personal1');
});

test('a session accepted by the stale session cache cannot read a notice bound to rotated credentials', async () => {
  const S = createRequire(import.meta.url)('../api/_session.js');
  const env = {SESSION_SECRET:'synthetic test key for desk notices'};
  const s = mk();
  const old = {hash:'1'.repeat(64),role:'reviewer'};
  const fresh = {hash:'2'.repeat(64),role:'reviewer'};
  const users = {freshcheck:fresh};
  const notice = await call(s,'POST',OWNER,{title:'After rotation',recipient:'freshcheck'},{users});
  assert.equal(notice.code,200);
  const oldCache = {...S._cache};
  try {
    async function read(record) {
      S._cache.at = Date.now(); S._cache.users = {freshcheck:record};
      const token=S.issue(env,'freshcheck',record.hash,S.account('freshcheck',record));
      const out={};
      const res={setHeader(){},status(code){out.code=code;return this;},json(body){out.body=body;return this;}};
      await handle({method:'GET',headers:{cookie:S.COOKIE+'='+token}},res,{env,users,store:s});
      assert.equal(out.code,200);
      return out.body.items;
    }
    assert.deepEqual(await read(old),[]);
    assert.deepEqual(await read(fresh),[notice.body.item]);
  } finally { Object.assign(S._cache,oldCache); }
});

test('private handoff stores and returns only whitelisted chart data; delivery, expiry and revoke are isolated', async () => {
  const s = mk();
  const users = { fred:{hash:'a'.repeat(64),email:'test@example.invalid'}, other:{hash:'b'.repeat(64)} };
  const now=Date.UTC(2026,0,1), lifetime=7*86400e3;
  const candles=[{time:100,open:90,high:100,low:80,close:95},{time:160,open:95,high:110,low:90,close:100}];
  const fills=[{entryTime:110,exitTime:165,side:'buy',quantity:null,entryPrice:95,exitPrice:100}];
  const replay={market:'xau',timeframe:'1m',candles,fills};
  const post=(body,who=OWNER,extra={})=>call(s,'POST',who,body,{users,now,...extra});
  const get=async (id,who,extra={})=>{
    const out={}, res={setHeader(k,v){out[k]=v;},status(c){out.code=c;return this;},json(b){out.body=b;}};
    await handle({method:'GET',url:'/api/notify?replay='+id},res,{env:{},store:s,who:async()=>who,users,now,...extra});return out;
  };
  const base={title:'Synthetic replay',recipient:'fred',replay};
  assert.equal((await post(base,FRED)).code,403);
  assert.equal((await post({...base,recipient:'missing'})).code,400);
  assert.equal((await post({...base,recipient:undefined})).code,400);
  assert.equal((await post({title:'No broadcast',replay})).code,400);
  assert.equal((await post({...base,email:true})).code,400);
  assert.equal((await post({...base,replay:{...replay,candles:candles.slice().reverse()}})).code,400);
  assert.equal((await post({...base,replay:{...replay,candles:Array(1001).fill(candles[0])}})).code,400);
  assert.equal((await post({...base,replay:{...replay,fills:[{...fills[0],exitTime:220}]}})).code,400);
  assert.equal(s.peek().length,0);
  const x = await post({...base,replay:{...replay,source:'cannot follow',equity:[0],account:{email:'test@example.invalid'},
    candles:candles.map(c=>({...c,secret:'drop'})),fills:fills.map(f=>({...f,netProfit:4000}))}});
  assert.equal(x.code,200);
  const {id,link}=x.body.item;
  assert.equal(link,'/tester?replay='+id);
  assert.deepEqual(s.peek()[0].replay,replay);
  assert.deepEqual(Object.keys(x.body.item).sort(),['at','body','id','link','title']);
  const list=await call(s,'GET',FRED,null,{users,now});
  assert.deepEqual(list.body.items,[x.body.item]);
  const read=await get(id,FRED);
  assert.equal(read['Cache-Control'],'private, no-store');
  assert.deepEqual(read.body,{replay,expiresAt:new Date(now+lifetime).toISOString()});
  for (const who of [OWNER,{u:'other'}]) assert.deepEqual((await get(id,who)).body,{error:'replay unavailable'});
  assert.equal((await get(id,null)).code,401);
  assert.equal((await get(id,FRED,{now:now+lifetime})).code,404);
  assert.deepEqual((await call(s,'GET',FRED,null,{users,now:now+lifetime})).body.items,[]);
  users.fred.hash='f'.repeat(64);
  assert.equal((await get(id,FRED)).code,404);
  users.fred.hash='a'.repeat(64);
  assert.equal((await post({remove:id})).body.removed,1);
  assert.equal((await get(id,FRED)).code,404);
  assert.deepEqual(s.peek(),[]);
});

test('private handoff refuses ninth live replay and daily or ordinary notices do not evict snapshots', async () => {
  const s=mk(), now=Date.UTC(2026,0,1), users={fred:{hash:'a'.repeat(64)}};
  const replay={market:'xau',timeframe:'1m',candles:[{time:100,open:90,high:100,low:80,close:95}],
    fills:[{entryTime:110,exitTime:130,side:'buy',quantity:1,entryPrice:95,exitPrice:98}]};
  const send=(deps={})=>call(s,'POST',OWNER,{title:'Fixture',recipient:'fred',replay},{users,now,...deps});
  for(let i=0;i<8;i++) assert.equal((await send()).code,200);
  assert.equal((await send()).code,409);
  const {append}=createRequire(import.meta.url)('../api/notify.js');
  let list=s.peek();
  for(let i=0;i<102;i++) list=append(list,{id:'ordinary'+i,at:new Date(now).toISOString(),recipient:'fred'});
  assert.equal(list.filter(x=>x.replay).length,8);
  assert.equal((await send({now:now+7*86400e3})).code,200);
  assert.equal(s.peek().filter(x=>x.replay).length,1);
});

test('Cloudflare adapter handles private replay through the HTTP request and no-store response boundary', async () => {
  const { run } = await import('../cloudflare/src/adapter.mjs');
  const store=mk(), now=Date.UTC(2026,0,1), users={fred:{hash:'a'.repeat(64)}};
  const invoke=(path,who,init)=> {
    const url=new URL(path,'https://aureumdesk.example');
    const req=new Request(url,init);
    return run((q,res)=>handle(q,res,{store,env:{},who:async()=>who,sameOrigin:()=>true,users,now}),req,url,{waitUntil(){}});
  };
  const replay={market:'xau',timeframe:'1m',candles:[{time:100,open:90,high:100,low:80,close:95}],
    fills:[{entryTime:110,exitTime:130,side:'buy',quantity:1,entryPrice:95,exitPrice:98}]};
  const write=await invoke('/api/notify',OWNER,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({title:'Fixture',recipient:'fred',replay})});
  assert.equal(write.status,200);
  const {item}=await write.json();
  const url='/api/notify?replay='+item.id;
  const read=await invoke(url,FRED);
  assert.equal(read.status,200);
  assert.equal(read.headers.get('cache-control'),'private, no-store');
  assert.deepEqual((await read.json()).replay,replay);
  assert.equal((await invoke(url,{u:'other'})).status,404);
});

test('owner can inventory active chart reviews for revocation without receiving candle or fill data',async()=>{
  const s=mk(),now=Date.UTC(2026,0,1),users={fred:{hash:'a'.repeat(64)}};
  const replay={market:'xau',timeframe:'1m',candles:[{time:100,open:90,high:100,low:80,close:95}],
    fills:[{entryTime:110,exitTime:130,side:'buy',quantity:1,entryPrice:95,exitPrice:98}]};
  const sent=await call(s,'POST',OWNER,{title:'Fixture private review',body:'private note',recipient:'fred',replay},{users,now});
  async function inventory(who,time=now){
    const out={},res={setHeader(){},status(c){out.code=c;return this;},json(b){out.body=b;}};
    await handle({method:'GET',url:'/api/notify?handoffs=1'},res,{env:{},store:s,who:async()=>who,users,now:time});return out;
  }
  assert.deepEqual((await inventory(OWNER)).body,{handoffs:[{id:sent.body.item.id,at:sent.body.item.at,recipient:'fred',title:sent.body.item.title,expiresAt:new Date(now+7*86400e3).toISOString()}]});
  assert.equal((await inventory(FRED)).code,403);
  assert.deepEqual((await inventory(OWNER,now+7*86400e3)).body,{handoffs:[]});
});
