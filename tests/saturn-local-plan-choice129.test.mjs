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

test('ordinal follows spoken comparison order and never applies before separate approval',async()=>{
  const p=fixture(),before=JSON.stringify(p.plans);
  await p.ask(compare);
  const preview=await p.ask('preview the second plan');
  assert.match(preview.text,/EMA 9 at .*second saved plan “morning”/s);
  assert.doesNotMatch(preview.text,/EMA 55/);
  assert.deepEqual(p.writes,[]);
  assert.match(P.pendingTarget(p.env),/needs approval/);
  assert.ok((await p.ask('approve')).ok);
  assert.deepEqual(p.writes,[{do:'ind',list:[{t:'ema',n:9}]}]);
  assert.equal(JSON.stringify(p.plans),before);
});
test('resolve the other plan only after an unambiguous description',async()=>{
  const p=fixture();
  await p.ask(compare);
  assert.equal((await p.ask('preview the other one')).ok,false);
  await p.ask('show the second plan');
  assert.match((await p.ask('preview the other one')).text,/first saved plan “evening”/);
  await p.ask('cancel');assert.deepEqual(p.writes,[]);
});
test('select by part count with clarification for ties',async()=>{
  const p=fixture();
  await p.ask(compare);
  assert.match((await p.ask('preview the shorter one')).text,/“morning”/);
  await p.ask('cancel');
  p.plans.evening.items.pop();
  await p.ask(compare);
  assert.match((await p.ask('preview the shorter one')).text,/Both plans have 1 saved/);
  assert.equal(P.pendingTarget(p.env),null);
  assert.match((await p.ask('preview option 1')).text,/“evening”/);
  assert.deepEqual(p.writes,[]);
});
test('reject changed definitions, expired reviews, panel switches and replay movement',async()=>{
  for(const reason of ['change','clock','panel','replay','release','reset']){
    const p=fixture();p.replay(90);await p.ask(compare);
    const queued=P.turn('preview the first plan',p.env);
    if(reason==='change')p.plans.morning.items[0].n=7;
    if(reason==='clock')p.tick(120000);
    if(reason==='panel')p.st.activeChart=2;
    if(reason==='replay')p.replay(91);
    if(reason==='release')P.release(p.env);
    if(reason==='reset')P.drop(p.env);
    assert.equal((await queued.run()).ok,false,reason);
    assert.equal(P.pendingTarget(p.env),null);assert.deepEqual(p.writes,[]);
  }
});
test('a saved plan switch remains hypothetical and changes during reads invalidate selection',async()=>{
  const p=fixture();p.plans.morning.market='eurusd';
  await p.ask(compare);
  assert.match((await p.ask('preview the second plan')).text,/Switch from .* to EURUSD/);
  assert.deepEqual(p.writes,[]);await p.ask('cancel');
  await p.ask(compare);
  p.env.candles=async()=>{p.plans.morning.items[0].n=20;return p.candles;};
  assert.equal((await p.ask('preview the second plan')).ok,false);
  assert.equal(P.pendingTarget(p.env),null);assert.deepEqual(p.writes,[]);
});
test('approval cannot apply a replaced saved definition or a different panel',async()=>{
  for(const reason of ['delete','panel']){
    const p=fixture();
    await p.ask(compare);await p.ask('preview the first plan');
    if(reason==='delete')delete p.plans.evening;
    else p.st.activeChart=2;
    assert.equal((await p.ask('approve')).ok,false);
    assert.deepEqual(p.writes,[]);assert.equal(P.pendingTarget(p.env),null);
  }
});
