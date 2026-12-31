import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {routeTradeoffs,bridgeSnapshot}=createRequire(import.meta.url)('../assets/pet-tasks.js');
function chart(market,frame,...indicators){
 const state={ready:true,market,frame,indicators};
 return {...bridgeSnapshot(state),state};
}
const source=chart('gold','1h','EMA 20','SMA 30');
const views=[chart('silver','30m','EMA 42','SMA 60'),chart('oil','1h','EMA 24','SMA 31')];
test('Route tradeoffs compare exact, stricter and cheaper choices across measured charts',()=>{
 const summary=routeTradeoffs(source,views,{tolerance:5,cost:1});
 assert.match(summary,/current plan, 5% tolerance, 1 addition.*exact match, 0% tolerance, 3 additions.*next stricter plan, 3\.34% tolerance, 2 additions.*next cheaper plan, 20% tolerance, 0 additions/i);
});
test('Route tradeoffs avoid duplicating exact and highlight equally cheap tighter tolerances',()=>{
 const exact=routeTradeoffs(source,views,{tolerance:0,cost:3});
 assert.equal(exact.match(/exact match/gi).length,1);
 assert.doesNotMatch(routeTradeoffs(source,views,{tolerance:3.34,cost:2}),/next stricter/i);
 assert.match(routeTradeoffs(source,views,{tolerance:22,cost:0}),/next stricter plan, 20% tolerance, 0 additions.*no cheaper/i);
});
test('Route tradeoffs distinguish impossible exact periods and route capacity',()=>{
 const impossible=routeTradeoffs(chart('gold','30m','EMA 7'),[chart('silver','1h')],{tolerance:14.29,cost:1});
 assert.match(impossible,/exact durations cannot be matched.*no stricter.*no cheaper/i);
 const source=chart('gold','1h','EMA 20','SMA 20','WMA 20');
 const targets=['silver','oil','eurusd'].map(m=>chart(m,'1h','EMA 25'));
 assert.match(routeTradeoffs(source,targets,{tolerance:25,cost:6}),/exact matching needs 9 additions.*capacity.*no stricter.*no cheaper/i);
});
