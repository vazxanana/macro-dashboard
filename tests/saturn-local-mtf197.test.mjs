import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

async function fixture(options={}){
  const ref=1800000000,steps={'1d':86400,'4h':14400,'1h':3600,'15m':900};
  let now=ref*1000,panel=1,calls=0;
  const bars=f=>{
    calls++;
    const sequence=[[101,104,101,102],[102,104,100,103],[103,104,99,102],[102,106,101,105],
      [105,106,98,99],[99,102,98,101],[101,104,101,102]];
    return Array.from({length:100},(_,i)=>{
      let [open,high,low,close]=sequence[i-93]||[101,104,98,102];
      if(options.down)[open,high,low,close]=[200-open,200-low,200-high,200-close];
      return {time:ref-(100-i)*steps[f],open,high,low,close};
    }).filter((_,i)=>!(f==='4h'&&i===96&&options.gap));
  };
  const env={now:()=>now,chartState:()=>({ready:true,activeChart:panel}),
    drawingChart:()=>({market:()=>'xau',interval:()=>'1h',bars:()=>bars('1h'),fmt:String}),
    candles:(_,f)=>bars(f),engine:b=>{
      calls++;
      return {trend:options.down?-1:1,last:{breakIdx:options.latest?b.length-1:93,level:options.unconfirmed?103:100},
        prot:{p:options.down?106:94,i:30},ext:{p:options.down?94:106,i:55}};
    }};
  const ask=q=>{const task=M.turn(q,env);assert.ok(task,q);return task.run();};
  assert.equal((await ask('analyse gold')).ok,true);
  await ask('compare direction evidence for H4 and H1');
  calls=0;
  return {ask,env,calls:()=>calls,move:()=>panel++,expire:()=>now+=1800000};
}
test('count consecutive touches once, separate exact wick contact and penetration from close losses',async()=>{
  const f=await fixture();
  assert.equal(M.ownsReadingChange('did H4 retest its break?',f.env),true);
  assert.match((await f.ask('compare break retests')).text,/H4 · 2 retest episodes across 6.*First close at or back.*99.*H1 · 2 retest episodes/s);
  assert.match((await f.ask('show wick tests on H1')).text,/2 wick-only tests \(1 pierced.*1 touched exactly\).*3 of 4/);
  assert.match((await f.ask('which break was retested first?')).text,/H4 retest candle closed first by 900 minutes.*unknown/s);
  assert.equal(f.calls(),0);
});
test('navigate within one timeframe and preserve the selected episode after an invalid choice',async()=>{
  const f=await fixture();
  assert.equal((await f.ask('first retest')).ok,false);
  assert.match((await f.ask('first retest on H4')).text,/Retest 1 of 2.*2 touching candles.*First non-touching.*105/s);
  assert.match((await f.ask('next retest')).text,/Retest 2 of 2.*1 closed on the break side/);
  assert.equal((await f.ask('next retest')).ok,false);
  assert.match((await f.ask('show the retest candles')).text,/Retest 2 of 2.*close 99.*close 101/s);
  assert.match((await f.ask('previous retest')).text,/Retest 1 of 2/);
  assert.equal((await f.ask('first retest on M15')).ok,false);
  assert.equal(f.calls(),0);
});
test('measure extension from confirmation close, closing streaks and reclaim timing in both directions',async()=>{
  for(const down of [false,true]){
    const f=await fixture({down});
    assert.match((await f.ask('compare the break extensions')).text,/3 beyond the confirmation close.*Pulled back 3/s);
    assert.match((await f.ask('compare close streaks')).text,/Longest run beyond the level · 3 closes.*last checked candle · 2/);
    assert.match((await f.ask('did H1 reclaim its break?')).text,/1 confirmed reclaim.*First loss.*Back beyond/s);
    assert.equal(f.calls(),0);
  }
});
test('do not bridge gaps or invent confirmation from absent or contrary closes',async()=>{
  const g=await fixture({gap:true});
  const partial=await g.ask('show break retests on H4');
  assert.match(partial.text,/Stopped before.*1 retest episode across 2/s);
  assert.match((await g.ask('first retest on H4')).text,/Departure unresolved/);
  assert.match((await (await fixture({latest:true})).ask('compare break retests')).text,/No consecutive closed candles/);
  assert.match((await (await fixture({unconfirmed:true})).ask('compare break retests')).text,/No retest inferred/);
});
test('recheck queued followups against the panel and the original reading deadline',async()=>{
  for(const op of ['move','expire']){
    const f=await fixture(),task=M.turn('show break retests on H4',f.env);
    f[op]();
    assert.equal((await task.run()).ok,false);
    assert.equal(f.calls(),0);
  }
});
