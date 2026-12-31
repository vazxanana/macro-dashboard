import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function rankReplacements\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const rank=runInNewContext(body+'\nrankReplacements',{...tasks});
const chart=(market,ema,used=ema.length)=>({market,frame:'1h',families:{ema,sma:[],wma:[],hma:[]},state:{indicators:Array(used)}});
const origin=chart('xau',[10,20]),views=[chart('xag',[10,20]),chart('eurusd',[10,20],10),chart('gbpusd',[10]),chart('usdjpy',[],11)];
const stops=views.map(({market,frame})=>({market,frame,matches:1}));
const request={requiredMarkets:['xag','wtico'],minGoals:2,minPeriods:2};
const choices=views.slice(1).map(({market})=>({market}));
const read=(patch={},charts=views)=>structuredClone(rank(origin,charts,stops,{...request,...patch},'wtico',choices));
test('Replacement ranking respects required markets, cost, and capacity',()=>{
  assert.deepEqual(read(),[{market:'eurusd',cost:0,reserve:0,goals:2,count:2},{market:'gbpusd',cost:1,reserve:0,goals:3,count:2}]);
  assert.deepEqual(read({reserve:2}),[{market:'gbpusd',cost:1,reserve:2,goals:2,count:2}]);
});
test('Maximized reserve can outweigh a cheaper alternative',()=>{
  assert.deepEqual(read({maximizeReserve:true}),[{market:'gbpusd',cost:1,reserve:9,goals:2,count:2},{market:'eurusd',cost:0,reserve:1,goals:2,count:2}]);
});
test('Excluded, overbudget, mismatched and invalid choices do not qualify',()=>{
  assert.deepEqual(read({excluded:['eurusd'],limit:0}),[]);
  assert.deepEqual(read({},views.toReversed()),[]);
  assert.deepEqual(read({minGoals:0}),[]);
  assert.deepEqual(read({requiredMarkets:['xag']}),[]);
});
