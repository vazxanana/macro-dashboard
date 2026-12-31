import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {runInNewContext} from 'node:vm';
const {transferTargets}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function pairedDurationFit\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const read=runInNewContext(body+'\npairedDurationFit',{transferTargets});
const fit=(...args)=>structuredClone(read(...args));
const chart=(market,frame,ema=[],sma=[],count=ema.length+sma.length)=>({market,frame,families:{ema,sma,wma:[],hma:[]},state:{indicators:Array(count).fill('study')}});
test('Pair planning uses exact periods across families and respects the combined budget',()=>{
  const ref=chart('xau','1h',[20],[20]),views=[chart('xag','30m',[40]),chart('wtico','1h',[20],[20])];
  const result=fit(ref,views,1);
  assert.equal(result.tolerance,0);assert.equal(result.cost,1);
  assert.deepEqual(result.rows[0],{market:'xag',frame:'30m',steps:[
    {t:'ema',from:20,n:40,existing:true,error:0},{t:'sma',from:20,n:40,existing:false,error:0}
  ]});
  assert.equal(fit(ref,views,0),null);
});
test('Pair planning finds the first feasible hundredth with separate same-family targets',()=>{
  const ref=chart('xau','30m',[21,20]),views=[chart('xag','1h',[10]),chart('wtico','30m',[20,22],[],11)];
  const before=structuredClone([ref,views]);
  const result=fit(ref,views,1);
  assert.equal(result.tolerance,4.77);assert.equal(result.cost,1);
  assert.deepEqual(result.rows.map(r=>r.steps.map(step=>step.n)),[[10,11],[20,22]]);
  assert.deepEqual([ref,views],before);
});
test('Pair planning accepts a 25 percent boundary and rejects overcapacity or invalid pairs',()=>{
  const ref=chart('xau','1h',[20],[10]);
  assert.equal(fit(ref,[chart('wtico','1h',[25],[10],11)],0).tolerance,25);
  assert.equal(fit(ref,[chart('wtico','1h',[26],[10],11)],2),null);
  assert.equal(fit(ref,[chart('xag','1h',[],[],10)],2),null);
  for(const periods of [[],[10],[10,10],[2,3,4]])assert.equal(fit(chart('xau','1h',periods),[chart('xag','1h')],2),null);
  assert.equal(fit(ref,[],2),null);
});
