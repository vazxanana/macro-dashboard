import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const D=require('../assets/pet-desk.js');
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function firstFeasibleGroup\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const feasible=runInNewContext(body+'\nfirstFeasibleGroup',{...require('../assets/pet-tasks.js'),D});
const chart=(market,ema,used=ema.length)=>({market,frame:'1h',families:{ema,sma:[],wma:[],hma:[]},state:{indicators:Array(used)}});
const origin=chart('xau',[10,20]),views=[chart('xag',[10,20]),chart('eurusd',[10],9),chart('gbpusd',[10,20])];
const stops=views.map(({market,frame})=>({market,frame,matches:1}));
const read=(patch={},prefix=views.slice(0,2))=>feasible(origin,prefix,stops,{mode:'solveDue',minGoals:2,minPeriods:2,limit:1,...patch});
test('A verified prefix must meet all goals and required markets before the survey can stop',()=>{
  assert.equal(read(),true);
  assert.equal(read({minGoals:3}),false);
  assert.equal(read({requiredMarkets:['gbpusd']}),false);
  assert.equal(read({requiredMarkets:['gbpusd']},views),true);
});
test('Early completion honors edit budgets, free space and exclusions',()=>{
  assert.equal(read({limit:0}),false);
  assert.equal(read({reserve:2}),false);
  assert.equal(read({reserve:1}),true);
  assert.equal(read({excluded:['eurusd']}),false);
});
test('Full scans and invalid or mismatched snapshots cannot finish early',()=>{
  for(const patch of [{maximizeReserve:true},{compareReserve:true},{usualReserve:true},{replacements:{}},{minGoals:0},{limit:9}])
    assert.equal(read(patch),false);
  for(const prefix of [[],[views[0]],views.toReversed(),[views[0],null]])assert.equal(read({},prefix),false);
});
