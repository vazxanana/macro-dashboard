import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {zoneFibMatches}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const bars=[10,50,110,80,60].map((close,i)=>Object.freeze({time:i+1,open:close,close,high:close,low:close}));
const supply={from:1,to:4,low:60,high:110};
const demand={from:1,to:4,low:10,high:60};
test('Internal retracements include both band edges, omit endpoints and preserve each side',()=>{
  const result=zoneFibMatches(bars,{supply,demand},5);
  assert.equal(result.from,1);
  assert.equal(result.to,5);
  assert.deepEqual(result.matches.map(({side,percent})=>[side,percent]),[
    ['supply',23.6],['supply',38.2],['supply',50],['demand',50],['demand',61.8],['demand',78.6]
  ]);
  assert.deepEqual(result.matches.map(m=>Number(m.price.toFixed(1))),[86.4,71.8,60,60,48.2,31.4]);
});
test('Broken zones do not match and descending moves reverse retracement direction',()=>{
  const broken={...supply,to:2,high:90};
  assert.deepEqual(zoneFibMatches(bars,{supply:broken},5).matches,[]);
  assert.deepEqual(zoneFibMatches(bars,{supply:null,demand:null},5).matches,[]);
  const down=bars.slice().reverse().map((bar,i)=>({...bar,time:i+1}));
  const result=zoneFibMatches(down,{supply:{...supply,to:5,low:80}},5);
  assert.deepEqual(result.matches,[{side:'supply',percent:78.6,price:88.6}]);
  // The calculated level must be included exactly at the displayed boundary.
  const atEdge=high=>zoneFibMatches(down,{supply:{...supply,to:5,low:80,high}},5).matches;
  assert.deepEqual(atEdge(88.6),result.matches);
  assert.deepEqual(atEdge(88.59999999),[]);
});
test('Missing history or invalid retracements never yield partial results',()=>{
  assert.equal(zoneFibMatches(bars,{supply,demand:{...demand,to:6}},5),null);
  assert.equal(zoneFibMatches(bars,{supply},6),null);
  assert.equal(zoneFibMatches(bars,null,5),null);
  const flat=bars.map(bar=>({...bar,high:110,low:10}));
  assert.equal(zoneFibMatches(flat,{demand},5),null);
});
