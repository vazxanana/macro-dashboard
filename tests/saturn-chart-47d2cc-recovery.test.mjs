import {test} from 'node:test';
import assert from 'node:assert/strict';
import planner from '../assets/saturn-planner.js';

const mixed='draw a box between 1,990 and 2,010, then add EMA 20 and a ray at 2005.5';
function chart(){
  const st={market:'xau',frame:'1h',activeChart:1,layout:2,ready:true};
  const bars=Array.from({length:101},(_,i)=>({time:i*3600,open:2000,high:2010,low:1990,close:2000}));
  const log=[],shapes=['personal'],indicators=new Set(),fault={},memory={};
  const env={
    now:()=>100*3600e3,chartState:()=>({...st}),deskCan:()=>true,
    drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,bars:()=>bars}),
    load:()=>structuredClone(memory),save:m=>Object.assign(memory,structuredClone(m)),
    async desk(a){
      log.push(a);
      if(fault[a.do])await fault[a.do](a);
      if(a.do==='shapes'){
        for(const d of a.drop){
          const i=shapes.indexOf(d);
          if(i<0)throw Error('duplicate removal');
          shapes.splice(i,1);
        }
        const added=a.add.slice(0,fault.limit??Infinity).map(x=>JSON.stringify(x));
        shapes.push(...added);
        return {added,kept:0};
      }
      if(a.do==='ind'){indicators.add(a.list[0].t);return 'added';}
      if(a.do==='unind'){indicators.delete(a.list[0].t);return 'removed';}
      if(a.do==='panel')return 'ok'; // deliberately no selection change
      throw Error(a.do);
    }
  };
  const say=async(q,ok=true)=>{
    const r=await planner.turn(q,env)?.run();
    assert.equal(r?.ok,ok,q+' → '+r?.text);
    return r.text;
  };
  return {env,say,st,log,shapes,indicators,fault,memory};
}
function busy(){throw Error('busy');}

test('mixed prices stay in order, require a separate approval and undo together',async()=>{
  const {say,log,shapes,indicators}=chart();
  assert.match(await say(mixed+' then approve'),/box.*EMA 20.*ray/is);
  await say('approve?',false);
  assert.deepEqual(log,[]);
  await say('approve');
  assert.deepEqual(log.map(a=>a.do),['shapes','ind','shapes']);
  assert.equal(log[0].add[0].t2,99*3600);
  assert.equal(log[2].add[0].p1,2005.5);
  await say('undo');
  assert.deepEqual(shapes,['personal']);
  assert.equal(indicators.size,0);
});

test('notes, lines and candle readings remain distinct, invalid prices are disclosed',async()=>{
  const {say,log}=chart();
  const preview=await say('draw a note saying watch at 2000 and a line at 2001, box the last 10 candles and add a ray at 20');
  assert.match(preview,/far from/i);
  assert.equal(log.length,0);
  await say('approve');
  assert.deepEqual(log.flatMap(a=>a.add.map(d=>d.type)),['x','h','r']);
  assert.equal(log[0].add[0].text,'watch');
});

test('an order clause needs clarification and never counts as approval',async()=>{
  const {say,log}=chart();
  assert.match(await say('draw a ray at 2000 and add EMA 20 and buy gold',false),/never place/);
  assert.match(await say('continue'),/nothing is drawn/i);
  await say('cancel');
  assert.deepEqual(log,[]);
});

test('failed partial cleanup blocks skip and retry cannot duplicate earlier steps',async()=>{
  const {say,shapes,fault,log,env}=chart();
  await say('draw a ray at 2005 and draw two lines at 1990 and 2010 then add EMA 20');
  fault.limit=1;
  fault.shapes=a=>{if(a.drop.length)busy();};
  assert.match(await say('approve',false),/cleanup/i);
  await say('skip that step',false);
  await say('continue',false);
  assert.equal(shapes.length,3);
  delete fault.limit;
  delete fault.shapes;
  const retry=planner.turn('retry',env);
  const results=await Promise.all([retry.run(),retry.run()]);
  assert.equal(results.filter(x=>x.ok).length,1);
  assert.equal(log.filter(a=>a.add?.[0]?.type==='hr').length,1);
  assert.equal(shapes.length,4);
  await say('undo');
  assert.deepEqual(shapes,['personal']);
});

test('skip and cancel only retain completed parts in the undo record',async()=>{
  for(const reply of ['skip that step','cancel']){
    const {say,shapes,fault,memory}=chart();
    await say(mixed);
    fault.ind=busy;
    await say('approve',false);
    await say('approve',false);
    await say('draw a ray at 2000',false);
    await say(reply);
    assert.equal(shapes.length,reply==='cancel'?2:3);
    assert.deepEqual(memory.planner.done[0].spec.items.map(i=>i.kind),shapes.slice(1).map(()=> 'price'));
    await say('undo');
    assert.deepEqual(shapes,['personal']);
  }
});

test('interrupted undo resumes without dropping the first shape twice',async()=>{
  const {say,shapes,fault}=chart();
  await say('draw a ray at 2005 and a line at 2001 and add EMA 20');
  fault.ind=busy;
  await say('approve',false);
  let drops=0;
  fault.shapes=a=>{if(a.drop.length&&++drops===2)busy();};
  await say('undo',false);
  await say('continue',false);
  await say('undo');
  assert.deepEqual(shapes,['personal']);
  assert.equal(drops,3);
});

test('a failed panel switch cannot be skipped or redirect chart changes',async()=>{
  const {say,log}=chart();
  await say('on panel 2, draw a line at 2000 and add EMA 20');
  await say('approve',false);
  await say('skip that step',false);
  await say('undo');
  assert.deepEqual(log.map(a=>a.do),['panel']);
});

test('a second drawing after a note is never swallowed as note text',async()=>{
  const {say,log}=chart();
  await say('draw a note saying watch at 2000, draw a line at 2001');
  assert.equal(log.length,0);
  await say('approve');
  assert.deepEqual(log.map(a=>a.add[0].type),['x','h']);
  assert.equal(log[0].add[0].text,'watch');
});

test('an unconfirmed indicator pauses the plan and chart drift blocks further writes',async()=>{
  const {say,log,env,st,shapes}=chart();
  const desk=env.desk;
  env.desk=a=>a.do==='ind'?null:desk(a);
  await say(mixed);
  await say('approve',false);
  await say('yesterday high low, VWAP',false);
  st.activeChart=2;
  await say('continue',false);
  await say('skip that step',false);
  assert.equal(log.length,1);
  st.activeChart=1;
  env.desk=desk;
  await say('continue');
  assert.equal(shapes.length,3);
  await say('undo');
  assert.deepEqual(shapes,['personal']);
});

test('then preserves order across indicators and a computed candle box',async()=>{
  const {say,log,fault}=chart();
  await say('add EMA 20 then box the last 10 candles then add VWAP');
  fault.shapes=busy;
  await say('approve',false);
  assert.deepEqual(log.map(a=>a.do),['ind','shapes']);
  delete fault.shapes;
  await say('continue');
  assert.deepEqual(log.map(a=>a.list?.[0].t||a.do),['ema','shapes','shapes','vwap']);
  await say('undo');
});

test('habits only learn confirmed signal steps, including a successful retry',async()=>{
  const signal=(a,b)=>({kind:'signal',type:'ema',a,b,dir:'both'});
  for(const outcome of ['blocked','failed','unconfirmed','no marks','retry','mixed']){
    const {env,say,memory,log}=chart();
    const desk=env.desk;
    let attempts=0;
    env.deskCan=feature=>feature==='script'&&outcome!=='no marks';
    env.desk=async a=>{
      if(a.do!=='script')return desk(a);
      attempts++;
      if(outcome==='failed'||(outcome==='retry'&&attempts===1))busy();
      if(outcome==='unconfirmed')return null;
      return {id:'synthetic',own:true,shown:true};
    };
    const items=[{kind:'ind',type:'vwap'}];
    if(['blocked','mixed'].includes(outcome))items.push(signal(20,200));
    if(outcome!=='blocked')items.push(signal(9,21));
    const preview=await planner.propose(env,{items});
    assert.ok(preview.ok,preview.text);
    assert.equal(log.length,0);
    if(['failed','unconfirmed','retry'].includes(outcome)){
      await say('approve',false);
      assert.deepEqual(memory.planner?.pairs??[],[],outcome);
      await say(outcome==='retry'?'continue':'skip that step');
    }else await say('approve');
    const learned=(memory.planner?.pairs??[]).map(({type,a,b})=>[type,a,b]);
    assert.deepEqual(learned,['retry','mixed'].includes(outcome)?[['ema',9,21]]:[],outcome);
  }
});
