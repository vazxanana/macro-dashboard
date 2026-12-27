import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const D=createRequire(import.meta.url)('../assets/pet-desk.js');
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function chartStudyCoverage\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const frames=source.match(/var TF_NAME = \{[^}]+\};/)[0];
const read=runInNewContext(frames+'\nconst intervalOrder=Object.keys(TF_NAME);\n'+body+'\nchartStudyCoverage',{D});
const coverage=(chart,views)=>structuredClone(read(chart,views));
const snapshot=(market,frame,values={})=>({market,frame,families:{ema:[],sma:[],wma:[],hma:[],...values}});
const base=snapshot('xau','1h',{ema:[10,20],sma:[30],hma:[5]});
test('Chart coverage compares literal periods by family across intervals in panel order',()=>{
  const views=[snapshot('xag','30m',{ema:[10,40],sma:[30],hma:[5]}),snapshot('wtico','1h',{ema:[10,20],wma:[30],hma:[5]})];
  const before=structuredClone([base,views]);
  assert.deepEqual(coverage(base,views),{total:4,shared:['EMA 10','HMA 5'],rows:[
    {market:'xag',frame:'30m',missing:['EMA 20'],extra:['EMA 40']},
    {market:'wtico',frame:'1h',missing:['SMA 30'],extra:['WMA 30']}
  ]});
  assert.deepEqual([base,views],before);
});
test('Chart coverage reports every source period missing on a valid empty panel',()=>{
  const empty=snapshot('xag','4h');
  assert.deepEqual(coverage(base,[empty]),{total:4,shared:[],rows:[{
    market:'xag',frame:'4h',missing:['EMA 10','EMA 20','SMA 30','HMA 5'],extra:[]
  }]});
  assert.equal(coverage(empty,[base]),null);
});
test('Chart coverage rejects missing data and invalid market, interval or study periods',()=>{
  assert.equal(coverage(base,[]),null);
  for(const item of [null,{},snapshot('unknown','1h'),snapshot('xag','3h'),snapshot('xag','1h',{ema:[501]}),
    snapshot('xag','1h',{ema:['10']}),snapshot('xag','1h',{wma:null})]){
    assert.equal(coverage(base,[item]),null);assert.equal(coverage(item,[base]),null);
  }
});
