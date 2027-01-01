import test from 'node:test';
import assert from 'node:assert/strict';
import { gateHistory, liquidationHistory } from '../cloudflare/src/saturn-liquidations.mjs';

const now = 1798799443987, end = Math.floor(now / 1000) - 1;
const origin = 'https://fixture.invalid/api/saturn-liquidations';
const row = (time, extra = {}) => ({
  time, contract: 'BTC_USDT', size: '240', order_size: '-100', order_price: '47500',
  fill_price: '50000', left: '9999', private_note: 'secret-value', ...extra
});
function fixture({ rows = () => [], metadata, deribit = false } = {}) {
  const calls = [], ranges = [];
  const fetcher = async (input, options) => {
    const url = new URL(input);
    calls.push({ url, options });
    const contract = url.pathname.split('/').at(-1);
    if (url.hostname === 'www.deribit.com') {
      if (!deribit) return new Response('service unavailable', { status: 503 });
      return Response.json({ result: { trades: [{
        instrument_name: url.searchParams.get('instrument_name'), timestamp: now - 500,
        trade_id: 'internal-id', direction: 'buy', amount: 100, price: 50000, liquidation: 'T'
      }] } });
    }
    if (url.pathname.includes('/contracts/')) {
      return Response.json(metadata ?? { name: contract, quanto_multiplier: contract === 'BTC_USDT' ? '0.0001' : '0.01' });
    }
    const from = Number(url.searchParams.get('from')), to = Number(url.searchParams.get('to'));
    ranges.push([from, to]);
    const result = rows(from, to, url.searchParams.get('contract'));
    return result instanceof Response ? result : Response.json(result);
  };
  return { calls, ranges, fetcher };
}

test('24 disjoint inclusive windows end at the last completed second and preserve coincident orders', async () => {
  const f = fixture({ rows: (lo, hi) => [row(lo), row(lo), row(hi)] });
  const report = await gateHistory('btc', now, f.fetcher);
  assert.equal(f.ranges.length, 24);
  for (const [i, range] of f.ranges.sort((a,b) => b[0] - a[0]).entries()) {
    assert.deepEqual(range, [end - i * 3600 - 3599, end - i * 3600]);
  }
  assert.equal(report.from, (end - 86399) * 1000);
  assert.equal(report.to, end * 1000 + 999);
  assert.equal(report.coveredSeconds, 86400);
  assert.equal(report.partial, false);
  assert.equal(report.count, 72);
  assert.equal(report.long, 72 * 500);
  assert.equal(report.short, 0);
  assert.ok(f.calls.slice(1).every(({url}) => url.searchParams.get('limit') === '1000' && url.searchParams.get('contract') === 'BTC_USDT'));
});

test('signed ETH partial orders use fill price, decimal quantities and contract multiplier, not position size or reserved left', async () => {
  const {fetcher} = fixture({rows: (lo, hi, contract) => hi !== end ? [] : [
    row(lo, { contract, size: '3.2', order_size: '-0.2', fill_price: '1500' }),
    row(hi, { contract, size: '-12.2', order_size: '1.5', fill_price: '1600' }),
    row(hi - 1, { contract, size: '-2', order_size: '0.5', fill_price: '1700' })
  ]});
  const report = await gateHistory('eth', now, fetcher);
  assert.equal(report.unit, 'USDT');
  assert.equal(report.long, 3);
  assert.equal(report.short, 32.5);
  assert.equal(report.count, 3);
  assert.deepEqual(report.peaks.find(p => p.side === 'short'), {side:'short',price:1600,value:24,at:end*1000});
  assert.doesNotMatch(JSON.stringify(report), /secret-value|order_price|private_note/);
});

test('saturated pages are replaced with two inclusive child windows, without double counting', async () => {
  const {ranges, fetcher} = fixture({rows: (lo, hi) => {
    if (hi === end && lo === end - 3599) return Array(1000).fill(row(lo));
    return lo >= end - 3599 ? [row(lo), row(hi)] : [];
  }});
  const report = await gateHistory('btc',now,fetcher);
  assert.equal(ranges.length,26);
  assert.deepEqual(ranges.slice(-2),[[end-3599,end-1800],[end-1799,end]]);
  assert.equal(report.count,4);
  assert.equal(report.long,2000);
  assert.equal(report.coveredSeconds,86400);
  assert.equal(report.partial,false);
});

test('persistent saturation caps the number of requests and cannot claim complete coverage', async () => {
  const {ranges,fetcher} = fixture({rows: lo => Array(1000).fill(row(lo))});
  const report = await gateHistory('btc',now,fetcher);
  assert.equal(ranges.length,36);
  assert.equal(report.partial,true);
  assert.equal(report.count,30000);
});

test('bad contracts and multipliers never fan out to the history reader', async () => {
  for (const metadata of [{name:'ETH_USDT',quanto_multiplier:'0.01'}, ...['0','-1','0.5oops',null,true,[]].map(quanto_multiplier => ({name:'BTC_USDT',quanto_multiplier}))]) {
    const f=fixture({metadata});
    await assert.rejects(gateHistory('btc',now,f.fetcher));
    assert.equal(f.ranges.length,0);
  }
  await assert.rejects(gateHistory('xau',now,()=>assert.fail('no unknown market request')));
});

test('bad timestamps, contract, sides, price and missing values leave good rows intact with explicit partial flag', async () => {
  const {fetcher} = fixture({rows:(lo,hi)=>hi!==end?[]:[
    null, row(lo-1),row(hi+1),row(lo+0.1),row(lo,{contract:'ETH_USDT'}),row(lo,{size:'-100'}),
    row(lo,{size:0}),row(lo,{order_size:'1'}),row(lo,{order_size:null}),row(lo,{fill_price:'0'}),
    row(lo,{fill_price:'1e3'}),row(lo,{fill_price:[]}),row(lo)
  ]});
  const report=await gateHistory('btc',now,fetcher);
  assert.equal(report.skipped,12);
  assert.equal(report.count,1);
  assert.equal(report.long,500);
  assert.equal(report.partial,true);
});

test('provider failures, redirects, malformed JSON and oversized pages are gaps, never zero-liquidation readings',async()=>{
  const variants=[()=>new Response(null,{status:429}),()=>Response.redirect('https://fixture.invalid/other'),()=>new Response('{'),()=>({}),()=>Array(1001).fill(null),()=>{throw Error('offline');}];
  const f=fixture({rows:(lo,hi)=>variants[(end-hi)/3600]?.()??[]});
  const report=await gateHistory('btc',now,f.fetcher);
  assert.equal(report.partial,true);
  assert.equal(report.coveredSeconds,18*3600);
  assert.equal(report.count,0);
  await assert.rejects(gateHistory('btc',now,fixture({rows:variants[0]}).fetcher));
});

test('endpoint accepts only the two explicit GET markets, without touching providers for other requests',async()=>{
  const f=fixture();
  for(const suffix of ['','?market=BTC','?market=__proto__','?market=xau','?market=btc%26limit%3D2']){
    assert.equal((await liquidationHistory(new Request(origin+suffix),f)).status,400);
  }
  const bad=await liquidationHistory(new Request(origin+'?market=eth',{method:'POST'}),f);
  assert.equal(bad.status,405);
  assert.equal(bad.headers.get('allow'),'GET');
  assert.equal(f.calls.length,0);
});

test('shared cache separates markets and never forwards request credentials or unrelated parameters',async()=>{
  const f=fixture({rows:(lo,hi,contract)=>hi===end?[row(lo,{contract})]:[],deribit:true});
  const store=new Map();
  const cache={match:key=>store.get(key.url)?.clone(),put:(key,res)=>{assert.equal([...key.headers].length,0);store.set(key.url,res);}};
  const read=market=>liquidationHistory(new Request(origin+'?market='+market+'&redirect=secret-value',{
    headers:{Authorization:'Bearer secret-value',Cookie:'user=secret-value'}
  }),{fetcher:f.fetcher,cache,now});
  const btc=await read('btc');
  assert.equal(btc.status,200);
  assert.equal(btc.headers.get('cache-control'),'public, max-age=180');
  const payload=await btc.json();
  assert.deepEqual(payload.venues.map(v=>v.venue),['Gate','Deribit']);
  assert.doesNotMatch(JSON.stringify(payload),/secret-value|internal-id/);
  const before=f.calls.length;
  const hit=await liquidationHistory(new Request(origin+'?market=btc'),{cache,now,fetcher:f.fetcher});
  assert.deepEqual(await hit.json(),payload);
  assert.equal(f.calls.length,before);
  assert.equal((await (await read('eth')).json()).market,'eth');
  assert.deepEqual([...store.keys()],[origin+'?market=btc',origin+'?market=eth']);
  assert.ok(f.calls.length>before);
  for(const {url,options} of f.calls){
    assert.ok(['https://api.gateio.ws','https://www.deribit.com'].includes(url.origin));
    assert.equal(options.redirect,'manual');
    assert.doesNotMatch(url.href+JSON.stringify(options),/secret-value|authorization|cookie/i);
    if(url.hostname==='api.gateio.ws')assert.equal(new Headers(options.headers).get('X-Gate-Size-Decimal'),'1');
  }
});

test('partial provider outages and failed caches leave valid results accessible, total outage returns 503',async()=>{
  const cache={match(){throw Error('offline');},put(){throw Error('quota');}};
  const request=new Request(origin+'?market=btc');
  const f=fixture();
  const one=await liquidationHistory(request,{cache,now,fetcher:f.fetcher});
  assert.equal(one.status,200);
  assert.equal(one.headers.get('cache-control'),'public, max-age=45');
  assert.deepEqual((await one.json()).venues.map(v=>v.venue),['Gate']);
  const none=await liquidationHistory(request,{cache,now,fetcher:async()=>{throw Error('offline');}});
  assert.equal(none.status,503);
  assert.deepEqual((await none.json()).venues,[]);
});
