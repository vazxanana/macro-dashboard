import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeStudyFit}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const period=(t,n)=>({t,n});
test('Study fit distinguishes retained and omitted periods and reports the available budget',()=>{
 const fit={kept:[period('ema',20),period('hma',50)],omitted:[period('sma',20),period('wma',80)],cost:3};
 assert.match(describeStudyFit(fit,4,5),/source periods kept, EMA 20, HMA 50.*omitted, SMA 20, WMA 80.*exact study durations across 4 charts.*additions needed, 3 of 5.*remaining budget, 2/i);
});
test('Study fit describes a fully covered chart with no budget left',()=>{
 const fit={kept:[period('wma',40)],omitted:[],cost:0};
 assert.match(describeStudyFit(fit,1,0),/kept, WMA 40.*omitted, none.*across 1 chart\. additions needed, 0 of 0.*remaining budget, 0/i);
});
