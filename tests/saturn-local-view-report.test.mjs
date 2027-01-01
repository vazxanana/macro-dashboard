import {test} from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

function view(changes={}){
  const s={act:0,n:2,label:'Gold',tf:'1h',bars:100,from:49.4,to:96.7,fromTime:1700000000,toTime:1700165600,
    type:'heikin',log:true,pct:false,syn:{tf:true},vol:true,ind:5,indOff:2,replay:null,...changes};
  const env={page:{hands:{state:()=>s}},get doc(){throw Error('must not touch DOM');}};
  const ask=async q=>{const turn=C.turn(q,env);assert.deepEqual(turn.actions,[]);return (await turn.run()).text;};
  return {s,env,ask};
}
test('answers reflect the active panel at answer time without changing it',async()=>{
  const {env,s,ask}=view();
  const queued=C.turn('Which panel is selected?',env);
  s.act=1;
  assert.match((await queued.run()).text,/Panel 2 of 2.*Gold.*1h/);
  assert.match(await ask('What chart type am I using?'),/Heikin-Ashi.*logarithmic/);
  assert.match(await ask('How many indicators are hidden?'),/3 visible, 2 hidden/);
  assert.match(await ask('What is synced across my panels?'),/timeframe/);
});
test('visible range clips fractional positions, whitespace and out-of-view gaps',async()=>{
  const {s,ask}=view({hole:[1700200000,1700900000]});
  const r=await ask('How many candles are visible?');
  assert.match(r,/47 of 100/);
  assert.match(r,/3 newer loaded/);
  assert.doesNotMatch(r,/nothing is loaded/);
  s.from=-9;s.to=102;s.type='renko';
  assert.match(await ask('visible chart range'),/100 of 100 loaded display bars/);
  s.from=105;s.to=140;
  assert.doesNotMatch(await ask('am I at the latest bar?'),/UTC|latest loaded bar is visible/);
});
test('replay reports remaining steps from the cursor and separate playback state',async()=>{
  const {ask,s}=view({replay:{playing:false,speed:5,at:80,start:20,end:95}});
  assert.match(await ask('Is replay running?'),/paused at 5×.*15 steps left/s);
  s.replay.at=95;
  assert.match(await ask('what is my replay speed?'),/final replay candle/);
  s.replay=null;
  assert.match(await ask('replay status'),/Replay is off/);
});
test('mixed commands, other readers and cancelled requests stay separate',async()=>{
  const {env,ask}=view();
  for(const q of ['replay status then play','what is the active chart','explain my trading strategy','which panel is selected and hide volume'])
    assert.equal(C.turn(q,env),null);
  env.cancelled=()=>true;
  assert.match(await ask('describe my chart view'),/interrupted/);
});
