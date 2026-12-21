import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {cloudMarketReader,readCloudBootstrap} from '../council/obsidian-v3-cloud-shadow.mjs';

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
