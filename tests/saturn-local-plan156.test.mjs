import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-planner.js';

function fixture(){
  const avg=n=>({kind:'ma',type:'ema',n});
  const plans={morning:{items:[avg(9)]},evening:{items:[avg(21),avg(55)]}};
  const st={market:'xau',frame:'1h',activeChart:1,layout:2,ready:true},writes=[];
  let now=Date.UTC(2026,11,22,12),cursor=null;
  const candles=Array.from({length:100},(_,i)=>({time:now/1000-3600*(100-i),open:100+i,high:102+i,low:99+i,close:101+i}));
  const env={chartState:()=>({...st}),now:()=>now,load:()=>({planner:{plans}}),save:()=>{},
    drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,replay:()=>cursor!=null,sec:()=>3600,
      bars:()=>cursor==null?candles:candles.slice(0,cursor),fmt:v=>v.toFixed(2)}),
    deskCan:()=>false,candles:async()=>candles,
    desk:async a=>{writes.push(a);return 'added';}};
  return {env,st,plans,writes,candles,ask:q=>P.turn(q,env).run(),tick:n=>now+=n,replay:i=>cursor=i};
}
const compare='compare saved plans evening and morning';
test('combine matching settings once and retain source numbers through exclusions',async()=>{
  const p=fixture();
  p.plans.morning.items.push({n:21,type:'ema',kind:'ma'});
  const source=JSON.stringify(p.plans);
  await p.ask(compare);
  const combined=await p.ask('combine both plans');
  assert.match(combined.text,/1 duplicate.*evening #1 \+ morning #2/s);
  assert.match((await p.ask('keep shared parts only')).text,/Excluded • evening #2, morning #1/);
  await p.ask('remove part one from the first plan');
  assert.match((await p.ask('show the combined plan')).text,/EMA 21.*morning #2.*Excluded • evening #1/s);
  await p.ask('restore part two from the first plan');
  assert.match((await p.ask('reverse mix order')).text,/1\. EMA 21.*2\. EMA 55/s);
  await p.ask('undo mix change');
  assert.match((await p.ask('explain mix')).text,/1\. EMA 55.*2\. EMA 21/s);
  const draft=await p.ask('preview the combined plan');
  assert.match(draft.text,/EMA 55 at .*EMA 21 at /s);
  assert.doesNotMatch(draft.text,/EMA 9 at /);
  assert.equal(JSON.stringify(p.plans),source);
  assert.deepEqual(p.writes,[]);
  assert.match(P.pendingTarget(p.env),/needs approval/);
});
test('repair incompatible chart targets without silently rebasing either plan',async()=>{
  const p=fixture();
  p.plans.morning.market='eurusd';
  await p.ask(compare);
  assert.match((await p.ask('merge saved plans')).text,/Different destinations/);
  assert.equal((await p.ask('preview the combined plan')).ok,false);
  assert.equal((await p.ask('remove part 99 from the first plan')).ok,false);
  await p.ask('exclude part one from the second plan');
  assert.match((await p.ask('preview the combined plan')).text,/EMA 55 at /);
  p.plans.morning.items[0].n=17;
  assert.equal((await p.ask('approve')).ok,false);
  assert.deepEqual(p.writes,[]);
});
test('keep inherited lookbacks distinct and refuse incompatible day boundaries',async()=>{
  const p=fixture();
  for(const x of Object.values(p.plans))x.items=[{kind:'zone',side:'supply'},{kind:'day',which:'today'}];
  p.plans.morning.look=120;p.plans.evening.look=80;p.plans.morning.dayOf='ny';
  await p.ask(compare);
  assert.match((await p.ask('combine both plans')).text,/80 candle lookback.*120 candle lookback.*Incompatible/s);
  assert.equal((await p.ask('preview the combined plan')).ok,false);
  await p.ask('discard mix');
  assert.equal(P.pendingTarget(p.env),null);
  assert.deepEqual(p.writes,[]);
});
test('never preview stale mixes or override newer requests',async()=>{
  for(const reason of ['panel','clock','source','replay','release','newer']){
    const p=fixture();p.replay(91);
    await p.ask(compare);await p.ask('combine both plans');
    const queued=P.turn('preview the combined plan',p.env);
    if(reason==='clock')p.tick(120000);
    if(reason==='source')p.plans.evening.items[0].n=11;
    if(reason==='panel')p.st.activeChart=2;
    if(reason==='replay')p.replay(92);
    if(reason==='release')P.release(p.env);
    if(reason==='newer')await p.ask(compare);
    assert.equal((await queued.run()).ok,false,reason);
    assert.equal(P.pendingTarget(p.env),null);
    assert.deepEqual(p.writes,[]);
  }
});
