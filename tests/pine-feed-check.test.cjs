'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const {compareFeeds}=require('../scripts/pine-feed-check.cjs');
const start=1700006400;
const rows=Array.from({length:6},(_,i)=>[start+i*900,1981+i,1984+i,1979+i,1982+i,120+i]);
const csv=(rr,volume=true)=>['time,open,high,low,close'+(volume?',volume':''),...rr.map(r=>r.slice(0,volume?6:5).join(','))].join('\n');
test('match normalizes explicit time zones and exposes incomplete volume evidence',()=>{
 const candidate=rows.map(([t,...rest])=>[new Date(t*1000).toISOString(),...rest]);
 const r=compareFeeds(csv(rows),csv(candidate,false));
 assert.equal(r.aligned,true);assert.equal(r.sharedCandles,6);assert.equal(r.pairedVolumeRows,0);
 assert.equal(r.volumeFullyCompared,false);assert.equal(r.referenceParityVerified,false);
});
test('same candle count and dates cannot hide an interior gap or a close mismatch',()=>{
 const gap=rows.map(r=>r.slice());gap[2][0]+=60;
 const r=compareFeeds(csv(rows),csv(gap));
 assert.equal(r.differingCandles,2);
 assert.equal(r.firstDifference.kind,'missing-candidate-candle');
 assert.equal(r.firstDifference.time,start+1800);
 const value=rows.map(r=>r.slice());value[3][4]+=.01;value[3][5]++;
 const p=compareFeeds(csv(rows),csv(value));
 assert.deepEqual(p.firstDifference.differingFields,['close','volume']);
 assert.equal(p.firstDifference.time,start+2700);
 assert.equal(p.firstDifference.reference.close+0.01,p.firstDifference.candidate.close);
});
test('price field counts and signed ticks are exact-input diagnostics, never a tolerance',()=>{
 const candidate=rows.map(r=>r.slice());candidate[2][4]-=.01;candidate[2][5]+=3;
 const same=compareFeeds(csv(rows),csv(rows),{mintick:.01});
 assert.deepEqual(same.priceFields,{compared:24,matched:24,differing:0});
 const r=compareFeeds(csv(rows),csv(candidate),{mintick:.01});
 assert.equal(r.aligned,false);
 assert.equal(r.firstDifference.utc,new Date((start+1800)*1000).toISOString());
 assert.deepEqual(r.priceFields,{compared:24,matched:23,differing:1});
 assert.deepEqual(r.firstDifference.fieldDeltas.map(x=>[x.field,x.approxTicks]),[['close',-1],['volume',undefined]]);
 assert.equal(r.firstDifference.fieldDeltas[1].delta,3);
 assert.throws(()=>compareFeeds(csv(rows),csv(rows),{mintick:0}),/positive finite instrument tick size/);
});
test('CLI reports pass, first differing timestamp, and malformed CSV as separate results',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pine-feed-'));
 try{
  const args=['ref.csv','aureum.csv'].map(f=>path.join(dir,f));
  fs.writeFileSync(args[0],csv(rows));
  const run=s=>{fs.writeFileSync(args[1],s);return spawnSync(process.execPath,[path.join(__dirname,'../scripts/pine-feed-check.cjs'),...args],{encoding:'utf8'});};
  assert.equal(run(csv(rows)).status,0);
  const clipped=run(csv(rows.slice(1)));assert.equal(clipped.status,1);
  assert.equal(JSON.parse(clipped.stdout).firstDifference.time,start);
  const malformed=run(csv(rows).replace(/^time/,'timestamp'));assert.equal(malformed.status,2);assert.match(malformed.stderr,/Missing or ambiguous column time/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
