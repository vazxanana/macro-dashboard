import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
const D=createRequire(import.meta.url)('../assets/pet-desk.js');
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const functions=['substituteMarkets','durationCoverage'].map(name=>source.match(new RegExp('function '+name+'\\([^)]*\\)\\{[\\s\\S]*?\\n  \\}'))[0]);
const suggest=runInNewContext(functions.join('\n')+'\nsubstituteMarkets',{D,intervalOrder:['30m','1h','4h']});
const origin={market:'xau',frame:'1h',families:{ema:[8,10,20],sma:[],wma:[],hma:[]}};
const stop=(market,frame,matches)=>({market,frame,matches});
const stops=[stop('xag','4h',8),stop('eurusd','30m',2),stop('xag','30m',1),stop('xag','1h',1)];
const read=(request={},rows=stops)=>structuredClone(suggest(origin,rows,{minPeriods:2,...request}));
test('Ranks exact conversions before goal count and keeps the best interval per market',()=>{
  assert.deepEqual(read(),[{market:'eurusd',frame:'30m',matches:2,count:3},{market:'xag',frame:'1h',matches:1,count:3}]);
  assert.deepEqual(read({},stops.slice(0,2)).map(row=>row.count),[3,2]);
});
test('Excludes required and forbidden markets while respecting theoretical capacity',()=>{
  assert.deepEqual(read({requiredMarkets:['xag'],excluded:['eurusd']}),[]);
  assert.deepEqual(read({reserve:10}),[]);
  assert.equal(read({reserve:9,excluded:['xag']})[0].count,2);
  assert.deepEqual(read({minPeriods:3},[stops[0]]),[]);
});
test('Invalid identifiers, timeframes and match counts cannot generate a substitute',()=>{
  for(const row of [stop('gold','1h',1),stop('xag','2h',1),stop('xag','1h',0),null])
    assert.deepEqual(read({},[row]),[]);
  assert.deepEqual(read({excluded:['gold']}),[]);
});
