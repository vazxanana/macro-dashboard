'use strict';
// Compare only authorized, same-feed reference exports. Never use the local engine to create expected values.
const fs=require('node:fs'),crypto=require('node:crypto'),{performance}=require('node:perf_hooks');
const MS=require('../assets/ms-script'),HTF=require('../assets/astraea-htf');
function compare(fixture){
 if(!fixture||typeof fixture.id!=='string'||typeof fixture.source!=='string'||!Array.isArray(fixture.bars)||!fixture.reference||!fixture.provenance?.origin)throw Error('Fixture requires source, candles, reference outputs and origin');
 if(fixture.bars.length<5||fixture.bars.length>50000||fixture.source.length>1000000)throw Error('Fixture exceeds lab bounds');
 const tolerance=fixture.tolerance??1e-8;if(!Number.isFinite(tolerance)||tolerance<0||tolerance>0.001)throw Error('Invalid tolerance');
 const diffs=[];let checks=0,mismatches=0,firstMismatch=null;
 const check=(path,actual,expected,bar,exact=false)=>{
  checks++;
  // Never apply relative floating-point tolerance to time, counts or bar IDs.
  const equal=typeof expected==='number'&&!exact?
    Number.isFinite(actual)&&Math.abs(actual-expected)<=tolerance*Math.max(1,Math.abs(expected)):actual===expected;
  if(equal)return;
  mismatches++;
  const diff={path,actual,expected};
  if(Number.isInteger(bar)){
   diff.bar=bar;diff.time=fixture.bars[bar]?.time;
   if(!firstMismatch||bar<firstMismatch.bar)firstMismatch=diff;
  }
  if(diffs.length<100)diffs.push(diff);
 };
 const started=performance.now(),p=HTF.prepare(fixture.source,fixture.bars,MS,fixture.baseSec,fixture.external),result=MS.run('pine',p.source,p.bars,{...fixture.options,externalSeries:p.externalSeries,baseSec:fixture.baseSec});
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
    const bar=['i','entry','t0'].includes(k)?expected.i:expected.j;
    check('trade '+i+' '+k,actual[i]?.[k],expected[k],bar,['i','j','t0','t1','ticket','dir'].includes(k));
   }
  });
 }
 if(!checks)throw Error('No reference assertions');
 return {id:fixture.id,origin:fixture.provenance.origin,referenceKind:fixture.provenance.kind||'unspecified',sourceSHA256:crypto.createHash('sha256').update(fixture.source).digest('hex'),barsSHA256:crypto.createHash('sha256').update(JSON.stringify(fixture.bars)).digest('hex'),checks,mismatches,passed:mismatches===0,elapsedMs,firstMismatch,diffs};
}
if(require.main===module){
 const filenames=process.argv.slice(2);if(!filenames.length){console.error('Usage: node scripts/pine-conformance.cjs authorized-fixture.json [...]');process.exitCode=2;}
 const results=[];for(const filename of filenames){try{const fixture=JSON.parse(fs.readFileSync(filename,'utf8'));results.push(compare(fixture));}catch(e){results.push({file:filename,passed:false,error:String(e.message||e)});}}
 console.log(JSON.stringify({fixtures:results.length,passed:results.filter(x=>x.passed).length,referenceParityVerified:false,results},null,2));if(results.some(x=>!x.passed))process.exitCode=1;
}
module.exports={compare};