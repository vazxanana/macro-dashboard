'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const {checkChart}=require('../scripts/pine-chart-export.cjs');
const start=1700006400;
const source='//@version=6\nindicator("Window")\nplot(close,"Sample")';
const spec={id:'synthetic-window',origin:'Manual sample closes',baseSec:60,plots:['Sample'],
 chartWindow:{firstTime:start,lastTime:start+360,rows:7}};
const rows=Array.from({length:7},(_,i)=>[start+i*60,100,101,99,100,100].join(','));
const csv=rows=>['time,open,high,low,close,Sample',...rows].join('\n');
test('CLI preflights the declared same-run chart window, refusing an otherwise perfect shorter export',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pine-window-'));
 try{
  const args=['chart.csv','strategy.pine','config.json'].map(f=>path.join(dir,f));
  fs.writeFileSync(args[1],source);
  fs.writeFileSync(args[2],JSON.stringify(spec));
  function run(rows){fs.writeFileSync(args[0],csv(rows));return spawnSync(process.execPath,[path.join(__dirname,'../scripts/pine-chart-export.cjs'),...args],{encoding:'utf8'});}
  const ok=run(rows);assert.equal(ok.status,0,ok.stderr);
  const report=JSON.parse(ok.stdout);
  assert.equal(report.chartWindowMatched,true);
  assert.equal(report.referenceParityVerified,false);
  const cropped=run(rows.slice(1));assert.equal(cropped.status,2);assert.match(cropped.stderr,/Chart window mismatch: firstTime/);
  const missing=run(rows.filter((_,i)=>i!==3));assert.equal(missing.status,2);assert.match(missing.stderr,/Chart window mismatch: rows/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('a report without declared chart bounds cannot claim window match',()=>{
 assert.equal(checkChart(csv(rows),source,{...spec,chartWindow:undefined}).chartWindowMatched,false);
 assert.throws(()=>checkChart(csv(rows),source,{...spec,chartWindow:{rows:7}}),/chartWindow requires/);
});
