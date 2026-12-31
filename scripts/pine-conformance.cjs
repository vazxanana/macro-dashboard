'use strict';
// Compare only authorized, same-feed reference exports. Never use the local engine to create expected values.
const fs=require('node:fs'),crypto=require('node:crypto'),{performance}=require('node:perf_hooks');
const MS=require('../assets/ms-script'),HTF=require('../assets/astraea-htf');
const tradeFields=new Set(['i','j','t0','t1','ticket','dir','entry','exit','qty','fees','pnl','id','why','stop','risk','target']);
const exactTradeFields=new Set(['i','j','t0','t1','ticket','dir']);
const fillPriceFields=new Set(['entry','exit']);
const stringTradeFields=new Set(['id','why']);
const replayAlertFields=['bar','time','update','confirmed','line','message','frequency'];
const replayAlertFrequencies=new Set(['alert.freq_once_per_bar','alert.freq_once_per_bar_close','alert.freq_all']);
function referenceIdentity(provenance){
 if(provenance.kind!=='independent-engine')return {referenceKind:provenance.kind||'unspecified'};
 const {engine,version}=provenance;
 if(!['pinets','degenview'].includes(engine))throw Error('Independent reference engine must be pinets or degenview');
 if(typeof version!=='string'||!/^(?:[a-f0-9]{40}|v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/.test(version))
  throw Error('Independent reference requires a pinned version or full commit SHA');
 return {referenceKind:'independent-engine',referenceEngine:engine,referenceVersion:version,referenceParityVerified:false};
}
function ordered(value){
 if(Array.isArray(value))return value.map(ordered);
 if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,ordered(value[key])]));
 return value;
}
const sha256=(value)=>crypto.createHash('sha256').update(value).digest('hex');
function validateReference(reference,barCount){
 if(!reference||typeof reference!=='object'||Array.isArray(reference))throw Error('Expected reference outputs');
 if(Object.keys(reference).some(k=>!['plots','trades','realtimeTrace','replayAlertEvents'].includes(k)))throw Error('Unknown reference output');
 const {plots,trades,realtimeTrace,replayAlertEvents}=reference;
 if(plots===undefined&&trades===undefined&&realtimeTrace===undefined&&replayAlertEvents===undefined)throw Error('No reference assertions');
 if(realtimeTrace!==undefined&&(!Array.isArray(realtimeTrace)||!realtimeTrace.length||realtimeTrace.length>512||realtimeTrace.some(t=>{
  if(!t||typeof t!=='object'||Array.isArray(t)||Object.keys(t).some(k=>!['bar','time','confirmed','values'].includes(k)))return true;
  if(!Number.isSafeInteger(t.bar)||t.bar<0||t.bar>=barCount||!Number.isSafeInteger(t.time)||typeof t.confirmed!=='boolean')return true;
  return !Array.isArray(t.values)||!t.values.length||t.values.length>24||t.values.some(x=>x!==null&&!Number.isFinite(x));
 })))throw Error('Each realtime reference row requires bar, time, confirmation, and explicit plot values');
 if(replayAlertEvents!==undefined&&(!Array.isArray(replayAlertEvents)||replayAlertEvents.length>10000||replayAlertEvents.some(a=>{
  if(!a||typeof a!=='object'||Array.isArray(a)||Object.keys(a).length!==replayAlertFields.length||Object.keys(a).some(k=>!replayAlertFields.includes(k)))return true;
  return !Number.isSafeInteger(a.bar)||a.bar<0||a.bar>=barCount||!Number.isSafeInteger(a.time)||
   !Number.isSafeInteger(a.update)||a.update<0||a.update>=512||typeof a.confirmed!=='boolean'||
   !Number.isSafeInteger(a.line)||a.line<1||typeof a.message!=='string'||a.message.length>4096||!replayAlertFrequencies.has(a.frequency);
 })))throw Error('Each replay alert reference requires valid bar, update, confirmation, source line, message, and frequency');
 if(plots!==undefined&&(!Array.isArray(plots)||!plots.length||plots.length>24||plots.some(p=>
  !Array.isArray(p)||p.length!==barCount||p.some(x=>x!==null&&!Number.isFinite(x)))))
  throw Error('Each reference plot must contain one number or null per candle');
 if(trades!==undefined&&(!Array.isArray(trades)||trades.length>50000||trades.some(t=>{
  if(!t||typeof t!=='object'||Array.isArray(t)||!Object.keys(t).length)return true;
  return Object.entries(t).some(([k,v])=>!tradeFields.has(k)||
   (stringTradeFields.has(k)?typeof v!=='string'||!v.length:
    exactTradeFields.has(k)?!Number.isSafeInteger(v):
    (v===null&&!['stop','risk','target'].includes(k))||(v!==null&&!Number.isFinite(v))));
 })))throw Error('Each reference trade must contain supported, explicit expected values');
}

function compare(fixture){
 if(!fixture||typeof fixture.id!=='string'||typeof fixture.source!=='string'||!Array.isArray(fixture.bars)||!fixture.reference||!fixture.provenance?.origin)throw Error('Fixture requires source, candles, reference outputs and origin');
 if(fixture.bars.length<5||fixture.bars.length>50000||fixture.source.length>1000000)throw Error('Fixture exceeds lab bounds');
 const identity=referenceIdentity(fixture.provenance);
 validateReference(fixture.reference,fixture.bars.length);
 const barAtTime=new Map(fixture.bars.map((bar,i)=>[bar.time,i]));
 const tolerance=fixture.tolerance??1e-8;if(!Number.isFinite(tolerance)||tolerance<0||tolerance>0.001)throw Error('Invalid tolerance');
 const tick=fixture.options?.mintick;
 const fillPriceAbsoluteCap=Number.isFinite(tick)&&tick>0?tick/2:Infinity;
 const diffs=[];let checks=0,mismatches=0,firstMismatch=null;
 const check=(path,actual,expected,bar,exact=false,absoluteCap=Infinity)=>{
  checks++;
  // Never apply relative floating-point tolerance to time, counts or bar IDs.
  const equal=typeof expected==='number'&&!exact?
    Number.isFinite(actual)&&Math.abs(actual-expected)<=Math.min(absoluteCap,tolerance*Math.max(1,Math.abs(expected))):actual===expected;
  if(equal)return;
  mismatches++;
  const diff={path,actual,expected};
  if(Number.isInteger(bar)){
   diff.bar=bar;diff.time=fixture.bars[bar]?.time;
   if(!firstMismatch||bar<firstMismatch.bar)firstMismatch=diff;
  }
  if(diffs.length<100)diffs.push(diff);
 };
 const started=performance.now(),p=HTF.prepare(fixture.source,fixture.bars,MS,fixture.baseSec,fixture.external,fixture.options?.timeframeInputs,fixture.options),result=MS.run('pine',p.source,p.bars,{...fixture.options,externalSeries:p.externalSeries,baseSec:fixture.baseSec});
 const elapsedMs=performance.now()-started;
 if(fixture.reference.plots){
  check('plot count',result.plots.length,fixture.reference.plots.length,null,true);
  fixture.reference.plots.forEach((expected,i)=>{
   const actual=result.plots[i]?.v||[];
   check('plot '+i+' length',actual.length,expected.length,null,true);
   expected.forEach((v,j)=>check('plot '+i+' bar '+j,actual[j],v,j,Number.isInteger(v)&&Math.abs(v)>=1e9));
  });
 }
 if(fixture.reference.trades){
  if(!result.strategy)throw Error('Trade references require a strategy');
  const actual=result.strategy.trades;
  check('trade count',actual.length,fixture.reference.trades.length,null,true);
  fixture.reference.trades.forEach((expected,i)=>{
   for(const k of Object.keys(expected)){
    const entrySide=['i','entry','t0'].includes(k);
    const bar=entrySide?(expected.i??barAtTime.get(expected.t0)??actual[i]?.i):(expected.j??barAtTime.get(expected.t1)??actual[i]?.j);
    check('trade '+i+' '+k,actual[i]?.[k],expected[k],bar,exactTradeFields.has(k),fillPriceFields.has(k)?fillPriceAbsoluteCap:Infinity);
   }
  });
 }
 if(fixture.reference.realtimeTrace){
  if(!result.realtimeTrace)throw Error('Realtime references require explicit replay updates');
  const actual=result.realtimeTrace;
  check('realtime update count',actual.length,fixture.reference.realtimeTrace.length,null,true);
  fixture.reference.realtimeTrace.forEach((expected,i)=>{
   const row=actual[i],prefix='realtime update '+i+' ';
   for(const k of ['bar','time','confirmed'])check(prefix+k,row?.[k],expected[k],expected.bar,true);
   check(prefix+'plot count',row?.values.length,expected.values.length,expected.bar,true);
   expected.values.forEach((v,j)=>check(prefix+'plot '+j,row?.values[j],v,expected.bar,Number.isInteger(v)&&Math.abs(v)>=1e9));
  });
 }
 if(fixture.reference.replayAlertEvents){
  if(!result.replayAlertEvents)throw Error('Replay alert references require explicit replay updates');
  const actual=result.replayAlertEvents;
  check('replay alert count',actual.length,fixture.reference.replayAlertEvents.length,null,true);
  fixture.reference.replayAlertEvents.forEach((expected,i)=>{
   for(const k of replayAlertFields)check('replay alert '+i+' '+k,actual[i]?.[k],expected[k],expected.bar,true);
  });
 }
 if(!checks)throw Error('No reference assertions');
 return {id:fixture.id,origin:fixture.provenance.origin,...identity,sourceSHA256:sha256(fixture.source),barsSHA256:sha256(JSON.stringify(fixture.bars)),settingsSHA256:sha256(JSON.stringify(ordered({baseSec:fixture.baseSec,options:fixture.options??{},external:fixture.external??{}}))),referenceSHA256:sha256(JSON.stringify(ordered(fixture.reference))),checks,mismatches,passed:mismatches===0,elapsedMs,firstMismatch,diffs,...(result.strategy?.magnifierInterval?{magnifierInterval:result.strategy.magnifierInterval}:{})};
}
if(require.main===module){
 const filenames=process.argv.slice(2);if(!filenames.length){console.error('Usage: node scripts/pine-conformance.cjs authorized-fixture.json [...]');process.exitCode=2;}
 const results=[];for(const filename of filenames){try{const fixture=JSON.parse(fs.readFileSync(filename,'utf8'));results.push(compare(fixture));}catch(e){results.push({file:filename,passed:false,error:String(e.message||e)});}}
 console.log(JSON.stringify({fixtures:results.length,passed:results.filter(x=>x.passed).length,referenceParityVerified:false,results},null,2));if(results.some(x=>!x.passed))process.exitCode=1;
}
module.exports={compare};
