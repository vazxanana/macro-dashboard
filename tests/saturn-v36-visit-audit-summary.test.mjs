import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeVisitAudit}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const gold={market:'xau',frame:'1h',list:[]};
const silver={market:'xag',frame:'30m',list:[{t:'ema',n:20},{t:'wma',n:44}]};
test('Visit audit separates exact matches and changed or blocked charts',()=>{
 const reply=describeVisitAudit({matched:[gold],changed:[silver],blocked:[{...gold,frame:'4h'}]});
 assert.match(reply,/exact matches, 1 of 3 charts.*changed, silver 30m, missing EMA 20, WMA 44.*blocked, gold 4h/i);
 assert.doesNotMatch(reply,/gold 1h/i);
});
test('Visit audit reports known missing periods even on a blocked chart and omits goal details',()=>{
 const secret='private-reminder';
 const blocked=[{...silver,title:secret,list:[...silver.list,{t:secret,n:2},{t:'sma',n:secret}]},{...gold,market:secret}];
 const reply=describeVisitAudit({matched:[],changed:[],blocked});
 assert.match(reply,/blocked, silver 30m, missing EMA 20, WMA 44/i);
 assert.doesNotMatch(reply,/private-reminder/i);
});
test('Visit audit stays brief when all charts match',()=>{
 assert.equal(describeVisitAudit({matched:[gold,{...gold,frame:'4h'}],changed:[],blocked:[]}), 'Exact matches, 2 of 2 charts.');
});
