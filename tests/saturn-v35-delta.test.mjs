import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const Tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const labels=['ema 20','ema 20','rsi 14'];
const original={market:'xau',frame:'1h',panel:'[2,1]',labels};
const list=Object.freeze([{t:'ema',n:50},{t:'sma',n:25}]);
function view(indicators,overrides={}){
 const state={ready:true,market:'gold',frame:'1h',layout:2,activeChart:1,indicators,...overrides};
 return {...Tasks.bridgeSnapshot(state),state,panel:JSON.stringify([state.layout,state.activeChart])};
}
test('Transfer delta tracks zero, partial and complete approvals independently of indicator order',()=>{
 const check=added=>Tasks.transferDelta(original,view([...labels,...added].reverse()),list);
 assert.deepEqual(check([]),{done:[],remaining:list});
 assert.deepEqual(check(['SMA 25']),{done:[list[1]],remaining:[list[0]]});
 assert.deepEqual(check(['SMA 25','EMA 50']),{done:list,remaining:[]});
});
test('Transfer delta preserves original copies and detects changes to other studies',()=>{
 for(const indicators of [labels.slice(1),[...labels,'EMA 50','EMA 50'],[...labels,'ATR 5'],['ema 20','ema 20','rsi 15']]){
  assert.equal(Tasks.transferDelta(original,view(indicators),list),null);
 }
});
test('Transfer delta rejects changed market, interval, layout, focus and readiness',()=>{
 for(const changes of [{ready:false},{market:'silver'},{frame:'4h'},{layout:3},{activeChart:2},{activeChart:null}]){
  assert.equal(Tasks.transferDelta(original,view(labels,changes),list),null);
 }
 const actual=view(labels);actual.state.indicators=[...labels,'EMA 50'];
 assert.equal(Tasks.transferDelta(original,actual,list),null);
});
test('Transfer delta rejects invalid approvals and malformed snapshots without throwing',()=>{
 for(const invalid of [null,[],[null],Array(2),[list[0],list[0]],[{t:'ema',n:20}],[{t:'ema',n:1}],[{t:'ema',n:501}],[{t:'ema',n:'50'}],[{t:'atr',n:5}]]){
  assert.equal(Tasks.transferDelta(original,view(labels),invalid),null);
 }
 for(const input of [null,{},original])assert.equal(Tasks.transferDelta(input,null,list),null);
});
