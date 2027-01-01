import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import C from '../assets/cp-core.js';

const parse=tasks.chartBatchIntent;
const profile=(rows=60,va=70)=>({t:'vprof',rows,va});
const grid='open Gold 1h and Bitcoin 4h side by side, ';
const snapshot={panels:[{market:'xau',frame:'1h'},{market:'btc',frame:'4h'}],activeChart:2};
test('visible range volume profile has the native defaults',()=>{
 const native={t:'vprof',...Object.fromEntries(C.IND.vprof.p.map(([k,,v])=>[k,v]))};
 for(const name of ['volume profile','visible range volume profile','volume profile visible-range','vprof','VRVP']){
  assert.deepEqual(parse('open Gold 1h and add '+name+' then draw Fibonacci'),
   {market:'xau',frame:'1h',steps:[{indicators:[native]},{drawing:'draw fibonacci'}]},name);
 }
});
test('profile settings stay with the histogram alongside another indicator and a drawing',()=>{
 for(const args of ['48 68','48/68','48, 68','48 rows 68% value area','with 48 rows and 68 percent value area','48 rows with value area of 68%','rows 48 va 68']){
  const p=parse('add volume profile '+args+' and EMA 20 then draw Fibonacci');
  assert.deepEqual(p?.steps,[{indicators:[profile(48,68),{t:'ema',n:20}]},{drawing:'draw fibonacci'}],args);
 }
});
test('native bounds and partial settings are preserved',()=>{
 for(const [args,x] of [['10 10',profile(10,10)],['200 99',profile(200,99)],['100 rows',profile(100)],['75% value area',profile(60,75)]]){
  assert.deepEqual(parse('add volume profile '+args)?.steps,[{indicators:[x]}],args);
 }
});
test('new and visible chart grids share the profile while only Gold gets key levels',()=>{
 const cmd='add volume profile 48 rows 68% value area on both then draw key levels on Gold';
 for(const result of [tasks.chartPanelsIntent(grid+cmd),tasks.chartPanelFollowup(cmd,snapshot)])
  assert.deepEqual(result?.panelSteps,[{indicators:[profile(48,68)]},{index:0,drawing:'draw key levels'}]);
 assert.equal(tasks.chartPanelFollowup('add volume profile on Gold',snapshot),null);
});
test('malformed and duplicate profiles block the full plan across panels',()=>{
 for(const arg of ['9 70','201 70','50 9','50 100','48.5 70','48 67.5%','-12 70','40 70 80','60 70 then place a trade',
  'and volume profile','and VRVP 40 60','48 68 then add volume profile 40 75']){
  const cmd='add volume profile '+arg;
  assert.equal(parse(cmd+' then draw Fibonacci'),null,arg);
  assert.equal(tasks.chartPanelsIntent(grid+cmd+' on both'),null,arg);
  assert.equal(tasks.chartPanelFollowup(cmd+' on both',snapshot),null,arg);
 }
 assert.equal(parse('add volume profile then draw Fibonacci then add volume profile 40 75'),null);
 for(const arg of ['201 70','40 100','and volume profile'])assert.equal(tasks.plan('add volume profile '+arg),null);
});
