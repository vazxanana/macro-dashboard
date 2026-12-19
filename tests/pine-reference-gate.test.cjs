'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {run}=require('../scripts/pine-reference-gate.cjs');
const first=1700006400;
const values=[100,101,103,105,107,108];
const bars=values.map((p,i)=>[first+i*60,p,p+1,p-1,p,20]);
const csv=(rows,columns,withPlots,override={})=>[columns.join(','),...rows.map((r,i)=>{
 const b=r.slice(0,columns.length-Number(withPlots));if(withPlots)b.push(override[i]??r[4]);return b.join(',');
})].join('\n');
const headers=['time','open','high','low','close','volume'];
const market=csv(bars,headers,false),ref=csv(bars,[...headers,'close plot'],true);
const source='//@version=6\nstrategy("Gate")\nif bar_index==0\n    strategy.entry("long",strategy.long,qty=1)\nif bar_index==2\n    strategy.close("long")\nplot(close,"close plot")';
const spec={id:'synthetic-gate',origin:'Hand-calculated synthetic closes',baseSec:60,plots:['close plot'],
 options:{pointValue:1,mintick:1},volumePolicy:'required',chartWindow:{firstTime:first,lastTime:first+300,rows:6},
 feedContract:{referenceFeed:'fixture A',candidateFeed:'fixture B',instrument:'fixture',session:'UTC 24h',timezone:'UTC',chartType:'standard'}};
const fills=JSON.stringify([{t0:first+60,t1:first+180,dir:1,entry:101,exit:105,qty:1,pnl:4}]);
const input={referenceCSV:ref,candidateCSV:market,source,spec,fills};
test('same-feed gate detects first candle divergence before evaluating Pine or fill assertions',()=>{
 const changed=bars.map(x=>x.slice());changed[1][2]+=1;changed[3][2]+=5;
 const r=run({...input,source:'invalid intentionally',fills:'bad JSON',candidateCSV:csv(changed,headers,false)});
 assert.equal(r.stage,'candles');assert.equal(r.engineRan,false);assert.equal(r.feed.differingCandles,2);
 assert.equal(r.firstDifference.time,first+60);assert.deepEqual(r.firstDifference.differingFields,['high']);
});
test('same-feed gate rejects two mutually clipped exports and unavailable required volume',()=>{
 const partial=run({...input,referenceCSV:csv(bars.slice(1),[...headers,'close plot'],true),candidateCSV:csv(bars.slice(1),headers,false)});
 assert.equal(partial.stage,'window');assert.equal(partial.firstDifference.field,'firstTime');assert.equal(partial.engineRan,false);
 const omitted=run({...input,candidateCSV:csv(bars,headers.slice(0,-1),false)});
 assert.equal(omitted.stage,'volume');assert.equal(omitted.engineRan,false);
});
test('aligned data checks independently calculated plots and fills, never claims total parity',()=>{
 const r=run(input);assert.equal(r.stage,'asserted-agreement');assert.equal(r.execution.passed,true);
 assert.equal(r.referenceParityVerified,false);assert.equal(r.hashes.closedFills.length,64);
 const difference=run({...input,referenceCSV:csv(bars,[...headers,'close plot'],true,{2:99})});
 assert.equal(difference.stage,'plots-or-closed-fills');assert.equal(difference.firstDifference.time,first+120);
 const wrong=run({...input,fills:fills.replace('"exit":105','"exit":104')});
 assert.equal(wrong.firstDifference.path,'trade 0 exit');
 assert.throws(()=>run({...input,spec:{...spec,chartWindow:null}}),/independently/);
});
const mag=require('./fixtures/pine/magnifier-short-limit.json');
const asRows=(candles)=>candles.map(c=>[c.time,c.open,c.high,c.low,c.close,20]);
const independentWindow=(rows)=>({firstTime:rows[0][0],lastTime:rows.at(-1)[0],rows:rows.length});
const childRows=asRows(mag.options.magnifierBars),parentRows=asRows(mag.bars);
const magInput={
 ...input,source:mag.source+'\nplot(close,"close plot")',
 referenceCSV:csv(parentRows,[...headers,'close plot'],true),
 candidateCSV:csv(parentRows,headers,false),
 referenceLowerCSV:csv(childRows,headers,false),candidateLowerCSV:csv(childRows,headers,false),
 spec:{...spec,baseSec:180,options:{...spec.options,mintick:0.25},
  chartWindow:independentWindow(parentRows),
  magnifier:{intervalSec:60,volumePolicy:'required',window:independentWindow(childRows)}},
 fills:JSON.stringify(mag.reference.trades.map(({t0,t1,dir,entry,exit,qty,pnl})=>({t0,t1,dir,entry,exit,qty,pnl})))
};
test('Magnifier gate pins two lower feeds and checks actual intrabar fills',()=>{
 const r=run(magInput);
 assert.equal(r.stage,'asserted-agreement',JSON.stringify(r.execution?.diffs));
 assert.equal(r.execution.magnifierInterval,60);
 assert.equal(r.lowerFeed.sharedCandles,15);
 assert.equal(r.referenceParityVerified,false);
 assert.equal(r.hashes.referenceLowerCSV.length,64);
 const typo=run({...magInput,fills:magInput.fills.replace('"exit":95','"exit":95.25')});
 assert.equal(typo.stage,'plots-or-closed-fills');
 assert.equal(typo.firstDifference.path,'trade 0 exit');
});
test('Magnifier gate refuses unequal, clipped or missing lower evidence before execution',()=>{
 const changed=childRows.map(x=>x.slice());changed[4][3]-=1;
 const mismatch=run({...magInput,source:'invalid deliberately',candidateLowerCSV:csv(changed,headers,false)});
 assert.equal(mismatch.stage,'lower-candles');
 assert.equal(mismatch.engineRan,false);
 assert.equal(mismatch.firstDifference.time,childRows[4][0]);
 const clipped=csv(childRows.slice(1),headers,false);
 const r=run({...magInput,referenceLowerCSV:clipped,candidateLowerCSV:clipped});
 assert.equal(r.stage,'lower-window');
 assert.equal(r.engineRan,false);
 assert.throws(()=>run({...magInput,candidateLowerCSV:undefined}),/separate/);
 assert.throws(()=>run({...magInput,spec:{...magInput.spec,options:{magnifierBars:[]}}}),/separate/);
});
test('Magnifier gate stops before replay when both feeds share the same missing child',()=>{
 const children=childRows.filter((_,i)=>i!==4);
 const output=csv(children,headers,false);
 const r=run({...magInput,referenceLowerCSV:output,candidateLowerCSV:output,
  spec:{...magInput.spec,magnifier:{...magInput.spec.magnifier,window:independentWindow(children)}}});
 assert.equal(r.stage,'lower-coverage');
 assert.equal(r.engineRan,false);
 assert.equal(r.firstDifference.reference,childRows[4][0]);
});
test('Magnifier gate requires recorded child volume when selected and refuses native crossing intervals',()=>{
 const r=run({...magInput,candidateLowerCSV:csv(childRows,headers.slice(0,-1),false)});
 assert.equal(r.stage,'lower-volume');
 assert.equal(r.engineRan,false);
 const invalid={...magInput.spec,baseSec:900,magnifier:{...magInput.spec.magnifier,intervalSec:120}};
 assert.throws(()=>run({...magInput,spec:invalid}),/No cross-boundary fills inferred/);
});
test('Magnifier gate detects a strategy that left magnification off',()=>{
 const r=run({...magInput,source:magInput.source.replace('use_bar_magnifier=true','use_bar_magnifier=false')});
 assert.equal(r.stage,'magnifier-not-used');
 assert.equal(r.engineRan,true);
 assert.equal(r.passed,false);
});
test('closed-fill comparison does not invent a liquidation on the final bar',()=>{
 const open='//@version=6\nstrategy("Still open")\nif bar_index==0\n    strategy.entry("long",strategy.long,qty=1)\nplot(close,"close plot")';
 const r=run({...input,source:open,fills:'[]'});
 assert.equal(r.passed,true,JSON.stringify(r.execution?.diffs));
});
test('CLI validates separate evidence files and returns a distinct mismatch exit status',()=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
 const {spawnSync}=require('node:child_process');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pine-reference-cli-'));
 try{
  const args=['referenceCSV','candidateCSV','source','spec','fills','referenceLowerCSV','candidateLowerCSV'].map(key=>{
   const file=path.join(dir,key);
   fs.writeFileSync(file,typeof magInput[key]==='string'?magInput[key]:JSON.stringify(magInput[key]));
   return file;
  });
  const cli=(argv)=>spawnSync(process.execPath,[require.resolve('../scripts/pine-reference-gate.cjs'),...argv],{encoding:'utf8'});
  const pass=cli(args);
  assert.equal(pass.status,0,pass.stderr);
  assert.equal(JSON.parse(pass.stdout).execution.magnifierInterval,60);
  fs.writeFileSync(args[4],magInput.fills.replace('"exit":95','"exit":96'));
  const wrong=cli(args);
  assert.equal(wrong.status,1,wrong.stderr);
  assert.equal(JSON.parse(wrong.stdout).firstDifference.path,'trade 0 exit');
  fs.unlinkSync(args[6]);fs.linkSync(args[5],args[6]);
  const alias=cli(args);
  assert.equal(alias.status,2);
  assert.match(alias.stderr,/separate reference and candidate/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
