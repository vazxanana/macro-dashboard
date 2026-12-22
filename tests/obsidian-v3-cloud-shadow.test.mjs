import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {cloudMarketReader,readCloudBootstrap,warmCloudTransport,watchMarketPublication} from '../council/obsidian-v3-cloud-shadow.mjs';

const t=1796870100,bar=time=>({time,open:12,close:12,low:11,high:13,volume:2,complete:true});
test('cloud market input uses one fixed read-only origin, without credentials',async()=>{
  let call;
  const read=cloudMarketReader({clock:()=>t*1000,request:async(url,init)=>{
    call={url,init};return new Response(JSON.stringify({src:'OANDA',inst:'XAU_USD',tf:'5m',
      bars:[bar(t-300),{...bar(t),live:true}]}));
  }});
  const result=await read('XAU_USD',20);
  assert.equal(call.url.origin,'https://aureumdesk.co.uk');assert.equal(call.url.pathname,'/md/bars');
  assert.equal(call.url.searchParams.get('observe'),String(t*1000));
  assert.equal(call.init.headers,undefined);
  assert.equal(call.init.redirect,'error');
  assert.equal(result.candles[0].complete,true);assert.equal(result.candles[1].complete,false);
  await assert.rejects(read('https://elsewhere.test',20),/unsupported/);
  await assert.rejects(cloudMarketReader({request:async()=>new Response(JSON.stringify({src:'other'}))})('XAU_USD',20),/unexpected/);
});
test('bootstrap rejects unverified input and never exposes future VIX or index closes',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'audited-paper-')),file=join(dir,'seed.json');
  try{
    const rows=Array.from({length:3000},(_,i)=>bar(t-(3000-i)*300)), start=Date.UTC(2025,0,1)/1000;
    const doc={source:'oanda-unsmoothed-mid-m5',history:{xau:rows,nas100:rows},
      daily:Array.from({length:7},(_,i)=>[start+i*86400,10,20]),
      vix:Array.from({length:253},(_,i)=>[new Date((start+i*86400)*1000).toISOString().slice(0,10),10])};
    await writeFile(file,JSON.stringify(doc));
    const {readContext}=await readCloudBootstrap(file), through=start+6*86400;
    // without price steps a real signal reads as 'symbol-units-not-ready' and the proof counts it as a failure (22 Dec 2026)
    for(const k of ['xau','nas100'])assert.ok(readContext({through}).contract[k].tickSize>0);
    assert.equal(readContext({through}).nasdaqSpx.length,6);
    assert.equal(readContext({through}).vix.size,6);
    doc.history.xau[2999].complete=false;
    await writeFile(file,JSON.stringify(doc));
    await assert.rejects(readCloudBootstrap(file),/market data invalid/);
  }finally{await rm(dir,{recursive:true,force:true});}
});
test('rate limits and upstream advice do not become retryable failures',async()=>{
  for(const [status,expected] of [[429,'http-rate-limited'],[403,'http-unauthorized'],[503,'http-upstream']]){
    const read=cloudMarketReader({request:async()=>new Response('private provider detail',{status,headers:{'Retry-After':'30'}})});
    await assert.rejects(read('NAS100_USD',20),error=>error.code===expected&&error.name==='Error'&&!error.message.includes('private'));
  }
  const read=cloudMarketReader({request:async()=>new Response('',{status:502})});
  await assert.rejects(read('NAS100_USD',20),error=>error.code==='http-upstream'&&error.name==='MarketTransportError');
});

 test('transport warming only performs bounded public HEAD without credentials or prices',async()=>{
 const calls=[];
 assert.equal(await warmCloudTransport({request:async(u,o)=>{
   calls.push([u.href,o]);return new Response(null,{status:200});
 }}),true);
 assert.equal(calls.length,2);
 for(const [url,opts] of calls){
   assert.equal(url,'https://aureumdesk.co.uk/robots.txt');
   assert.equal(opts.method,'HEAD');assert.equal(opts.credentials,'omit');
   assert.equal(opts.redirect,'error');assert.ok(opts.signal instanceof AbortSignal);
 }
 assert.equal(await warmCloudTransport({request:async()=>new Response(null,{status:503})}),false);
 });

test('publication diagnostic preserves the reader and reports timings without values',async()=>{
  let now=t*1000+400;
  const reports=[],value={candles:[{time:new Date(t*1000).toISOString(),complete:false,price:789}]};
  const err=new DOMException('private upstream text','TimeoutError');
  const read=watchMarketPublication(async (inst)=>{
    now+=140;if(inst==='NAS100_USD')throw err;return value;
  },{clock:()=>now,report:r=>reports.push(r)});
  assert.equal(await read('XAU_USD',3301),value);
  assert.deepEqual(reports,[]);
  assert.equal(await read('XAU_USD',20),value);
  await assert.rejects(read('NAS100_USD',20),e=>e===err);
  assert.deepEqual(reports.map(r=>[r.market,r.requestedMs,r.receivedMs,r.state]),[
    ['xau',540,680,'current-provisional'],['nas100',680,820,'timeout']
  ]);
  assert.ok(!JSON.stringify(reports).match(/789|private upstream/));
});
