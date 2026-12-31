import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {bridgeSnapshot,routeRepairSteps}=createRequire(import.meta.url)('../assets/pet-tasks.js');
function row(market,list=[],indicators=['EMA 20','RSI 14']){
 const frame='1h',panel='[1,null]',snapshot=bridgeSnapshot({market,frame,indicators,ready:true});
 const view={...snapshot,panel,key:panel+snapshot.fingerprint,state:{indicators}};
 return {market,frame,list,kept:1,matched:!list.length,blocked:false,view};
}
const addition={t:'hma',n:50};
test('Repair steps keep exact before and after chart keys while omitting matched stops',()=>{
 const rows=[row('xau'),row('wtico',[addition]),row('xag')],original=structuredClone(rows);
 const after=row('wtico',[],['EMA 20','HMA 50','RSI 14']);
 const steps=routeRepairSteps(rows,1);
 assert.deepEqual(steps,[{market:'wtico',frame:'1h',before:rows[1].view.key,after:after.view.key,list:[addition],kept:1}]);
 assert.deepEqual(rows,original);assert.notEqual(steps[0].list[0],addition);
 assert.deepEqual(routeRepairSteps([row('xau')],0),[]);
});
test('Repair steps reject stale snapshots, repeated destinations and conflicting status',()=>{
 for(const change of [r=>r.blocked=true,r=>r.matched=true,r=>r.market='xag',r=>r.frame='4h',r=>r.view.key='stale',
  r=>r.view.state.indicators.push('SMA 5'),r=>r.view.panel='[2,1]',r=>r.kept=-1]){
  const item=row('xau',[addition]);change(item);assert.equal(routeRepairSteps([item],1),null);
 }
 assert.equal(routeRepairSteps([row('xau'),row('xau',[addition])],1),null);
});
test('Repair steps enforce the cumulative budget, panel capacity and distinct supported additions',()=>{
 const pair=[row('xau',[addition]),row('xag',[addition])];
 assert.equal(routeRepairSteps(pair,1),null);assert.equal(routeRepairSteps(pair,2).length,2);
 assert.equal(routeRepairSteps([row('xau',[addition],Array(11).fill('ATR 5'))],1),null);
 for(const list of [[null],[addition,addition],[{t:'ema',n:20}],[{t:'atr',n:10}],[{t:'sma',n:1}],[{t:'wma',n:501}],[{t:'ema',n:2.5}]]){
  assert.equal(routeRepairSteps([row('xau',list)],2),null);
 }
});
