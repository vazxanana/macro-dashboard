import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {routeAuditSummary}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const gold={market:'xau',frame:'1h',matched:true,list:[],kept:2,blocked:false};
const silver={market:'xag',frame:'30m',matched:false,list:[{t:'ema',n:20},{t:'wma',n:80}],kept:1,blocked:false};

test('Route audit counts matching charts, identifies missing periods and reports a shortfall',()=>{
 const reply=routeAuditSummary([gold,silver],1);
 assert.match(reply,/matched 1 of 2 charts.*blocked stops, 0.*gold 1h, matched, 2 kept.*silver 30m, incomplete, missing EMA 20, WMA 80/i);
 assert.match(reply,/missing additions, 2.*remaining budget, 1.*short by 1 addition\./i);
});
test('Route audit separates blocked stops from matches even without known missing periods',()=>{
 const reply=routeAuditSummary([{...gold,matched:false,blocked:true,kept:0},{...silver,blocked:true}],2);
 assert.match(reply,/matched 0 of 2 charts.*blocked stops, 2.*gold 1h, blocked, no verified match.*silver 30m, blocked by chart capacity, missing EMA 20, WMA 80/i);
 assert.doesNotMatch(reply,/short by|all clear|fits|approve/i);
});
test('Route audit recognizes fully matched charts even with zero remaining budget',()=>{
 const reply=routeAuditSummary([gold,{...gold,frame:'4h'}],0);
 assert.match(reply,/matched 2 of 2 charts.*gold 1h.*gold 4h.*missing additions, 0.*remaining budget, 0/i);
 assert.doesNotMatch(reply,/short by|approve/i);
});
