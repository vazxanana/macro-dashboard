import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import C from '../assets/cp-core.js';
const parse=tasks.chartBatchIntent;
const defaults=['st','kc','ichi','stoch','vwma','roc','mom','obv'].map(t=>({
 t,...Object.fromEntries(C.IND[t].p.map(([key,,value])=>[key,value]))
}));

test('eight studies retain native defaults and leave Fibonacci last',()=>{
 const p=parse('add Supertrend, Keltner, Ichimoku cloud, stochastic, VWMA, ROC, momentum and OBV then draw Fibonacci');
 assert.deepEqual(p.steps,[{indicators:defaults},{drawing:'draw fibonacci'}]);
});
test('spoken full names, spelled letters and periods keep their meaning',()=>{
 for(const names of ['volume weighted moving average twenty, rate of change nine, momentum ten and on-balance volume',
  'V W M A 20, R O C 9, MOM 10 and O B V']){
  assert.deepEqual(parse('open Gold 1h and add '+names+' then draw key levels'),
   {market:'xau',frame:'1h',steps:[{indicators:defaults.slice(4)},{drawing:'draw key levels'}]});
 }
});
test('channel widths, cloud spans and smoothing travel as settings of one study each',()=>{
 for(const names of ['SuperTrend 12 2.5, Keltner channels 18 1.5, Ichimoku 7 21 42 and stochastic oscillator 12 4',
  'ST 12/2.5, KC 18/1.5, ichi 7/21/42 and stoch 12/4',
  'Super trend 12, 2.5, Keltner 18, 1.5, Ichimoku cloud 7, 21, 42 and Stochastic 12, 4']){
  assert.deepEqual(parse('add '+names).steps,[{indicators:[
   {t:'st',n:12,k:2.5},{t:'kc',n:18,k:1.5},{t:'ichi',a:7,b:21,c:42},{t:'stoch',n:12,d:4}
  ]}]);
 }
});
test('shared indicators work on new and already open panels with drawing on Gold only',()=>{
 const phrase='add Super trend 12 2.5 and Keltner channel 24 1.5 on both then draw key levels on Gold';
 const panels=[{market:'xau',frame:'1h'},{market:'btc',frame:'4h'}];
 for(const p of [tasks.chartPanelsIntent('open Gold 1h and Bitcoin 4h side by side, '+phrase),
  tasks.chartPanelFollowup(phrase,{panels,activeChart:2})]){
  assert.deepEqual(p.panelSteps,[{indicators:[{t:'st',n:12,k:2.5},{t:'kc',n:24,k:1.5}]},{index:0,drawing:'draw key levels'}]);
 }
});
test('ambiguous studies block the entire request including subsequent drawings',()=>{
 for(const q of ['Supertrend 1','ST 501','ST 10 0.5','ST 10 2.55','Keltner 20 11','KC 20 -1',
  'Ichimoku 10 20','Ichimoku 20 20 40','ichi 12 8 26','ichi 9 26 501','stoch 10 1','Stochastic RSI 14',
  'Stochastic 14 3 3','VWMA 501','ROC 1','OBV 22','OBV and on balance volume','super trend and ST 10 3',
  'momentum then close trades','stochastic if gold rises']){
  assert.equal(parse('open Gold and add '+q+' then draw Fibonacci'),null,q);
  assert.equal(tasks.chartPanelsIntent('open Gold and Silver side by side, add '+q+' on both'),null,q);
 }
});
test('legacy indicator route cannot discard or split invalid settings',()=>{
 for(const name of ['Supertrend 10 11','Keltner 10 11','Stochastic 12 1','Ichimoku 12 11 14','OBV 22']){
  assert.equal(tasks.plan('add '+name),null,name);
 }
});
