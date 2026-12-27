import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function nearestDuration\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const nearest=runInNewContext(body+'\nnearestDuration');
const plan=(...args)=>structuredClone(nearest(...args));
const chart=(market,frame,ema=[],occupied=ema.length)=>({market,frame,families:{ema,sma:[],wma:[],hma:[]},state:{indicators:Array(occupied).fill('study')}});
test('Nearest duration rounds the global threshold upward and favors existing studies within it',()=>{
  const ref=chart('xau','30m',[21]),views=[chart('wtico','1h'),chart('xag','30m',[22,20])];
  const before=structuredClone([ref,views]);
  assert.deepEqual(plan(ref,views,'EMA 21'),{tolerance:4.77,rows:[
    {market:'wtico',frame:'1h',period:10,existing:false},
    {market:'xag',frame:'30m',period:20,existing:true}
  ]});
  assert.deepEqual([ref,views],before);
  assert.equal(plan(ref,[views[1]],'EMA 21').tolerance,0);
});
test('Nearest duration prices full charts using existing periods only and includes the 25 percent boundary',()=>{
  const ref=chart('xau','1h',[20]);
  const views=[chart('wtico','1h',[25],11),chart('xag','30m',[43,39,44])];
  assert.deepEqual(plan(ref,views,'EMA 20'),{tolerance:25,rows:[
    {market:'wtico',frame:'1h',period:25,existing:true},
    {market:'xag',frame:'30m',period:39,existing:true}
  ]});
  assert.equal(plan(ref,[chart('wtico','1h',[26],11)],'EMA 20'),null);
});
test('Nearest duration rejects unsupported labels and unrepresentable chart periods',()=>{
  const ref=chart('xau','1h',[20]),views=[chart('xag','1h')];
  for(const label of ['RSI 20','EMA 21','EMA 20 and apply','SMA 20'])assert.equal(plan(ref,views,label),null);
  for(const charts of [[],[chart('xag','1w')],[chart('xag','1m')],[chart('xag','3h')]])
    assert.equal(plan(ref,charts,'EMA 20'),null);
});
