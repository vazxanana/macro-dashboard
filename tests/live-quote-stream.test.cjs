'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const stream = require('../api/stream.js');
const guard = require('../api/_guard.js');

test('market stream distinguishes snapshots, reconnects, skipped sequences and nontradeable prices', async () => {
  guard._reset();
  const realFetch = globalThis.fetch, now = Date.now;
  const before = ['OANDA_ACCOUNT_ID','OANDA_TOKEN'].map(k => [k, process.env[k]]);
  process.env.OANDA_ACCOUNT_ID = 'fixture-account';
  process.env.OANDA_TOKEN = 'fixture-token';
  let ms = 1000, requests = 0;
  Date.now = () => ms;
  const inst = 'NAS100_USD';
  const price = (n, extra={}) => ({ type:'PRICE', instrument:inst, time: String(1700000000+n/4), status:'tradeable', bids:[{price:'21000.25'}], asks:[{price:'21000.75'}], ...extra });
  const enc = new TextEncoder();
  const chunk = (...rows) => enc.encode(rows.map(r=>JSON.stringify(r)+'\n').join(''));
  globalThis.fetch = async url => {
    assert.match(String(url), /\/pricing\/stream\?instruments=NAS100_USD&snapshot=true$/);
    requests++;
    return {ok:true, body:(async function* () {
      yield chunk(price(1), {type:'HEARTBEAT'});
      if (requests !== 1) return;
      ms += 26; yield chunk(price(2));
      // Two messages are coalesced within one display interval: only seq 4 gets forwarded.
      ms += 1; yield chunk(price(3), price(4,{status:'non-tradeable',tradeable:true}));
      ms += 1; yield chunk(price(5,{instrument:'XAU_USD'}), price(6,{bids:[]}));
      // Allow the scheduled display flush while the upstream connection is still open.
      await new Promise(resolve=>setTimeout(resolve,35));
      ms += 26; yield chunk(price(7,{status:undefined,tradeable:true}));
    })()};
  };
  try {
    const {run} = await import('../cloudflare/src/adapter.mjs');
    const {rewrite} = await import('../cloudflare/src/routes.mjs');
    const request = async (ip) => {
      const req = new Request('https://fixture.invalid/md/stream?sym=nas100',{headers:{'cf-connecting-ip':ip}});
      const url = rewrite(require('../vercel.json').rewrites,new URL(req.url));
      assert.equal(url.pathname,'/api/stream');
      const response = await run(stream,req,url);
      assert.equal(response.status,200);
      assert.match(response.headers.get('content-type'),/^text\/event-stream/);
      const rows = (await response.text()).split('\n\n');
      assert.ok(rows.includes('event: hb\ndata: 1'));
      return rows.filter(s=>s.startsWith('data: ')).map(s=>JSON.parse(s.slice(6)));
    };
    const a = await request('203.0.113.5');
    assert.deepEqual(a.map(({seq,snapshot,ok})=>[seq,snapshot,ok]), [[1,true,true],[2,false,true],[4,false,false],[7,false,true]]);
    assert.deepEqual(a[0],{t:1700000000.25,b:21000.25,a:21000.75,ok:true,instrument:inst,seq:1,snapshot:true});
    const b = await request('203.0.113.6');
    assert.deepEqual(b,[a[0]],'new stream resets sequence and marks first price as a snapshot');
  } finally {
    Date.now = now;
    globalThis.fetch = realFetch;
    for (const [k,v] of before) { if (v===undefined) delete process.env[k]; else process.env[k]=v; }
    guard._reset();
  }
});
