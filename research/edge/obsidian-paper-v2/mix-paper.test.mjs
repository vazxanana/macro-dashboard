import {evaluate} from './mix-paper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const t=Date.UTC(2026,11,21,7,30)/1000;
const seed=Object.fromEntries(['gold','nasdaq'].map(k=>[k,Array.from({length:20},()=>[t-86400,.02,.01])]));
const entry=(id,time=t,market='gold')=>({type:'entry',id,t:time,signal:time-300,market,cost:.01,sweeps:0,vol:2.5,own3:1,other3:1});
const exit=(id,time,grossR)=>({type:'exit',id,t:time,grossR});
test('London exclusion separates books and permits a replacement',()=>{
 const r=evaluate(seed,[entry('a'),entry('b',t+3600,'nasdaq'),exit('b',t+3900,2),exit('a',t+4200,-1)]);
 assert.equal(r.differences,2);assert.equal(r.results[0].net,-1.01);assert.equal(r.results[1].net,1.99);assert.equal(r.enough,false);
});
test('equal-time exits free the slot but update the shadow only later',()=>{
 const r=evaluate(seed,[entry('a'),exit('a',t+3600,-1),entry('b',t+3600),exit('b',t+3900,0),entry('c',t+4200)]);
 assert.deepEqual(r.results.map(x=>x.entries),[2,1,2,1]);
});
test('applies the SPX and volatility vetoes only to LNV',()=>{
 for(const delta of [{other3:-1},{vol:2.501}])assert.deepEqual(evaluate(seed,[{...entry('a',t+3600,'nasdaq'),...delta}]).results.map(x=>x.entries),[1,0,1,0]);
});
test('entry cannot use missing features or a future signal',()=>{
 for(const delta of [{other3:null},{signal:t+1},{vol:NaN}])assert.throws(()=>evaluate(seed,[{...entry('a',t,'nasdaq'),...delta}]));
});
test('summer clock and distinct cost histories',()=>{
 const time=Date.UTC(2027,6,1,6,30)/1000;
 const h=Array.from({length:20},()=>[t-86400,.005,.01]);
 assert.deepEqual(evaluate({...seed,gold:h},[entry('a',time)]).results.map(x=>x.entries),[1,0,0,0]);
});
test('blocked shadow losses count even if neither portfolio took the entry',()=>{
 const r=evaluate(seed,[{...entry('a'),sweeps:2},exit('a',t+300,-1),entry('b',t+3600)]);
 assert.ok(r.results.every(x=>x.entries===0));
});
