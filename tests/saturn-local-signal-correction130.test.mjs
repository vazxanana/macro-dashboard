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

test('a spoken number replaces the pending signal, and an inline restart makes only one edit',async t=>{
  const p=await fixture(t);
  await p.ask('box lost signal 2');
  assert.equal(I.ownsComparison('I meant signal twenty-three, not signal two',p.env),true);
  assert.match((await p.ask('I meant signal twenty-three, not signal two')).text,/lost signal 23 .*157 to 159/);
  assert.match((await p.ask('move it to signal nine, no, I mean four')).text,/lost signal 4 .*176 to 178/);
  assert.match((await p.ask('undo drawing edit')).text,/lost signal 23/);
  assert.deepEqual(p.writes,[]);
  assert.equal((await p.ask('approve signal drawing')).ok,true);
  assert.equal(p.writes[0].add[0].t1,p.rows[58].time);
});

test('range correction does not move a same-number signal and extending preserves the price bounds',async t=>{
  const p=await fixture(t);
  await p.ask('box lost signal 3 and the next 3 candles');
  assert.match((await p.ask('not three bars, I meant five')).text,/lost signal 3 .*5 next candles.*177 to 184/);
  assert.match((await p.ask('include the next six, sorry, previous two candles')).text,/2 previous candles.*175 to 179/);
  assert.match((await p.ask('extend it three bars, actually four right')).text,/175 to 179.*4 right/);
  assert.equal(p.writes.length,0);
  await p.ask('approve signal drawing');
  const box=p.writes[0].add[0];
  assert.deepEqual([box.t1,box.t2,box.p1,box.p2],[p.rows[76].time,p.rows[83].time,179,175]);
});

test('a mistaken endpoint can be reassigned without changing both anchors',async t=>{
  const p=await fixture(t);
  await p.ask('connect the highs of lost signals 1 and 3');
  assert.match((await p.ask('change the first anchor to signal five')).text,/signals 5 and 3/);
  assert.match((await p.ask('I meant the second anchor, not the first anchor')).text,/signals 1 and 5/);
  assert.match((await p.ask('set first anchor to signal four, no, second anchor to signal six')).text,/signals 1 and 6/);
  assert.deepEqual(p.writes,[]);
  await p.ask('approve signal drawing');
  const line=p.writes[0].add[0];
  assert.deepEqual([line.t1,line.t2],[p.rows[75].time,p.rows[80].time]);
});

test('ambiguous repairs and false original values cannot leave an older approval armed',async t=>{
  const p=await fixture(t);
  for(const q of ['I meant five not three','I meant signal five not signal nine','I meant three or four bars','use signal two, no, four and approve']){
    await p.ask('box lost signal 3 and the next 3 candles');
    assert.equal((await p.ask(q)).ok,false,q);
    assert.equal((await p.ask('approve signal drawing')).ok,false);
  }
  assert.deepEqual(p.writes,[]);
});

test('a corrected preview supersedes queued approval without extending the comparison window',async t=>{
  const p=await fixture(t);
  await p.ask('box lost signal 2');
  const queued=I.turn('approve signal drawing',p.env);
  await p.ask('I meant signal three not two');
  assert.equal((await queued.run()).ok,false);
  p.expire();
  assert.equal((await p.ask('I meant signal four not three')).ok,false);
  assert.equal((await p.ask('approve signal drawing')).ok,false);
  assert.deepEqual(p.writes,[]);
});
