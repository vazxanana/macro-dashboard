import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const D=require('../assets/pet-desk.js');
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function safeSurveySkip\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const skip=runInNewContext(body+'\nsafeSurveySkip',{...require('../assets/pet-tasks.js'),D,intervalOrder:['1h','30m']});
const origin={market:'xau',frame:'1h',families:{ema:[10,20],sma:[],wma:[],hma:[]}};
const stops=['xag','gbpusd','eurusd'].map(market=>({market,frame:'1h',matches:1}));
const request={mode:'solveDue',minGoals:2,minPeriods:2,requiredMarkets:['xag'],excluded:['wtico']};
test('Safe skip excludes the failed market only when enough eligible goals remain',()=>{
  assert.deepEqual(skip(request,origin,stops[1],stops).excluded,['wtico','gbpusd']);
  assert.equal(skip({...request,minGoals:3},origin,stops[1],stops),null);
  assert.equal(skip(request,origin,stops[1],stops.slice(0,2)),null);
});
test('Source, required and unrelated markets cannot be skipped',()=>{
  assert.equal(skip(request,origin,stops[0],stops),null);
  assert.equal(skip(request,origin,origin,[...stops,{...origin,matches:1}]),null);
  assert.equal(skip(request,origin,{...stops[1],frame:'30m'},stops),null);
});
test('Replacement choices are recomputed with exclusions and enough distinct substitutes',()=>{
  const original={...request,requiredMarkets:['xag','usdjpy']};
  const replacements={original,missing:['usdjpy'],choices:[]};
  const next=skip({...request,replacements},origin,stops[1],stops);
  assert.deepEqual(next.replacements.original.excluded,['wtico','gbpusd']);
  assert.deepEqual(next.replacements.choices.map(c=>c.market),['eurusd']);
  assert.deepEqual(original.excluded,['wtico']);
  replacements.missing.push('nas100');
  original.requiredMarkets.push('nas100');
  assert.equal(skip({...request,replacements},origin,stops[1],stops),null);
});
