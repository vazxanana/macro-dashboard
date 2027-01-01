import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const I=require('../assets/saturn-indicators.js');
const engine=require('../assets/ms-script.js');
const planner=require('../assets/saturn-planner.js');

async function fixture(t){
  const old=globalThis.MS_SCRIPT,oldPlanner=globalThis.AureumSaturnPlanner;
  globalThis.MS_SCRIPT=engine;
  globalThis.AureumSaturnPlanner=planner;
  t.after(()=>{globalThis.MS_SCRIPT=old;globalThis.AureumSaturnPlanner=oldPlanner;});
  const start=1700000000;
  let now=(start+100*3600)*1000;
  const rows=Array.from({length:101},(_,i)=>({time:start+i*3600,open:99.5+i,high:101+i,low:99+i,close:100+i,volume:100}));
  const writes=[],saved=[];
  const env={now:()=>now,chartState:()=>({market:'xau',frame:'1h',activeChart:1}),
    drawingChart:()=>({market:()=>'xau',interval:()=>'1h',raw:()=>rows,sec:()=>3600,replay:()=>true}),
    deskCan:()=>true,desk:async a=>{
      if(a.do==='saved')return saved.slice();
      assert.equal(a.do,'shapes');
      writes.push(a);
      saved.push(...a.add.map(x=>JSON.stringify(x)));
      return {added:saved.slice(),kept:0};
    }};
  const ask=q=>{const cmd=I.turn(q,env);assert.ok(cmd,q);return cmd.run();};
  await ask('make an indicator that marks price above 150');
  await ask('what if I changed 150 to 180?');
  return {ask,env,rows,writes,expire:()=>{now+=121000;}};
}

test('inspect and compare drawing revisions without selecting or applying them',async t=>{
  const p=await fixture(t);
  await p.ask('box lost signal 3');
  await p.ask('make it red and dashed');
  await p.ask('include the next two candles');
  assert.equal(I.ownsComparison('show drawing history',p.env),true);
  assert.match((await p.ask('list drawing versions')).text,/Version 1 .*\nVersion 2 .*red.*dashed\nVersion 3 \(current\)/);
  assert.match((await p.ask('show drawing version one')).text,/Still on drawing version 3/);
  assert.match((await p.ask('compare drawing versions 1 and 3')).text,/Changed — range, colour, line style/);
  assert.equal((await p.ask('restore drawing version 1?')).ok,false);
  assert.match((await p.ask('show drawing version 3')).text,/2 next candles/);
  assert.deepEqual(p.writes,[]);
});

test('selective restores keep other geometry and require explicit drawing approval',async t=>{
  const p=await fixture(t);
  await p.ask('box lost signal 3');
  await p.ask('make it blue dashed');
  await p.ask('move it to signal 4');
  await p.ask('make it red solid');
  await p.ask('copy the colour from drawing version 2');
  assert.match((await p.ask('restore anchors from the original drawing')).text,/lost signal 3 .*blue solid/);
  assert.deepEqual(p.writes,[]);
  assert.equal((await p.ask('approve signal drawing')).ok,true);
  assert.equal(p.writes[0].add[0].cc,'#2962ff');
  assert.notEqual(p.writes[0].add[0].ls,'dash');
});

test('branching does not reuse a discarded number and whole restores can be undone',async t=>{
  const p=await fixture(t);
  await p.ask('box lost signal 3');
  await p.ask('make it blue');
  await p.ask('make it red');
  await p.ask('undo');
  await p.ask('make it green');
  assert.equal((await p.ask('show drawing version 3')).ok,false);
  assert.match((await p.ask('show drawing history')).text,/Version 4 \(current\).*green/);
  assert.match((await p.ask('restore drawing version 2')).text,/blue/);
  assert.match((await p.ask('undo')).text,/green/);
  assert.deepEqual(p.writes,[]);
});

test('range and extension are independent, and changing versions supersedes old approval',async t=>{
  const p=await fixture(t);
  await p.ask('box lost signal 3');
  await p.ask('extend it 3 bars right');
  await p.ask('include the next 2 candles');
  const old=I.turn('approve signal drawing',p.env);
  assert.match((await p.ask('copy the extensions from drawing version 2')).text,/2 next candles.*3 right/);
  assert.equal((await old.run()).ok,false);
  assert.match((await p.ask('restore range from original drawing')).text,/177 to 179.*3 right/);
  p.expire();
  assert.equal((await p.ask('show drawing history')).ok,false);
  assert.equal((await p.ask('approve signal drawing')).ok,false);
  assert.deepEqual(p.writes,[]);
});
