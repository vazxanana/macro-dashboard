import {createRequire} from 'node:module';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const require=createRequire(import.meta.url);
if(!process.env.PINETS_MODULE||!path.isAbsolute(process.env.PINETS_MODULE))throw Error('Set PINETS_MODULE to a separately built, absolute PineTS module path.');
const {PineTS}=await import(pathToFileURL(require.resolve(process.env.PINETS_MODULE)).href);
const assert=require('node:assert/strict');
const HTF=require('../../assets/astraea-htf');
const MS=require('../../assets/ms-script');
const START=1704067200;
const normal=Array.from({length:36},(_,i)=>({time:START+900*i,open:100+i-.5,close:100+i,high:101+i,low:99+i}));
const pack=(b,s)=>({...b,openTime:b.time*1000,closeTime:(b.time+s)*1000-1,volume:1,quoteAssetVolume:0,numberOfTrades:1,takerBuyBaseAssetVolume:0,takerBuyQuoteAssetVolume:0,ignore:0});
const primary=normal.map(b=>pack(b,900));
const secondary=normal.filter((b,i)=>i%4===0).map((b,i)=>pack({...b,close:b.close+3,high:b.high+3},3600));
const provider={
  configure(){},async getSymbolInfo(){return {ticker:'TEST',tickerid:'MOCK:TEST',main_tickerid:'MOCK:TEST',prefix:'MOCK',timezone:'UTC',type:'crypto',session:'24x7',mintick:.001}},
  async getMarketData(_,tf,limit,s,e){const raw=String(tf)==='60'||tf==='1h'?secondary:primary;return raw.filter(x=>(s===undefined||x.openTime>=s)&&(e===undefined||x.openTime<e));}
};
const src='//@version=6\nindicator("Merge Test")\nplot(request.security(syminfo.tickerid,"60",close,gaps=barmerge.gaps_on),"Gap")\nplot(request.security(syminfo.tickerid,"60",close,gaps=barmerge.gaps_off),"Fill")';
(async()=>{
 const oracle=new PineTS(provider,'MOCK:TEST','15',36,START*1000,(START+36*900)*1000);
 const out=await oracle.run(src);
 const p=HTF.prepare(src,normal,MS,900);
 const actual=MS.run('pine',p.source,p.bars,{baseSec:900,externalSeries:p.externalSeries}).plots.map(p=>p.v);
 const expected=['Gap','Fill'].map(k=>out.plots[k].data.map(x=>Number.isFinite(x.value)?x.value:null));
  assert.deepEqual(actual,expected);
 console.log('PineTS differential matched '+actual.flat().length+'/'+expected.flat().length+' closed historical output slots.');
})().catch(e=>{console.error(e);process.exitCode=1});
