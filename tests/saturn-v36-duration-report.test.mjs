import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function durationCoverage\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const read=runInNewContext(body+'\ndurationCoverage');
const report=(source,views)=>structuredClone(read(source,views));
const chart=(frame,parts={})=>({frame,families:{ema:[],sma:[],wma:[],hma:[],...parts}});
test('Duration coverage compares exact elapsed periods and retains source labels and chart order',()=>{
  const base=chart('1h',{ema:[10,20],sma:[55],wma:[10]});
  const views=[chart('30m',{ema:[10,40],sma:[110]}),chart('15m',{ema:[40],sma:[220],wma:[40]})];
  const original=structuredClone([base,views]);
  assert.deepEqual(report(base,views),{rows:[{missing:['EMA 10','WMA 10']},{missing:['EMA 20']}],shared:['SMA 55'],excluded:[],total:4});
  assert.deepEqual([base,views],original);
});
test('Duration coverage excludes a source period everywhere if any destination cannot represent it',()=>{
  const base=chart('1h',{ema:[3,4,8,252],hma:[12]});
  const views=[chart('30m'),chart('4h',{ema:[2]})];
  assert.deepEqual(report(base,views),{
    rows:[{missing:['EMA 8','HMA 12']},{missing:['HMA 12']}],shared:[],excluded:['EMA 3','EMA 4','EMA 252'],total:5
  });
});
test('Duration coverage handles weekly scaling, inclusive bounds and invalid frames',()=>{
  assert.deepEqual(report(chart('1w',{ema:[2]}),[chart('1d',{ema:[14]})]),{rows:[{missing:[]}],shared:['EMA 2'],excluded:[],total:1});
  assert.deepEqual(report(chart('1h',{sma:[250]}),[chart('30m',{sma:[500]})]).shared,['SMA 250']);
  assert.equal(report(chart('1h'),[chart('3h')]),null);
  assert.equal(report(chart('1h'),[]),null);
});
