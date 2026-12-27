import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {startupPolicy}=createRequire(import.meta.url)('../assets/companion-live.js');
const studio=(...times)=>times.map(startup=>({engine:'studio',startup}));
const device=(...times)=>times.map(startup=>({engine:'device',startup}));

test('Startup policy stays conservative with sparse samples or no available device voice',()=>{
  assert.deepEqual(startupPolicy(null,true),{mode:'usual',wait:1200,studio:null,device:null});
  assert.deepEqual(startupPolicy(studio(700,801),true),{mode:'usual',wait:1200,studio:750.5,device:null});
  const both=[...studio(800,600,700),...device(10,20,30)];
  assert.deepEqual(startupPolicy(both,false),{mode:'usual',wait:3500,studio:700,device:20});
});
test('Startup policy shortens slow studio waits while gathering device timings',()=>{
  assert.equal(startupPolicy(studio(200,449,3000),true).mode,'usual');
  assert.deepEqual(startupPolicy(studio(450,120,900),true),{mode:'shorter',wait:450,studio:450,device:null});
  assert.deepEqual(startupPolicy([...studio(900,500,600),...device(1,2)],true),{mode:'shorter',wait:450,studio:600,device:1.5});
});
test('Startup policy requires a measured device advantage strictly above 150 ms',()=>{
  const samples=studio(500,1000,100);
  assert.deepEqual(startupPolicy([...samples,...device(0,349,900)],true),{mode:'device',wait:0,studio:500,device:349});
  assert.deepEqual(startupPolicy([...samples,...device(0,350,900)],true),{mode:'usual',wait:1200,studio:500,device:350});
  assert.equal(startupPolicy([...samples,...device(900,800,700)],true).mode,'usual');
});
test('Startup policy counts the last twelve valid samples across both engines without modifying input',()=>{
  const history=Object.freeze([...device(1,1,1),...studio(...Array(10).fill(600)),...device(4,6),
    null,{engine:'other',startup:20},...device(-1,60001,NaN,Infinity,'7')]);
  assert.deepEqual(startupPolicy(history,true),{mode:'shorter',wait:450,studio:600,device:5});
});
