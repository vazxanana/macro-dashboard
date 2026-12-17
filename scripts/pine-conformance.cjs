'use strict';
// Compare only authorized, same-feed reference exports. Never use the local engine to create expected values.
const fs=require('node:fs'),crypto=require('node:crypto'),{performance}=require('node:perf_hooks');
const MS=require('../assets/ms-script'),HTF=require('../assets/astraea-htf');
function compare(fixture){
 if(!fixture||typeof fixture.id!=='string'||typeof fixture.source!=='string'||!Array.isArray(fixture.bars)||!fixture.reference||!fixture.provenance?.origin)throw Error('Fixture requires source, candles, reference outputs and origin');
 if(fixture.bars.length<5||fixture.bars.length>50000||fixture.source.length>1000000)throw Error('Fixture exceeds lab bounds');
 const tolerance=fixture.tolerance??1e-8;if(!Number.isFinite(tolerance)||tolerance<0||tolerance>0.001)throw Error('Invalid tolerance');
 const diffs=[];let checks=0,mismatches=0;
 const check=(path,actual,expected)=>{checks++;const equal=typeof expected==='number'?Number.isFinite(actual)&&Math.abs(actual-expected)<=tolerance*Math.max(1,Math.abs(expected)):actual===expected;if(!equal){mismatches++;if(diffs.length<100)diffs.push({path,actual,expected});}};
 const started=performance.now(),p=HTF.prepare(fixture.source,fixture.bars,MS,fixture.baseSec,fixture.external),result=MS.run('pine',p.source,p.bars,{...fixture.options,externalSeries:p.externalSeries,baseSec:fixture.baseSec});
 const elapsedMs=performance.now()-started;
 if(fixture.reference.plots){check('plot count',result.plots.length,fixture.reference.plots.length);fixture.reference.plots.forEach((expected,i)=>{const actual=result.plots[i]?.v||[];check('plot '+i+' length',actual.length,expected.length);expected.forEach((v,j)=>check('plot '+i+' bar '+j,actual[j],v));});}
 if(fixture.reference.trades){const actual=result.strategy?.trades||[];check('trade count',actual.length,fixture.reference.trades.length);fixture.reference.trades.forEach((expected,i)=>{for(const k of Object.keys(expected))check('trade '+i+' '+k,actual[i]?.[k],expected[k]);});}
 if(fixture.reference.openPositions){const actual=result.strategy?.openPositions||[];check('open position count',actual.length,fixture.reference.openPositions.length);fixture.reference.openPositions.forEach((expected,i)=>{for(const k of Object.keys(expected))check('open position '+i+' '+k,actual[i]?.[k],expected[k]);});}
 if(!checks)throw Error('No reference assertions');
 return {id:fixture.id,origin:fixture.provenance.origin,referenceKind:fixture.provenance.kind||'unspecified',sourceSHA256:crypto.createHash('sha256').update(fixture.source).digest('hex'),barsSHA256:crypto.createHash('sha256').update(JSON.stringify(fixture.bars)).digest('hex'),checks,mismatches,passed:mismatches===0,elapsedMs,diffs};
}
if(require.main===module){
 const filenames=process.argv.slice(2);if(!filenames.length){console.error('Usage: node scripts/pine-conformance.cjs authorized-fixture.json [...]');process.exitCode=2;}
 const results=[];for(const filename of filenames){try{const fixture=JSON.parse(fs.readFileSync(filename,'utf8'));results.push(compare(fixture));}catch(e){results.push({file:filename,passed:false,error:String(e.message||e)});}}
 console.log(JSON.stringify({fixtures:results.length,passed:results.filter(x=>x.passed).length,referenceParityVerified:false,referenceExportsCompared:results.filter(x=>x.referenceKind==='tradingview-export').length,referenceExportsPassed:results.filter(x=>x.referenceKind==='tradingview-export'&&x.passed).length,results},null,2));if(results.some(x=>!x.passed))process.exitCode=1;
}
module.exports={compare};