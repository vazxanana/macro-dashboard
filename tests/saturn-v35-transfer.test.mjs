import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {transferTargets,bridgeSnapshot}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const chart=(frame,...indicators)=>bridgeSnapshot({ready:true,market:'gold',frame,indicators});

test('Transfers match exact durations independently across moving average families',()=>{
  const source=chart('1h','EMA 20','SMA 20','WMA 10','HMA 5','RSI 14');
  const view=chart('30m','EMA 40','HMA 10');
  assert.deepEqual(transferTargets(source,view,0),[
    {t:'ema',n:40,from:20,existing:true,error:0},
    {t:'sma',n:40,from:20,existing:false,error:0},
    {t:'wma',n:20,from:10,existing:false,error:0},
    {t:'hma',n:10,from:5,existing:true,error:0}
  ]);
});

test('Transfers globally minimize edits before relative error and preserve distinct targets',()=>{
  const source=chart('1h','EMA 11','EMA 10'),view=chart('1h','EMA 10','EMA 9');
  const original=JSON.stringify([source,view]);
  const result=transferTargets(source,view,10);
  assert.deepEqual(result.map(x=>x.n),[9,10]);
  assert.deepEqual(result.map(x=>x.error),[10,100/11]);
  assert.equal(JSON.stringify([source,view]),original);
  assert.deepEqual(transferTargets(source,chart('1h','EMA 10'),10).map(x=>x.n),[10,11]);
});

test('Transfers reject collisions and honor the exact percentage cutoff',()=>{
  assert.equal(transferTargets(chart('30m','EMA 4','EMA 5'),chart('1h'),19.99),null);
  assert.deepEqual(transferTargets(chart('30m','EMA 4','EMA 5'),chart('1h'),20).map(x=>x.n),[2,3]);
  assert.equal(transferTargets(chart('1h','EMA 8'),chart('1h','EMA 6'),25)[0].existing,true);
  assert.equal(transferTargets(chart('1h','EMA 8'),chart('1h','EMA 6'),24.99)[0].n,8);
});

test('Transfers enforce period bounds and support daily and weekly frames',()=>{
  assert.equal(transferTargets(chart('1m','EMA 2'),chart('1h'),25),null);
  assert.equal(transferTargets(chart('4h','EMA 500'),chart('1m'),25),null);
  assert.equal(transferTargets(chart('1h','EMA 250'),chart('30m'),0)[0].n,500);
  assert.equal(transferTargets(chart('1w','EMA 2'),chart('1d'),0)[0].n,14);
  assert.deepEqual(transferTargets(chart('1h','RSI 14'),chart('1h'),0),[]);
  for(const tolerance of [NaN,-1,25.01,'5'])assert.equal(transferTargets(chart('1h'),chart('1h'),tolerance),null);
});
