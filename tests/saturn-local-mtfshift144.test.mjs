import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

const t=1800000000;
function reading(newer=false){
  const bar=time=>({time,open:105,high:107,low:103,close:106});
  const higher={f:'4h',closed:[bar(t-14400)],r:{asOf:t-14400,way:1,zones:{
    demand:{time:t-28800,low:99,high:101,away:newer?.2:.8}
  }}};
  const lower={f:'1h',closed:[bar(t-3600)],r:{asOf:t-3600,way:-1,zones:{}}};
  if(newer){
    lower.closed.push({...bar(t),low:100});
    Object.assign(lower.r,{way:1,brokeAt:t,asOf:t});
  }
  return {market:'xau',panel:1,replay:false,ref:newer?t+3600:t,reads:[higher,lower]};
}
const compare=(a,b)=>M.setupChecklistChanges(a,b,'4h');
test('contact and break changes use both snapshots without editing either',()=>{
  const a=reading(),b=reading(true),copy=JSON.stringify([a,b]);
  assert.match(compare(a,b).text,/Newly met — within 0.5 average ranges, zone contact, matching break during the visit, matching H1 break/);
  assert.equal(JSON.stringify([a,b]),copy);
  const c=structuredClone(b);
  c.reads[1].r.way=-1;
  assert.match(compare(b,c).text,/No longer met — matching break during the visit, matching H1 break/);
});
test('unreliable evidence never becomes a newly met timing check',()=>{
  for(const edit of [
    ([h])=>h.r.zones.demand.time--,
    ([,l])=>l.closed[0].open--,
    ([,l])=>l.r.delayed=true,
    ([,l])=>l.r.short=5,
    ([h])=>h.r.way=-1,
    ([,l])=>l.f='15m'
  ]){
    const b=reading(true);
    edit(b.reads);
    const text=compare(reading(),b).text;
    assert.match(text,/Cannot compare — (?!none)/);
    assert.doesNotMatch(text,/Newly met.*matching break during/);
  }
});
test('requires compatible snapshots',()=>{
  for(const patch of [{panel:2},{market:'nas'},{ref:t-1},{replay:true}])
    assert.equal(compare(reading(),{...reading(true),...patch}).ok,false);
  assert.equal(compare(null,reading()).ok,false);
});
test('stored follow-ups use no new candles and respect chart changes',async()=>{
  const state={activeChart:1,market:'xau',frame:'1h',ready:true};
  let calls=0;
  function bars(k,f){
    calls++;
    const step=f==='4h'?14400:3600;
    return Array.from({length:100},(_,i)=>({time:Math.floor(t/step)*step-(100-i)*step,open:100,low:95,high:105,close:101}));
  }
  const env={now:()=>t*1000,chartState:()=>({...state}),drawingChart:()=>({market:()=>state.market,interval:()=>state.frame,
    fmt:String,bars:()=>bars(state.market,state.frame),replay:()=>false}),candles:bars,engine:()=>({last:null}),
    desk:()=>assert.fail('unexpected write')};
  const ask=q=>M.turn(q,env).run();
  await ask('Do H4 and H1 agree? Where are support and demand and what invalidates it?');
  await ask('what changed?');
  calls=0;
  assert.match((await ask('what changed in the H4 setup checklist?')).text,/H4 → H1/);
  assert.match((await ask('which checks are newly met?')).text,/Newly met/);
  assert.match((await ask('which ones are no longer met?')).text,/No longer met/);
  assert.equal(M.ownsReadingChange('compare setup checks and draw them',env),false);
  const queued=M.turn('compare setup checks',env);
  state.activeChart=2;
  assert.equal((await queued.run()).ok,false);
  assert.equal(calls,0);
});
