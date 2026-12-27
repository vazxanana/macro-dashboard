import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {dueGroupOptions,rankDueGroups}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const chart=(ema,used=ema.length)=>({frame:'1h',families:{ema,sma:[],hma:[],wma:[]},state:{indicators:Array(used)}});
test('Every feasible group remains available for changing priorities',()=>{
  const views=[chart([10,20]),chart([10]),chart([10],11),chart([],11)];
  const rows=structuredClone(dueGroupOptions(chart([10,20]),views,[1,2,3,4].map(matches=>({matches})),2,1));
  assert.deepEqual(rows,[
    {indices:[0,1],count:2,goals:3,cost:1},
    {indices:[0,1],count:1,goals:3,cost:0},
    {indices:[0,2],count:1,goals:4,cost:0},
    {indices:[1,2],count:1,goals:5,cost:0}
  ]);
});
test('Ranking reuses frozen options and retains ties in input order',()=>{
  const options=Object.freeze([[3,4,1],[2,6,2],[1,8,0],[2,4,0],[2,4,0],[3,4,2],[1,6,1]]
    .map(([count,goals,cost],i)=>Object.freeze({indices:[i],count,goals,cost})));
  const winners=priority=>Array.from(rankDueGroups(options,priority),o=>o.indices[0]);
  assert.deepEqual(winners('coverage'),[0]);
  assert.deepEqual(winners('goals'),[2]);
  assert.deepEqual(winners('edits'),[3,4]);
  assert.deepEqual(winners('unknown'),[]);
});
