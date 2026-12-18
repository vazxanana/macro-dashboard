'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {read,toAstraea}=require('../assets/astraea-chart-context.js');

test('only an exact supported public pair travels to the same-origin workspace',()=>{
 assert.equal(toAstraea('nas100','15m'),'/tester#chart-context=nas100.15m');
 assert.deepEqual(read('#chart-context=nas100.15m'),{market:'nas100',frame:'15m'});
 assert.ok(Object.isFrozen(read('#chart-context=nas100.15m')));
 for(const pair of [['btc','1h'],['nas100','30m'],['https://not.local','1h'],['__proto__','1h'],['xau','1h%26next=1']])assert.equal(toAstraea(...pair),null);
 for(const hash of ['#chart-context=xau.15m&auto=1','#chart-context=%78au.1h','#chart-context=nas100.15m.extra','#chart-context=toString.1h','#chart-context=',null])assert.equal(read(hash),null);
});

test('each destination setup choice remains eligible for handoff',()=>{
 const html=fs.readFileSync(require.resolve('../tester.html'),'utf8');
 function values(key){return Array.from(html.split('var '+key+' = ')[1].split(';')[0].matchAll(/\['([^']+)',/g),m=>m[1]);}
 const mk=values('MARKETS'),tf=values('TFS');
 assert.equal(mk.length,17);assert.equal(tf.length,6);
 for(const m of mk)for(const t of tf)assert.deepEqual(read(toAstraea(m,t).slice('/tester'.length)),{market:m,frame:t});
});
