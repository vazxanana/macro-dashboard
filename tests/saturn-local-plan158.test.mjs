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
async function mixed(){
  const p=fixture();
  p.plans.morning.market='eurusd';
  await p.ask(compare);
  await p.ask('combine both plans');
  return p;
}
test('review conflicts by target, inspect both options and undo adoption without executing',async()=>{
  const p=await mixed(),source=JSON.stringify(p.plans);
  assert.match((await p.ask('repair the mix')).text,/Option 1 of 2.*XAU.*evening #1 EMA 21.*morning #1 .*different destination/s);
  assert.match((await p.ask('next mix option')).text,/Option 2 of 2.*EURUSD/s);
  assert.match((await p.ask('adopt mix option one?')).text,/Hypothetical only/);
  assert.match((await p.ask('adopt this mix option')).text,/EMA 9.*Excluded .*evening #1, evening #2/s);
  assert.match((await p.ask('undo mix change')).text,/Different destinations/);
  assert.equal(source,JSON.stringify(p.plans));
  assert.deepEqual(p.writes,[]);
  assert.equal(P.pendingTarget(p.env),null);
});
test('protect original source numbers, reject incompatible requirements and release constraints',async()=>{
  const p=await mixed();
  await p.ask('show compatible mixes');
  assert.match((await p.ask('protect part one from the second plan')).text,/Option 1 of 1.*EURUSD.*Required .*morning #1/s);
  assert.equal((await p.ask('require part two from the first plan')).ok,false);
  assert.equal((await p.ask('stay on this chart')).ok,false);
  assert.match((await p.ask('current mix option')).text,/Required .*morning #1/);
  await p.ask('release part one from the second plan');
  assert.match((await p.ask('only current chart')).text,/Option 1 of 1.*XAU/s);
  await p.ask('adopt this mix option');
  assert.match((await p.ask('preview the combined plan')).text,/EMA 21 at .*EMA 55 at /s);
  assert.deepEqual(p.writes,[]);
});
test('keep compatible shared settings while isolating conflicting day boundaries',async()=>{
  const p=fixture();
  for(const plan of Object.values(p.plans))plan.items=[{kind:'ma',type:'ema',n:21},{kind:'day',which:'today'}];
  p.plans.morning.dayOf='ny';
  await p.ask(compare);await p.ask('combine plans');
  await p.ask('repair mix');
  const report=await p.ask('list mix options');
  assert.match(report.text,/UTC days.*2 distinct parts.*New York close.*2 distinct parts.*different day boundary/s);
  await p.ask('discard mix options');
  assert.match((await p.ask('show mix')).text,/Incompatible/);
  assert.deepEqual(p.writes,[]);
});
test('never adopt an alternative after source, panel, timeout or newer request changes',async()=>{
  for(const issue of ['source','panel','timeout','newer']){
    const p=await mixed();
    await p.ask('repair the combined plan');
    const queued=P.turn('adopt this mix option',p.env);
    if(issue==='source')p.plans.morning.items[0].n=11;
    if(issue==='panel')p.st.activeChart=2;
    if(issue==='timeout')p.tick(120000);
    if(issue==='newer')await p.ask(compare);
    assert.equal((await queued.run()).ok,false,issue);
    assert.deepEqual(p.writes,[]);
  }
});
