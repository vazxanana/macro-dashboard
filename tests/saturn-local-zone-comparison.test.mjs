import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const M=require('../assets/saturn-mtf.js');
const row=(f,low,high,extra={})=>({f,r:{zones:{},relevant:{demand:{low,high,visits:0}},...extra}});
const report=(...reads)=>M.zoneReport({reads,price:101,fmt:x=>x.toFixed(2)},['demand']);
test('compare absolute gaps and show the common interval across unequal zones',()=>{
  const result=report(row('4h',92,98),row('1h',96,99));
  assert.match(result,/Nearest demand on H1 .*2.00 away/);
  assert.match(result,/H1 and H4 share 96.00 to 98.00/);
});
test('distinguish a shared boundary from an overlap and exclude delayed frames',()=>{
  const result=report(row('4h',92,96),row('1h',96,99),row('15m',100,102,{delayed:true}));
  assert.match(result,/touch at 96.00/);
  assert.match(result,/M15 excluded/);
  assert.doesNotMatch(result,/102.00/);
});
test('a crossed zone is distinguished from the remaining one',()=>{
  const result=report(row('1h',90,95,{zones:{demand:{through:true}}}));
  assert.match(result,/has not confirmed a break/);
  assert.match(result,/90.00 to 95.00/);
});
test('a scoped follow-up reads only the requested frames and cannot preview unrelated drawings',async()=>{
  const now=1800000000,seen=[];
  const bars=step=>Array.from({length:80},(_,i)=>({time:now-(80-i)*step,open:100,low:99,high:101,close:100}));
  const env={now:()=>now*1000,chartState:()=>({ready:true}),engine:()=>({last:null}),
    drawingChart:()=>({market:()=> 'xau',interval:()=> '1h',bars:()=>bars(3600)}),
    candles:async(k,f)=>{seen.push(f);return bars(f==='4h'?14400:900);}};
  await M.turn('analyse gold h1 m15',env).run();
  seen.length=0;
  const r=await M.turn('Compare demand zones on H4 and H1',env).run();
  assert.deepEqual(seen,['4h']);
  assert.match(r.text,/H4 demand/);
  assert.doesNotMatch(r.text,/supply|M15/);
  assert.match((await M.turn('draw it',env).run()).text,/Name the zone/);
  assert.equal(M.turn('do not compare supply zones',env),null);
});
