import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const group=rows=>rows.map(([t,name])=>({t,name}));
const periods=group([
 ['ichi','Ichimoku 9/26/52'],['stoch','Stochastic 14/3'],['env','Envelope 20/1%'],
 ['gator','Alligator 13/8/5'],['tsi','TSI 25/13/13'],['uo','Ultimate oscillator 7/14/28'],
 ['crsi','Connors RSI 3/2/100'],['copp','Coppock 14/11/10']
]);
const anchors=group([
 ['vprof','Volume profile 60 rows, 70% value area'],['piv','Pivot points day'],['vwap','VWAP day']
]);
const items=obj=>Object.entries(obj).map(([field,value])=>({field,value}));
function check(group,cases){
 for(const [q,index,fields] of cases){
  assert.deepEqual(tasks.chartNativeTarget(q,group),{index,inputs:items(fields)},q);
 }
}

test('chart titles and spoken periods resolve to the right named settings',()=>{
 check(periods,[
  ['set Ichimoku conversion to 7 and base to 22 and span B to 44',0,{conversion:7,base:22,'span b':44}],
  ['change the base line to twenty-four on Ichimoku Cloud',0,{base:24}],
  ['set Stochastic smoothing to 5',1,{smoothing:5}],
  ['set Stoch length to twelve and smooth to four',1,{length:12,smoothing:4}],
  ['adjust Envelope percent to 0.1%',2,{percent:0.1}],
  ['set Envelopes percentage to two point five percent',2,{percent:2.5}],
  ['set Alligator jaw to 18, teeth to 12 and lips to 6',3,{jaw:18,teeth:12,lips:6}],
  ['set True Strength Index long to 30 and short to 15 and signal to 8',4,{long:30,short:15,signal:8}],
  ['set UO short period to 8, middle to 16, long to 32',5,{short:8,middle:16,long:32}],
  ['set Connors RSI RSI length to 4 and streak length to 3 and rank length to 120',6,
    {'rsi length':4,'streak length':3,'rank length':120}],
  ['set Coppock curve long ROC to 17 and short ROC to 12 and average to 11',7,
    {'long roc':17,'short roc':12,length:11}]
 ]);
});
test('profile and anchor edits preserve units and the zero-valued daily choice',()=>{
 check(anchors,[
  ['set volume profile rows to 90 and value area to 80%',0,{rows:90,'value area':80}],
  ['change the value area to seventy percent for VRVP',0,{'value area':70}],
  ['change pivot points anchor to the previous day',1,{anchor:0}],
  ['set pivots to monthly',1,{anchor:2}],
  ['set VWAP to weekly',2,{anchor:1}],
  ['set VWAP reset to daily and bands multiplier to 0.5',2,{anchor:0,multiplier:0.5}]
 ]);
 assert.deepEqual(tasks.chartNativeFollowup('set the anchor to day'),items({anchor:0}));
 assert.deepEqual(tasks.chartNativeFollowup('change its rows to 200 and VA to 99%'),items({rows:200,'value area':99}));
});
test('partial, cross-study and invalid follow-ups cannot edit a subset',()=>{
 for(const q of ['set VWAP to 1','set pivots to yearly','set volume profile rows to 201',
  'set VWAP multiplier to 0.01','set volume profile rows to 9','set volume profile value area to 100%',
  'set VWAP anchor to weekly then sell','set VWAP to weekly and buy','set volume profile rows to 70%',
  'set pivots anchor to day and reset to week','set vwap to week and value area to 80%']){
  assert.equal(tasks.chartNativeTarget(q,anchors),null,q);
 }
 for(const q of ['set Ichimoku to 3','set Ichimoku conversion to 12 and base','set env percent to 50.1',
  'set TSI long to 25 then sell','set Alligator jaw to 2 and ROC to 12','set UO short to 2.5',
  'set Stochastic smoothing to 1','set TSI short to 10 and short period to 14']){
  assert.equal(tasks.chartNativeTarget(q,periods),null,q);
 }
 assert.equal(tasks.chartNativeTarget('set VWAP to weekly',[...anchors,{t:'vwap',name:'VWAP month'}]),null);
});
