import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function surveyExpansionValid\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const valid=runInNewContext(body+'\nsurveyExpansionValid');
const stops=['xag','eurusd','gbpusd'].map(market=>({market,frame:'1h',matches:1}));
const origin={key:'origin'},signature=JSON.stringify(stops);
const saved={at:1000,key:origin.key,signature,views:[stops[2],stops[0]],indices:[2,0],total:3};
test('Fresh nonsequential visits remain reusable only for thirty seconds',()=>{
  for(const now of [1000,30999])assert.equal(valid(saved,origin,signature,now),true);
  for(const now of [999,31000,NaN])assert.equal(valid(saved,origin,signature,now),false);
});
test('Changed source, destination list or malformed signatures block expansion',()=>{
  assert.equal(valid(saved,{key:'new'},signature,1000),false);
  assert.equal(valid(saved,origin,JSON.stringify(stops.toReversed()),1000),false);
  for(const bad of ['{','{}','[]','[null,null,null]'])
    assert.equal(valid({...saved,signature:bad},origin,bad,1000),false);
});
test('Expansion requires distinct indices matching a partial set of exact chart visits',()=>{
  for(const patch of [{total:2},{total:11},{total:4},{indices:[2,2]},{indices:[2,3]},{indices:[0,2]},
    {views:stops,indices:[0,1,2]},{views:[stops[0]],indices:[0]},{views:[stops[2],{...stops[0],frame:'30m'}]}])
    assert.equal(valid({...saved,...patch},origin,signature,1000),false);
});
