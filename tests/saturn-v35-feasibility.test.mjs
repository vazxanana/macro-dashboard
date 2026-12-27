import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {referenceFeasibility}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const source=(...ema)=>({frame:'30m',families:{ema,sma:[],wma:[],hma:[]}});
const charts=[{market:'gold',frame:'1h'},{market:'oil',frame:'15m'},{market:'silver',frame:'1h'}];
test('Reference feasibility keeps the supplied tolerance when every chart fits',()=>{
 assert.deepEqual(referenceFeasibility(source(10),charts,4.25),{blocked:[],minimum:4.25});
 assert.deepEqual(referenceFeasibility(source(7),[],0),{blocked:[],minimum:0});
});
test('Reference feasibility rounds the first achievable percentage up and reports repeated frames by index',()=>{
 assert.deepEqual(referenceFeasibility(source(7),charts,14.28),{blocked:[0,2],minimum:14.29});
 assert.deepEqual(referenceFeasibility(source(7),charts,14.29),{blocked:[],minimum:14.29});
});
test('Reference feasibility preserves distinct periods and finds a common minimum across frames',()=>{
 const targets=[...charts,{market:'eurusd',frame:'4h'}];
 assert.deepEqual(referenceFeasibility(source(10,11),charts,0),{blocked:[0,2],minimum:9.1});
 assert.deepEqual(referenceFeasibility(source(19),targets,0),{blocked:[0,2,3],minimum:15.79});
});
test('Reference feasibility accepts the 25 percent boundary and rejects unreachable frames',()=>{
 assert.deepEqual(referenceFeasibility({...source(8),frame:'1m'},[{frame:'5m'}],0),{blocked:[0],minimum:25});
 assert.deepEqual(referenceFeasibility(source(8),[{frame:'5m'},{frame:'4h'}],0),{blocked:[1],minimum:null});
 assert.deepEqual(referenceFeasibility(source(7),[{frame:'invalid'}],25),{blocked:[0],minimum:null});
 assert.deepEqual(referenceFeasibility(source(8,9,10),charts,0),{blocked:[0,2],minimum:20});
});
