import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import C from '../assets/cp-core.js';

const parse=tasks.chartBatchIntent;
const names={
 lsma:'Linear regression line',alma:'Arnaud Legoux moving average',env:'Envelope',gator:'Alligator',
 piv:'Daily pivot points',ppo:'Percentage price oscillator',trix:'TRIX',tsi:'True strength index',
 uo:'Ultimate oscillator',cmo:'Chande momentum oscillator',crsi:'Connors RSI',copp:'Coppock curve',
 kst:'Know sure thing',rvgi:'Relative vigor index',elder:'Bull and bear power',vortex:'Vortex indicator',
 bbp:'Bollinger %B',bbw:'Bollinger band width',sd:'Standard deviation',mass:'Mass index',
 ad:'Accumulation / distribution',cho:'Chaikin oscillator',pvt:'Price volume trend',force:'Force index',eom:'Ease of movement'
};
test('native defaults match both short and long names before a drawing',()=>{
 for(const [t,name] of Object.entries(names)){
  const study={t,...Object.fromEntries(C.IND[t].p.map(([key,,value])=>[key,value]))};
  for(const phrase of [name,t]){
   assert.deepEqual(parse('open Gold 1h and add '+phrase+' then draw Fibonacci'),
    {market:'xau',frame:'1h',steps:[{indicators:[study]},{drawing:'draw fibonacci'}]},phrase);
  }
 }
});
test('all explicit lengths and signal periods stay attached to their own studies',()=>{
 for(const [t,name] of Object.entries(names)){
  if(C.IND[t].p.length!==1||t==='piv')continue;
  assert.deepEqual(parse('add '+name+' twenty-five and EMA 14')?.steps,
   [{indicators:[{t,n:25},{t:'ema',n:14}]}],name);
 }
});
test('widths and ordered periods accept spaces, commas and slashes',()=>{
 for(const [t,params] of Object.entries({env:{n:15,k:0.5},gator:{a:14,b:9,c:6},ppo:{f:7,s:21,g:6},
  tsi:{a:26,b:14,g:8},uo:{a:8,b:16,c:32},crsi:{a:4,b:3,c:99},copp:{a:15,b:12,n:11},bbp:{n:21,k:1.5},
  bbw:{n:22,k:2.5},cho:{f:4,s:11}})){
  for(const sep of [' ','/',', ']){
   const phrase=names[t]+' '+Object.values(params).join(sep);
   assert.deepEqual(parse('add '+phrase+' and RSI 14')?.steps,
    [{indicators:[{t,...params},{t:'rsi',n:14}]}],phrase);
  }
 }
});
test('day, week and month pivots preserve their native anchors',()=>{
 for(const [a,anchor] of ['daily','weekly','monthly'].entries()){
  for(const text of [anchor+' pivots','pivot points '+anchor,'PIV '+a]){
   assert.deepEqual(parse('add '+text)?.steps,[{indicators:[{t:'piv',a}]}],text);
  }
 }
});
test('shared indicators and selective markup work on new and existing panels',()=>{
 const cmd='add Envelope 20 1.5% and Chaikin oscillator 3 10 on both then draw key levels on Gold';
 const panels=[{market:'xau',frame:'1h'},{market:'btc',frame:'4h'}];
 for(const plan of [tasks.chartPanelsIntent('open Gold 1h and Bitcoin 4h side by side, '+cmd),
  tasks.chartPanelFollowup(cmd,{panels,activeChart:2})]){
  assert.deepEqual(plan?.panelSteps,[{indicators:[{t:'env',n:20,k:1.5},{t:'cho',f:3,s:10}]},{index:0,drawing:'draw key levels'}]);
 }
});
test('bad settings or mixed trade instructions reject the entire batch',()=>{
 for(const words of ['LSMA 1','ALMA 501','gator 13 8 8','gator 12 16 4','env 15 0','env 20 51','env 20 1.01',
  'ppo 14 12 9','ppo 14 25','tsi 10 12 6','uo 13 13 22','uo 7 13 10','crsi 3 1 10','copp 9 11 5',
  'BBW 23 0.9','bbp 20 11','piv 3','weekly pivots monthly','cho 10 3','AD 20','PVT 25','AD and A/D',
  'vortex 12 then place a trade','trix 14 and close trades']){
  assert.equal(parse('open Gold and add '+words+' then draw Fibonacci'),null,words);
 }
});

test('single and paired charts preserve native parameters before a targeted drawing',()=>{
 for(const [t,def] of Object.entries(C.IND)){
  if(['custom','customosc','vprof'].includes(t))continue;
  const phrase=t==='vwap'?'daily VWAP':[t,...def.p.map(p=>p[2])].join(' ');
  const study=t==='vwap'?{t,a:0}:{t,...Object.fromEntries(def.p.map(p=>[p[0],p[2]]))};
  const one=parse('open Gold 1h and add '+phrase+' then draw Fibonacci');
  const both=tasks.chartPanelsIntent('open Gold 1h and Bitcoin 4h side by side, add '+phrase+' on both then draw Fibonacci on Gold');
  assert.deepEqual(one?.steps,[{indicators:[study]},{drawing:'draw fibonacci'}],phrase);
  assert.deepEqual(both?.panelSteps,[{indicators:[study]},{index:0,drawing:'draw fibonacci'}],phrase);
 }
});
